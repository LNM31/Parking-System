"""
Procesul de control al parcarii — punctul de pornire.

Leaga piesele:
  - SerialLink   (thread): citeste Arduino, trimite comenzi BAR/SEM/LCD.
  - OcrWorker    (thread): camera + RapidOCR + validare + decizie DB.
  - PaymentListener (thread): endpoint HTTP pt. push-ul de plata.
  - StateMachine (thread principal): consuma toate evenimentele si decide.

Toate evenimentele (senzori, OCR, plata, RDY) curg intr-o singura coada
`events`, procesata secvential de FSM -> stare cu un singur proprietar.

Rulare:  uv run -m control.main   (din Parking-System/)
"""

import argparse
import queue
import sys

from .ocr_worker import OcrWorker
from .payment import PaymentListener
from .serial_link import SerialLink
from .state_machine import StateMachine


def main():
    ap = argparse.ArgumentParser(description="Proces de control parcare (RPi)")
    ap.add_argument("--port", default="/dev/ttyUSB0")
    ap.add_argument("--baud", type=int, default=9600)
    ap.add_argument("--http-port", type=int, default=8090, help="port endpoint plata")
    args = ap.parse_args()

    events: "queue.Queue[tuple]" = queue.Queue()
    ocr_queue: "queue.Queue[str]" = queue.Queue()

    try:
        link = SerialLink(args.port, args.baud, on_event=events.put)
    except Exception as e:  # noqa: BLE001
        sys.exit(f"Nu pot deschide {args.port}: {e}\n"
                 f"Verifica:  ls /dev/ttyUSB* /dev/ttyACM*  si grupul 'dialout'.")

    worker = OcrWorker(ocr_queue, emit=events.put)
    payment = PaymentListener(events.put, port=args.http_port)
    fsm = StateMachine(link, ocr_queue, events)

    link.start()
    print(f"Serial {args.port} @ {args.baud}. Astept RDY de la Arduino...")
    if not link.wait_ready(timeout=5):
        print("(N-am primit RDY in 5s — continui oricum.)")

    print("Pornire OCR (init camera + RapidOCR, dureaza cateva secunde)...")
    worker.start()
    payment.start()
    print(f"Endpoint plata: POST http://<IP_RPI>:{args.http_port}/pay?plate=...")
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
