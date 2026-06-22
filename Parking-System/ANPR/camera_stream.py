#!/usr/bin/env python3
"""
Preview live al camerei RPi, vizibil pe reteaua locala (MJPEG, fara OCR).

Scop: consum minim de CPU si memorie. Doar capteaza si trimite imaginea.
Fara RapidOCR, fara procesare, fara thread-uri suplimentare.

Deschizi de pe laptop:  http://IP_RASPBERRY:8081
"""

import io
import os
import time

from flask import Flask, Response
from picamera2 import Picamera2
from PIL import Image

# ─── Configurare (tinta: usor pe Pi) ──────────────────────────────────────────
# RESOLUTION   = (640, 480)   # rezolutie mica = CPU/banda mici
RESOLUTION   = (854, 480)   # rezolutie mica = CPU/banda mici
FPS          = 10           # putine cadre, cat sa vezi ce e in fata camerei
JPEG_QUALITY = 60           # calitate modesta, suficienta pentru preview
HOST         = "0.0.0.0"    # vizibil pe toata reteaua locala
PORT         = 8081


def init_camera():
    cam = Picamera2()
    cfg = cam.create_video_configuration(
        main={"size": RESOLUTION, "format": "RGB888"}
    )
    cam.configure(cfg)
    cam.start()
    time.sleep(2)
    print("Camera pornita.")
    return cam


app = Flask(__name__)
camera = None


def mjpeg_generator():
    period = 1.0 / FPS
    buf = io.BytesIO()
    while True:
        t0 = time.time()
        frame = camera.capture_array()          # RGB888 numpy array
        img = Image.fromarray(frame)            # PIL nu necesita conversie BGR
        buf.seek(0)
        buf.truncate()
        img.save(buf, format="JPEG", quality=JPEG_QUALITY)
        jpg = buf.getvalue()
        yield (b"--frame\r\n"
               b"Content-Type: image/jpeg\r\n\r\n" + jpg + b"\r\n")
        dt = time.time() - t0
        if dt < period:
            time.sleep(period - dt)


@app.route("/")
def index():
    return ('<html><body style="margin:0;background:#111;text-align:center">'
            '<h2 style="color:#eee;font-family:sans-serif">Camera live</h2>'
            '<img src="/video_feed" style="max-width:100%">'
            '</body></html>')


@app.route("/video_feed")
def video_feed():
    return Response(mjpeg_generator(),
                    mimetype="multipart/x-mixed-replace; boundary=frame")


def main():
    global camera
    camera = init_camera()
    pid = os.getpid()
    print(f"\n=== Camera live pe http://<IP_RPI>:{PORT}  | Ctrl+C pentru oprire ===")
    print(f"PID: {pid}   monitorizare:  top -p {pid}   (sau: ps -o pid,%cpu,%mem,rss -p {pid})\n")
    try:
        app.run(host=HOST, port=PORT, threaded=True)
    finally:
        camera.stop()
        print("\nOprire preview.")


if __name__ == "__main__":
    main()
