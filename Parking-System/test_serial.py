#!/usr/bin/env python3
"""
Test de comunicare RPi <-> Arduino Nano (USB-serial @ 9600).

Verifica protocolul cadrat TIP:ARG:
  Nano -> RPi : RDY, HB, SE1/SE2/SX1/SX2 :1/:0, ACK:EU/ED/XU/XD
  RPi  -> Nano: BAR:*, SEM:*, LCD:layout;spots;plate

Moduri:
  --mode auto         ruleaza o secventa si verifica ACK-urile (default)
  --mode interactive  tastezi comenzi manual; senzorii/HB apar live
  --mode listen       doar asculta (vezi RDY/HB/senzori, fara sa trimiti)

Ex:
  uv run test_serial.py
  uv run test_serial.py --mode interactive
  uv run test_serial.py --port /dev/ttyACM0 --mode listen
"""
# BAR:EU
# BAR:ED
# BAR:XU
# BAR:XD
import argparse
import sys
import threading
import time
from datetime import datetime

try:
    import serial
except ImportError:
    sys.exit("Lipseste pyserial.  Ruleaza:  uv add pyserial   (sau: pip install pyserial)")


class NanoLink:
    """Un singur thread deține portul (citire). Scrierile se serializeaza pe loc."""

    def __init__(self, port, baud):
        self.ser = serial.Serial(port, baud, timeout=0.2)
        self._ack = {}                       # actiune ("EU"...) -> threading.Event
        self._ack_lock = threading.Lock()
        self.ready = threading.Event()
        self._stop = threading.Event()
        self._reader = threading.Thread(target=self._read_loop, daemon=True)

    def start(self):
        self._reader.start()

    def stop(self):
        self._stop.set()
        time.sleep(0.3)
        self.ser.close()

    # ---- receptie ----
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
                self._on_line(line)

    def _on_line(self, line):
        ts = datetime.now().strftime("%H:%M:%S.%f")[:-3]
        print(f"[{ts}]  <- {line}")
        if line == "RDY":
            self.ready.set()
        elif line.startswith("ACK:"):
            with self._ack_lock:
                ev = self._ack.get(line[4:])
            if ev:
                ev.set()

    # ---- emisie ----
    def send(self, cmd):
        ts = datetime.now().strftime("%H:%M:%S.%f")[:-3]
        print(f"[{ts}]  -> {cmd}")
        self.ser.write((cmd + "\n").encode())

    def bariera(self, actiune, timeout=3.0):
        """actiune: EU|ED|XU|XD — trimite BAR:<actiune> si asteapta ACK:<actiune>."""
        ev = threading.Event()
        with self._ack_lock:
            self._ack[actiune] = ev
        self.send(f"BAR:{actiune}")
        ok = ev.wait(timeout)
        with self._ack_lock:
            self._ack.pop(actiune, None)
        return ok


# ─── Moduri ───────────────────────────────────────────────────────────────────
def mode_listen(link):
    print("Ascult... misca mana prin fata senzorilor. Ctrl-C pentru oprire.\n")
    while True:
        time.sleep(1)


def mode_interactive(link):
    print("Tasteaza comenzi (ex: LCD:GRANTED;4;TM06EHL).  'q' = iesire.\n")
    while True:
        try:
            cmd = input().strip()
        except EOFError:
            break
        if cmd in ("q", "quit", "exit"):
            break
        if cmd:
            link.send(cmd)


def mode_auto(link):
    print("\n--- LCD (intrare) ---")
    for cmd in ["LCD:SPOTS;3;", "LCD:VALIDATING;;",
                "LCD:GRANTED;4;TM06EHL", "LCD:DENIED;;B12ABC", "LCD:FULL;;"]:
        link.send(cmd)
        time.sleep(1.5)

    print("\n--- Semafor (iesire) ---")
    for cmd in ["SEM:RED", "SEM:YELLOW", "SEM:GREEN"]:
        link.send(cmd)
        time.sleep(1.0)

    print("\n--- Bariere (cu verificare ACK) ---")
    rezultate = []
    for actiune in ["EU", "ED", "XU", "XD"]:
        ok = link.bariera(actiune)
        rezultate.append((actiune, ok))
        print(f"      => ACK {actiune}: {'OK' if ok else 'LIPSA (timeout 3s)'}")
        time.sleep(0.5)

    # revenire la vizual de repaus
    link.send("LCD:SPOTS;3;")
    link.send("SEM:RED")

    print("\n=== REZULTAT ===")
    for a, ok in rezultate:
        print(f"  BAR:{a:<2} -> {'ACK OK' if ok else 'FARA ACK'}")
    all_ok = all(ok for _, ok in rezultate)
    print("Bariere:", "TOATE OK ✓" if all_ok else "PROBLEME ✗ (vezi mai sus)")
    if not all_ok:
        print("Hint: daca lipsesc ACK-urile, verifica ca ai incarcat firmware-ul nou (pio run -t upload).")


def main():
    ap = argparse.ArgumentParser(description="Test comunicare RPi <-> Arduino Nano")
    ap.add_argument("--port", default="/dev/ttyUSB0")
    ap.add_argument("--baud", type=int, default=9600)
    ap.add_argument("--mode", choices=["auto", "interactive", "listen"], default="auto")
    args = ap.parse_args()

    try:
        link = NanoLink(args.port, args.baud)
    except serial.SerialException as e:
        sys.exit(f"Nu pot deschide {args.port}: {e}\n"
                 f"Verifica:  ls /dev/ttyUSB* /dev/ttyACM*   si grupul 'dialout'.")

    link.start()
    print(f"Port {args.port} @ {args.baud}.  Astept RDY (Nano se reseteaza la conectare)...")
    if link.ready.wait(timeout=5):
        print("Nano READY.")
    else:
        print("(N-am primit RDY in 5s — continui oricum.)")

    try:
        {"auto": mode_auto, "interactive": mode_interactive, "listen": mode_listen}[args.mode](link)
    except KeyboardInterrupt:
        pass
    finally:
        link.stop()
        print("\nInchis.")


if __name__ == "__main__":
    main()
