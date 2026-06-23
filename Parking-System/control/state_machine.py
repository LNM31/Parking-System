"""
Masina de stari a parcarii — transpunerea directa a celor doua diagrame
(cazul de intrare + cazul de iesire).

Un SINGUR thread o ruleaza: consuma o coada de evenimente (senzori, rezultate OCR,
RDY) si o proceseaza secvential. Asa, starea portilor are un singur proprietar
-> fara lock-uri, usor de rationat.

Repartizare dispozitive: LCD = doar intrarea, semafor = doar iesirea.
Inchidere bariera pe frontul cazator al senzorului de dupa bariera (0->1->0).

Plata (model tokens): iesirea e MEREU permisa; taxarea se face automat dupa ce
masina trece (db.exit_session -> taie tokens, poate negativ). Fara push de plata.

Apelurile catre backend (localhost) se fac din acest thread; sunt rapide. Numarul
de locuri libere e tinut in cache (`self.free`) ca sa nu interogam pe calea critica.
"""

import logging
from enum import Enum, auto

from . import db

log = logging.getLogger("control.fsm")

# La iesire, cate runde de OCR (semafor galben) incercam pe o citire esuata
# inainte sa deschidem oricum (nu putem bloca o masina inauntru).
MAX_EXIT_OCR_ATTEMPTS = 2


class S(Enum):
    IDLE = auto()
    VERIFIC = auto()      # OCR + verificare backend in curs
    RESPINS = auto()      # intrare respinsa: hold pana pleaca masina (SE1:0)
    FULL = auto()         # parcare plina: hold pana pleaca masina
    DESCHIS = auto()      # bariera ridicata, astept trecerea masinii


class Gate:
    def __init__(self, name):
        self.name = name
        self.state = S.IDLE
        self.plate = None
        self.back_armed = False   # am vazut deja "1" pe senzorul de dupa bariera?
        self.ocr_attempts = 0     # runde OCR esuate (folosit la iesire)

    def reset(self):
        self.state = S.IDLE
        self.plate = None
        self.back_armed = False
        self.ocr_attempts = 0


class StateMachine:
    def __init__(self, link, ocr_queue, events):
        self.link = link
        self.ocr_queue = ocr_queue
        self.events = events
        self.entry = Gate("intrare")
        self.exit = Gate("iesire")
        self.free = None          # locuri libere (cache); aflat la pornire/RDY

    # ─── bucla principala (thread unic) ───────────────────────────────────────
    def run(self):
        self._refresh_free()
        self._sync_displays()
        while True:
            ev = self.events.get()
            kind = ev[0]
            if kind == "sensor":
                self._on_sensor(ev[1], ev[2])
            elif kind == "ocr_result":
                self._on_ocr_result(ev[1], ev[2], ev[3])
            elif kind == "rdy":
                self._on_rdy()

    # ─── dispecer senzori ─────────────────────────────────────────────────────
    def _on_sensor(self, name, val):
        if name == "SE1":
            self._entry_front(val)
        elif name == "SE2":
            self._entry_back(val)
        elif name == "SX1":
            self._exit_front(val)
        elif name == "SX2":
            self._exit_back(val)

    # ─── INTRARE ──────────────────────────────────────────────────────────────
    def _entry_front(self, val):
        g = self.entry
        if val == 1:
            if g.state == S.IDLE:
                if self.free is not None and self.free <= 0:    # "are loc?" (din cache)
                    log.info("intrare: SE1=1, parcare plina (free=%s) -> FULL", self.free)
                    self.link.lcd("FULL")
                    g.state = S.FULL
                else:
                    log.info("intrare: SE1=1, free=%s -> VERIFIC (OCR)", self.free)
                    self.link.lcd("VALIDATING")
                    g.state = S.VERIFIC
                    self.ocr_queue.put("intrare")
        else:  # SE1:0 — masina a plecat din fata barierei
            if g.state in (S.RESPINS, S.FULL, S.VERIFIC):
                g.reset()
                self._show_spots()

    def _entry_back(self, val):
        g = self.entry
        if g.state != S.DESCHIS:
            return
        if val == 1:
            g.back_armed = True                     # masina e in dreptul SE2 -> NU inchide
        elif val == 0 and g.back_armed:             # a eliberat zona -> inchide acum
            self.link.barrier("ED")
            resp = db.confirm_entry(g.plate)        # ocupa locul in DB
            log.info("intrare: SE2 1->0, confirm_entry(%r) -> %s", g.plate, resp)
            self._update_free(resp)
            g.reset()
            self._show_spots()

    # ─── IESIRE ───────────────────────────────────────────────────────────────
    def _exit_front(self, val):
        g = self.exit
        if val == 1:
            if g.state == S.IDLE:
                log.info("iesire: SX1=1 -> VERIFIC (OCR)")
                g.ocr_attempts = 0
                self.link.semaphore("YELLOW")
                g.state = S.VERIFIC
                self.ocr_queue.put("iesire")
        else:  # SX1:0 — masina a plecat din fata barierei
            if g.state == S.VERIFIC:
                g.reset()
                self.link.semaphore("RED")

    def _exit_back(self, val):
        g = self.exit
        if g.state != S.DESCHIS:
            return
        if val == 1:
            g.back_armed = True
        elif val == 0 and g.back_armed:
            self.link.barrier("XD")
            self.link.semaphore("RED")
            resp = db.exit_session(g.plate)         # taie tokens (poate negativ)
            log.info("iesire: SX2 1->0, exit_session(%r) -> %s", g.plate, resp)
            self._update_free(resp)
            g.reset()
            self._show_spots()

    # ─── rezultate OCR ────────────────────────────────────────────────────────
    def _on_ocr_result(self, gate, plate, info):
        if gate == "intrare":
            g = self.entry
            if g.state != S.VERIFIC:
                return                              # masina a plecat intre timp
            g.plate = plate
            self._update_free(info)
            if info and info.get("authorized"):
                log.info("intrare: %r ACCEPTAT -> deschid", plate)
                self.link.barrier("EU")
                self.link.lcd("GRANTED", "", plate or "")
                g.state = S.DESCHIS
            elif info and info.get("reason") == "full":
                log.info("intrare: %r -> parcare plina", plate)
                self.link.lcd("FULL")
                g.state = S.FULL
            else:                                   # unknown_plate / already_inside / eroare
                log.info("intrare: %r RESPINS (%s)", plate,
                         info.get("reason") if info else "eroare")
                self.link.lcd("DENIED", "", plate or "")
                g.state = S.RESPINS                 # hold, fara re-interogare
        else:  # iesire — mereu permisa (nu putem bloca o masina inauntru)
            g = self.exit
            if g.state != S.VERIFIC:
                return
            if plate is None:                       # OCR n-a citit -> raman galben si reincerc
                g.ocr_attempts += 1
                if g.ocr_attempts < MAX_EXIT_OCR_ATTEMPTS:
                    log.info("iesire: OCR n-a citit (incercarea %d/%d), raman galben",
                             g.ocr_attempts, MAX_EXIT_OCR_ATTEMPTS)
                    self.ocr_queue.put("iesire")    # ramane VERIFIC -> semafor galben
                    return
                log.info("iesire: OCR n-a citit dupa %d incercari -> deschid oricum",
                         g.ocr_attempts)
            g.plate = plate                         # placuta citita SAU None (taxare prin fallback)
            log.info("iesire: %r -> deschid (taxez la trecere)", plate)
            self.link.barrier("XU")
            self.link.semaphore("GREEN")
            g.state = S.DESCHIS

    # ─── reset la repornirea Arduino ──────────────────────────────────────────
    def _on_rdy(self):
        self.entry.reset()
        self.exit.reset()
        self._refresh_free()
        self._sync_displays()

    # ─── helperi ──────────────────────────────────────────────────────────────
    def _refresh_free(self):
        f = db.free_spots()
        self.free = f if f is not None else db.TOTAL_SPOTS   # fallback optimist

    def _update_free(self, resp):
        if resp and resp.get("free_spots") is not None:
            self.free = resp["free_spots"]

    def _sync_displays(self):
        self._show_spots()
        self.link.semaphore("RED")

    def _show_spots(self):
        self.link.lcd("SPOTS", self.free if self.free is not None else "", "")
