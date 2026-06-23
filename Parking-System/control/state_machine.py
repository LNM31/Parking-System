"""
Masina de stari a parcarii — transpunerea directa a celor doua diagrame
(cazul de intrare + cazul de iesire).

Un SINGUR thread o ruleaza: consuma o coada de evenimente (senzori, rezultate OCR,
plata, RDY) si o proceseaza secvential. Asa, starea portilor are un singur
proprietar -> fara lock-uri, usor de rationat.

Repartizare dispozitive partajate: LCD = doar intrarea, semafor = doar iesirea.
Inchidere bariera pe frontul cazator al senzorului de dupa bariera (0->1->0).
"""

import queue
from enum import Enum, auto

from . import db


class S(Enum):
    IDLE = auto()
    VERIFIC = auto()          # OCR + DB in curs
    RESPINS = auto()          # intrare respinsa: hold pana pleaca masina (SE1:0)
    FULL = auto()             # parcare plina: hold pana pleaca masina
    DESCHIS = auto()          # bariera ridicata, astept trecerea masinii
    ASTEAPTA_PLATA = auto()   # iesire: astept push-ul de plata


class Gate:
    def __init__(self, name):
        self.name = name
        self.state = S.IDLE
        self.plate = None
        self.back_armed = False   # am vazut deja "1" pe senzorul de dupa bariera?

    def reset(self):
        self.state = S.IDLE
        self.plate = None
        self.back_armed = False


class StateMachine:
    def __init__(self, link, ocr_queue, events):
        self.link = link
        self.ocr_queue = ocr_queue
        self.events = events
        self.entry = Gate("intrare")
        self.exit = Gate("iesire")

    # ─── bucla principala (thread unic) ───────────────────────────────────────
    def run(self):
        self._sync_displays()
        while True:
            ev = self.events.get()
            kind = ev[0]
            if kind == "sensor":
                self._on_sensor(ev[1], ev[2])
            elif kind == "ocr_result":
                self._on_ocr_result(ev[1], ev[2], ev[3])
            elif kind == "payment":
                self._on_payment(ev[1])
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
                if db.free_spots() <= 0:
                    self.link.lcd("FULL")
                    g.state = S.FULL
                else:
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
            db.register_entry(g.plate)
            g.reset()
            self._show_spots()

    # ─── IESIRE ───────────────────────────────────────────────────────────────
    def _exit_front(self, val):
        g = self.exit
        if val == 1:
            if g.state == S.IDLE:
                self.link.semaphore("YELLOW")
                g.state = S.VERIFIC
                self.ocr_queue.put("iesire")
        else:  # SX1:0 — masina a plecat din fata barierei
            if g.state in (S.VERIFIC, S.ASTEAPTA_PLATA):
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
            db.register_exit(g.plate)
            g.reset()

    # ─── rezultate OCR ────────────────────────────────────────────────────────
    def _on_ocr_result(self, gate, plate, decision):
        if gate == "intrare":
            g = self.entry
            if g.state != S.VERIFIC:
                return                              # masina a plecat intre timp
            g.plate = plate
            if decision == "granted":
                self.link.barrier("EU")
                self.link.lcd("GRANTED", "", plate or "")
                g.state = S.DESCHIS
            else:
                self.link.lcd("DENIED", "", plate or "")
                g.state = S.RESPINS                 # hold, fara re-interogare
        else:  # iesire
            g = self.exit
            if g.state != S.VERIFIC:
                return
            g.plate = plate
            if decision == "paid":
                self._open_exit()
            else:
                self.link.semaphore("RED")
                g.state = S.ASTEAPTA_PLATA          # astept push de plata

    # ─── plata (push de la backend) ───────────────────────────────────────────
    def _on_payment(self, plate):
        g = self.exit
        if g.state == S.ASTEAPTA_PLATA and g.plate == plate:
            self._open_exit()

    def _open_exit(self):
        self.link.barrier("XU")
        self.link.semaphore("GREEN")
        self.exit.state = S.DESCHIS

    # ─── reset la repornirea Arduino ──────────────────────────────────────────
    def _on_rdy(self):
        self.entry.reset()
        self.exit.reset()
        self._sync_displays()

    # ─── helperi afisaj ───────────────────────────────────────────────────────
    def _sync_displays(self):
        self._show_spots()
        self.link.semaphore("RED")

    def _show_spots(self):
        self.link.lcd("SPOTS", db.free_spots(), "")
