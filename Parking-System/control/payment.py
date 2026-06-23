"""
Ascultator pentru notificarea de PLATA (push de la backend-ul mobil).

Plata NU se face prin poll. Cand backend-ul inregistreaza plata, lovește acest
endpoint -> marcam placuta ca platita si trimitem un eveniment in FSM, care
deschide bariera de iesire daca masina asteapta.

STARE: stub HTTP minimal. TODO: aliniaza la contractul real al backend-ului
(autentificare, payload JSON, format placuta identic cu cel din OCR).

Test manual:
  curl -X POST "http://<IP_RPI>:8090/pay?plate=TM%2006%20EHL"
"""

import threading
import urllib.parse
from http.server import BaseHTTPRequestHandler, HTTPServer

from . import db


class PaymentListener:
    def __init__(self, emit, port: int = 8090):
        self._emit = emit            # callable(("payment", plate))
        self._port = port

    def start(self):
        emit = self._emit

        class Handler(BaseHTTPRequestHandler):
            def do_POST(self):
                query = urllib.parse.urlparse(self.path).query
                plate = urllib.parse.parse_qs(query).get("plate", [""])[0].strip()
                if plate:
                    db.mark_paid(plate)              # oglindeste starea de plata
                    emit(("payment", plate))
                    self.send_response(200)
                    self.end_headers()
                    self.wfile.write(b"OK")
                else:
                    self.send_response(400)
                    self.end_headers()
                    self.wfile.write(b"lipseste 'plate'")

            def log_message(self, *args):
                pass                                 # fara zgomot pe stdout

        server = HTTPServer(("0.0.0.0", self._port), Handler)
        threading.Thread(target=server.serve_forever, daemon=True, name="payment").start()
