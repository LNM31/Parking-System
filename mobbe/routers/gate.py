"""
Rute pentru POARTA fizica (programul de control de pe RPi).

Spre deosebire de /access (care lucreaza cu un user logat + vehicle_id/log_id),
poarta cunoaste doar PLACUTA citita de OCR. De aceea operatiile sunt by plate si
fara JWT de user (masina de incredere pe LAN; fara auth, conform deciziei).

Flux:
  intrare: POST /gate/check-entry  (verifica, read-only) -> ridici bariera
           POST /gate/confirm-entry (ocupa loc)          -> dupa ce masina trece
  iesire : POST /gate/exit         (taie tokens, poate negativ, mereu permis)
"""

import difflib
import math
import re
from datetime import datetime, timedelta

from fastapi import APIRouter, Depends
from pydantic import BaseModel
from sqlalchemy import func
from sqlalchemy.orm import Session

import models
from database import get_db

# Tinut sincron cu routers/access.py (acolo e fluxul pentru app-ul mobil).
TOKEN_COST_PER_HOUR = 1
LOYALTY_SESSION_MIN_HOURS = 1
LOYALTY_SESSIONS_REQUIRED = 3

# Prag de similaritate pentru potrivirea fuzzy a placutei la IESIRE (0..1).
# 0.8 prinde o eroare OCR de ~1 caracter pe o placuta de 6-7 caractere (ex. I<->K),
# fara sa accepte placute prea diferite.
FUZZY_CUTOFF = 0.8

router = APIRouter(prefix="/gate", tags=["gate"])


class PlateRequest(BaseModel):
    plate_nr: str


def _norm(plate: str) -> str:
    """Normalizeaza placuta pentru comparatie: fara spatii/cratime, majuscule."""
    return re.sub(r"[\s\-]", "", plate or "").upper()


def _find_car(db: Session, plate_nr: str):
    norm = _norm(plate_nr)
    if not norm:
        return None
    # Comparam placutele normalizate si pe partea de DB (scoatem spatii/cratime).
    col = func.upper(func.replace(func.replace(models.Car.plate_nr, " ", ""), "-", ""))
    return db.query(models.Car).filter(col == norm).first()


def _counts(db: Session):
    total = db.query(models.ParkingSpot).count()
    occupied = db.query(models.AccessLog).filter(models.AccessLog.exit_time == None).count()  # noqa: E711
    return total, occupied, max(0, total - occupied)


def _open_sessions(db: Session):
    """Sesiunile deschise (masini aflate inauntru): [(access_log, placuta_normalizata)]."""
    logs = db.query(models.AccessLog).filter(models.AccessLog.exit_time == None).all()  # noqa: E711
    return [(log, _norm(log.car.plate_nr)) for log in logs if log.car]


def _match_exit_session(sessions, norm_plate):
    """Alege sesiunea de inchis la iesire, robust la erori OCR.

    sessions: [(log, plate_norm)] (doar masini inauntru).
    1) potrivire exacta;  2) fuzzy (cea mai apropiata placuta);
    3) daca e o singura masina inauntru, trebuie sa fie aceea.
    Intoarce (log, reason) sau (None, reason).
    """
    if not sessions:
        return None, "no_session"

    by_plate = {p: log for log, p in sessions}

    if norm_plate and norm_plate in by_plate:
        return by_plate[norm_plate], "ok"

    if norm_plate:
        close = difflib.get_close_matches(norm_plate, list(by_plate), n=1, cutoff=FUZZY_CUTOFF)
        if close:
            return by_plate[close[0]], "fuzzy"

    if len(sessions) == 1:                 # o singura masina inauntru -> ea e
        return sessions[0][0], "single_session"

    return None, "no_match"                # ambiguu: o lasam sa iasa, fara taxare


@router.post("/check-entry")
def check_entry(req: PlateRequest, db: Session = Depends(get_db)):
    """Read-only: are voie sa intre? (placuta cunoscuta, nu e deja inauntru, e loc)"""
    total, occupied, free = _counts(db)
    car = _find_car(db, req.plate_nr)
    if not car:
        return {"authorized": False, "reason": "unknown_plate", "free_spots": free}

    active = db.query(models.AccessLog).filter(
        models.AccessLog.vehicle_id == car.id,
        models.AccessLog.exit_time == None,  # noqa: E711
    ).first()
    if active:
        return {"authorized": False, "reason": "already_inside", "free_spots": free}
    if occupied >= total:
        return {"authorized": False, "reason": "full", "free_spots": free}

    return {"authorized": True, "reason": "ok", "free_spots": free}


@router.post("/confirm-entry")
def confirm_entry(req: PlateRequest, db: Session = Depends(get_db)):
    """Ocupa un loc: creeaza access_log (dupa ce masina a trecut fizic de bariera)."""
    now = datetime.now()
    car = _find_car(db, req.plate_nr)
    if not car:
        _, _, free = _counts(db)
        return {"ok": False, "reason": "unknown_plate", "free_spots": free}

    active = db.query(models.AccessLog).filter(
        models.AccessLog.vehicle_id == car.id,
        models.AccessLog.exit_time == None,  # noqa: E711
    ).first()
    if active:  # idempotenta: deja inregistrat
        _, _, free = _counts(db)
        return {"ok": True, "reason": "already_inside", "free_spots": free}

    # access_log cere reservation_id NOT NULL: folosim o rezervare ACTIVE daca exista,
    # altfel cream una ad-hoc pe un loc liber.
    reservation = db.query(models.Reservation).filter(
        models.Reservation.vehicle_id == car.id,
        models.Reservation.status == models.ReservationStatus.ACTIVE,
    ).first()

    if reservation:
        reservation.status = models.ReservationStatus.CHECKED_IN
        reservation_id = reservation.id
    else:
        occupied_spot_ids = [
            log.reservation.spot_id
            for log in db.query(models.AccessLog).filter(models.AccessLog.exit_time == None).all()  # noqa: E711
            if log.reservation
        ]
        available_spot = db.query(models.ParkingSpot).filter(
            ~models.ParkingSpot.id.in_(occupied_spot_ids) if occupied_spot_ids else True
        ).first()
        if available_spot is None:
            _, _, free = _counts(db)
            return {"ok": False, "reason": "full", "free_spots": free}

        dummy = models.Reservation(
            user_id=car.user_id,
            vehicle_id=car.id,
            spot_id=available_spot.id,
            name="Gate Entry",
            start_time=now,
            end_time=now + timedelta(hours=24),   # placeholder: iesirea inchide sesiunea
            status=models.ReservationStatus.CHECKED_IN,
        )
        db.add(dummy)
        db.commit()
        db.refresh(dummy)
        reservation_id = dummy.id

    db.add(models.AccessLog(vehicle_id=car.id, entry_time=now, reservation_id=reservation_id))
    db.commit()

    _, _, free = _counts(db)
    return {"ok": True, "reason": "ok", "free_spots": free}


@router.post("/check-exit")
def check_exit(req: PlateRequest, db: Session = Depends(get_db)):
    """Read-only: placuta citita corespunde unei masini aflate inauntru? (fara taxare)

    Poarta tine galben si reincearca pana primeste matched=True, abia apoi deschide
    -> nu lasam sa iasa o masina pe care nu o putem identifica.
    """
    log, reason = _match_exit_session(_open_sessions(db), _norm(req.plate_nr))
    if log is None:
        return {"matched": False, "reason": reason, "plate": None}
    return {"matched": True, "reason": reason, "plate": log.car.plate_nr}


@router.post("/exit")
def gate_exit(req: PlateRequest, db: Session = Depends(get_db)):
    """Inchide sesiunea + taie tokens (poate negativ). Iesirea e MEREU permisa.

    Potrivirea placutei se face fata de masinile AFLATE INAUNTRU (sesiuni deschise),
    cu toleranta la erori OCR (vezi _match_exit_session). Asa o citire gresita gen
    'CJ20DSI' in loc de 'CJ20DSK' nimereste totusi masina corecta.
    """
    now = datetime.now()
    log, reason = _match_exit_session(_open_sessions(db), _norm(req.plate_nr))

    if log is None:
        # nimic de taxat (no_session / ambiguu) -> o lasam totusi sa iasa
        _, _, free = _counts(db)
        return {"allowed": True, "reason": reason, "tokens_charged": 0, "free_spots": free}

    log.exit_time = now
    hours = (now - log.entry_time).total_seconds() / 3600.0
    cost = max(0, math.ceil(hours) * TOKEN_COST_PER_HOUR)
    log.tokens_paid = cost

    owner = log.car.owner
    owner.tokens -= cost          # poate deveni negativ -> penalizare implicita

    if hours >= LOYALTY_SESSION_MIN_HOURS:
        owner.loyalty_sessions += 1
        if owner.loyalty_sessions >= LOYALTY_SESSIONS_REQUIRED:
            owner.loyalty_sessions = 0
            owner.tokens += 1

    if log.reservation:
        log.reservation.status = models.ReservationStatus.COMPLETED

    db.commit()

    _, _, free = _counts(db)
    return {
        "allowed": True,
        "reason": reason,                  # ok | fuzzy | single_session
        "matched_plate": log.car.plate_nr,  # ce placuta a taxat de fapt
        "tokens_charged": cost,
        "tokens_balance": owner.tokens,
        "free_spots": free,
    }
