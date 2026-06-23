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


@router.post("/exit")
def gate_exit(req: PlateRequest, db: Session = Depends(get_db)):
    """Inchide sesiunea + taie tokens (poate negativ). Iesirea e MEREU permisa."""
    now = datetime.now()
    car = _find_car(db, req.plate_nr)
    if not car:
        _, _, free = _counts(db)
        return {"allowed": True, "reason": "unknown_plate", "tokens_charged": 0, "free_spots": free}

    log = db.query(models.AccessLog).filter(
        models.AccessLog.vehicle_id == car.id,
        models.AccessLog.exit_time == None,  # noqa: E711
    ).order_by(models.AccessLog.entry_time.desc()).first()
    if not log:
        _, _, free = _counts(db)
        return {"allowed": True, "reason": "no_session", "tokens_charged": 0, "free_spots": free}

    log.exit_time = now
    hours = (now - log.entry_time).total_seconds() / 3600.0
    cost = max(0, math.ceil(hours) * TOKEN_COST_PER_HOUR)
    log.tokens_paid = cost

    owner = car.owner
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
        "reason": "ok",
        "tokens_charged": cost,
        "tokens_balance": owner.tokens,
        "free_spots": free,
    }
