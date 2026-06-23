"""
Procesul de control al parcarii — punctul de pornire.

Leaga piesele:
  - SerialLink   (thread): citeste Arduino, trimite comenzi BAR/SEM/LCD.
  - OcrWorker    (thread): camera + RapidOCR + validare + check_entry la backend.
  - StateMachine (thread principal): consuma toate evenimentele si decide;
    vorbeste cu backend-ul `mobbe` (confirm-entry / exit) prin db.py.

Toate evenimentele (senzori, OCR, RDY) curg intr-o singura coada `events`,
procesata secvential de FSM -> stare cu un singur proprietar.

Rulare:  uv run -m control.main   (din Parking-System/)
Necesita backend-ul `mobbe` pornit (docker compose up) pe --backend.
"""

import argparse
import logging
import queue
import sys

from . import db
from .ocr_worker import OcrWorker
from .serial_link import SerialLink
from .state_machine import StateMachine


def main():
    ap = argparse.ArgumentParser(description="Proces de control parcare (RPi)")
    ap.add_argument("--port", default="/dev/ttyUSB0")
    ap.add_argument("--baud", type=int, default=9600)
    ap.add_argument("--backend", default="http://127.0.0.1:8080", help="URL backend mobbe")
    ap.add_argument("--debug", action="store_true", help="logging mai detaliat")
    args = ap.parse_args()

    logging.basicConfig(
        level=logging.DEBUG if args.debug else logging.INFO,
        format="%(asctime)s %(name)-12s %(message)s",
        datefmt="%H:%M:%S",
    )

    db.set_base_url(args.backend)

    events: "queue.Queue[tuple]" = queue.Queue()
    ocr_queue: "queue.Queue[str]" = queue.Queue()

    try:
        link = SerialLink(args.port, args.baud, on_event=events.put)
    except Exception as e:  # noqa: BLE001
        sys.exit(f"Nu pot deschide {args.port}: {e}\n"
                 f"Verifica:  ls /dev/ttyUSB* /dev/ttyACM*  si grupul 'dialout'.")

    worker = OcrWorker(ocr_queue, emit=events.put)
    fsm = StateMachine(link, ocr_queue, events)

    link.start()
    print(f"Serial {args.port} @ {args.baud}. Backend {args.backend}.")
    print("Astept RDY de la Arduino...")
    if not link.wait_ready(timeout=5):
        print("(N-am primit RDY in 5s — continui oricum.)")

    print("Pornire OCR (init camera + RapidOCR, dureaza cateva secunde)...")
    worker.start()
    print("Control activ. Ctrl-C pentru oprire.\n")

    try:
        fsm.run()
    except KeyboardInterrupt:
        pass
    finally:
        link.stop()
        worker.stop()
        print("\nOprire control.")


if __name__ == "__main__":
    main()
