"""
Legatura serial cu Arduino Nano (USB-serial @ 9600).

Un singur thread DETINE portul (citire). Scrierile se serializeaza cu un Lock.
Mesajele primite (senzori, RDY) sunt impinse catre FSM printr-un callback `on_event`.
ACK-urile sunt rezolvate local (Event-uri), ca `barrier()` sa poata bloca pana
cand servo-ul confirma.

Protocol: vezi CLAUDE.md.
"""

import threading
import time

import serial


class SerialLink:
    def __init__(self, port: str, baud: int, on_event):
        # on_event: callable(tuple) -> pune evenimentul in coada FSM-ului.
        self._on_event = on_event
        self.ser = serial.Serial(port, baud, timeout=0.2)

        self._write_lock = threading.Lock()
        self._ack_lock = threading.Lock()
        self._ack: dict[str, threading.Event] = {}

        self.ready = threading.Event()
        self._last_hb = time.monotonic()

        self._stop = threading.Event()
        self._reader = threading.Thread(target=self._read_loop, daemon=True, name="uart")

    # ─── ciclu de viata ───────────────────────────────────────────────────────
    def start(self):
        self._reader.start()

    def wait_ready(self, timeout=5.0) -> bool:
        return self.ready.wait(timeout)

    def stop(self):
        self._stop.set()
        time.sleep(0.3)
        self.ser.close()

    # ─── receptie (un singur thread) ──────────────────────────────────────────
    def _read_loop(self):
        while not self._stop.is_set():
            try:
                raw = self.ser.readline()
            except Exception:
                break
            if not raw:
                continue
            line = raw.decode(errors="ignore").strip()
            if line:
                self._handle_line(line)

    def _handle_line(self, line: str):
        tip, _, arg = line.partition(":")

        if tip in ("SE1", "SE2", "SX1", "SX2"):
            self._on_event(("sensor", tip, 1 if arg == "1" else 0))
        elif tip == "ACK":
            with self._ack_lock:
                ev = self._ack.get(arg)
            if ev:
                ev.set()
        elif line == "HB":
            self._last_hb = time.monotonic()
        elif line == "RDY":
            self.ready.set()
            self._on_event(("rdy",))
        # else: linie necunoscuta -> ignoram

    def seconds_since_hb(self) -> float:
        return time.monotonic() - self._last_hb

    # ─── emisie ───────────────────────────────────────────────────────────────
    def send(self, cmd: str):
        with self._write_lock:
            self.ser.write((cmd + "\n").encode())

    def semaphore(self, color: str):
        """color: RED | YELLOW | GREEN (doar iesire)."""
        self.send(f"SEM:{color}")

    def lcd(self, layout: str, spots="", plate=""):
        """layout: SPOTS|VALIDATING|GRANTED|DENIED|FULL (doar intrare)."""
        self.send(f"LCD:{layout};{spots};{plate}")

    def barrier(self, action: str, timeout=3.0) -> bool:
        """action: EU|ED|XU|XD. Trimite BAR:<action> si asteapta ACK:<action>."""
        ev = threading.Event()
        with self._ack_lock:
            self._ack[action] = ev
        self.send(f"BAR:{action}")
        ok = ev.wait(timeout)
        with self._ack_lock:
            self._ack.pop(action, None)
        return ok
