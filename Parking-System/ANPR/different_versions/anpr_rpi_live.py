#!/usr/bin/env python3
"""
anpr_rpi.py + preview live al camerei, intr-un singur proces.

Pastreaza EXACT logica din anpr_rpi.py (ROI -> OCR pe crop -> print in consola),
si adauga peste un preview MJPEG usor, vizibil pe reteaua locala.

Obiectiv: consum apropiat de anpr_rpi.py, NU de anpr_stream.py.
  - OCR ruleaza pe crop-ul plituirii (find_plate_roi), nu pe frame-ul intreg
  - thread-urile OCR sunt limitate (vezi OCR_THREADS) ca sa nu sature 4 core-uri
  - preview-ul encodeaza JPEG doar cat timp e un browser conectat

Deschizi de pe laptop:  http://IP_RASPBERRY:8082
"""

import os

# IMPORTANT: setam limitele de thread-uri INAINTE de a importa anpr_rpi
# (care, la randul lui, importa rapidocr/onnxruntime la nivel de modul).
OCR_THREADS = "2"  # cate core-uri max poate folosi OCR-ul; "1" = si mai bland
os.environ.setdefault("OMP_NUM_THREADS",       OCR_THREADS)
os.environ.setdefault("OPENBLAS_NUM_THREADS",  OCR_THREADS)
os.environ.setdefault("ORT_NUM_THREADS",       OCR_THREADS)

import time
import threading

import cv2
from flask import Flask, Response
from picamera2 import Picamera2

# Refolosim TOATA logica existenta (nu o duplicam)
from anpr_rpi import (
    preprocess, find_plate_roi, extract_candidates, init_ocr,
    save_debug_image, SAVE_DEBUG,
)
from validate_number import parse_and_validate_plate

# ─── Configurare ──────────────────────────────────────────────────────────────
CAPTURE_RESOLUTION = (1280, 720)   # frame-ul pe care lucreaza OCR-ul
PREVIEW_RESOLUTION = (640, 480)    # ce trimitem in browser (mai mic = mai usor)
PREVIEW_FPS        = 10            # putine cadre = CPU/banda mici
JPEG_QUALITY       = 60            # calitate modesta, suficienta pt. preview
CAPTURE_INTERVAL   = 2.0           # secunde intre inferentele OCR (ca in anpr_rpi)
HOST               = "0.0.0.0"     # vizibil pe toata reteaua locala
PORT               = 8082

# ─── Stare partajata ──────────────────────────────────────────────────────────
_latest_frame = None
_frame_lock   = threading.Lock()
_last_plate   = ("", False)        # (text de afisat pe preview, este_valid)
_plate_lock   = threading.Lock()
_stop         = threading.Event()


# ─── Thread 1: capturare continua (alimenteaza si OCR-ul, si preview-ul) ──────
def capture_loop(cam):
    global _latest_frame
    period = 1.0 / PREVIEW_FPS
    while not _stop.is_set():
        t0 = time.time()
        frame = cam.capture_array()
        with _frame_lock:
            _latest_frame = frame
        dt = time.time() - t0
        if dt < period:
            time.sleep(period - dt)


# ─── Thread 2: ANPR identic cu anpr_rpi.run(), dar pe frame-ul partajat ───────
def anpr_loop(engine):
    global _last_plate
    while not _stop.is_set():
        with _frame_lock:
            frame = None if _latest_frame is None else _latest_frame.copy()
        if frame is None:
            time.sleep(0.1)
            continue

        gray = preprocess(frame)

        # ROI mai intai (ieftin); fallback pe imaginea intreaga — exact ca anpr_rpi
        roi    = find_plate_roi(gray)
        target = roi if roi is not None else gray

        ocr_result, _ = engine(target)
        results    = ocr_result if ocr_result is not None else []
        candidates = extract_candidates(results)

        if candidates:
            for raw, conf in candidates:
                is_valid, plate, plate_type = parse_and_validate_plate(raw)
                ts = time.strftime('%H:%M:%S')
                if is_valid:
                    print(f"[{ts}] VALID   {plate}  ({plate_type})  |  conf OCR: {conf}")
                    with _plate_lock:
                        _last_plate = (f"{plate} ({plate_type})", True)
                    if SAVE_DEBUG:
                        save_debug_image(frame, plate)
                else:
                    print(f"[{ts}] INVALID '{raw}'  —  {plate_type}")
                    with _plate_lock:
                        _last_plate = (f"? {raw}", False)

        _stop.wait(CAPTURE_INTERVAL)


# ─── Generator MJPEG (ruleaza doar cat timp un browser e conectat) ────────────
def mjpeg_generator():
    period = 1.0 / PREVIEW_FPS
    encode_params = [int(cv2.IMWRITE_JPEG_QUALITY), JPEG_QUALITY]
    while not _stop.is_set():
        t0 = time.time()
        with _frame_lock:
            frame = None if _latest_frame is None else _latest_frame.copy()
        if frame is None:
            time.sleep(0.05)
            continue

        frame_bgr = cv2.cvtColor(frame, cv2.COLOR_RGB2BGR)
        frame_bgr = cv2.resize(frame_bgr, PREVIEW_RESOLUTION)

        # banner usor cu ultima placuta detectata (un singur text, ieftin)
        with _plate_lock:
            text, valid = _last_plate
        if text:
            color = (0, 200, 0) if valid else (0, 0, 255)
            cv2.putText(frame_bgr, text, (10, 28),
                        cv2.FONT_HERSHEY_SIMPLEX, 0.8, color, 2, cv2.LINE_AA)

        ok, jpg = cv2.imencode(".jpg", frame_bgr, encode_params)
        if ok:
            yield (b"--frame\r\n"
                   b"Content-Type: image/jpeg\r\n\r\n" + jpg.tobytes() + b"\r\n")
        dt = time.time() - t0
        if dt < period:
            time.sleep(period - dt)


# ─── Flask ────────────────────────────────────────────────────────────────────
app = Flask(__name__)


@app.route("/")
def index():
    return ('<html><body style="margin:0;background:#111;text-align:center">'
            '<h2 style="color:#eee;font-family:sans-serif">ANPR + camera live</h2>'
            '<img src="/video_feed" style="max-width:100%">'
            '</body></html>')


@app.route("/video_feed")
def video_feed():
    return Response(mjpeg_generator(),
                    mimetype="multipart/x-mixed-replace; boundary=frame")


# ─── Pornire ──────────────────────────────────────────────────────────────────
def init_camera():
    cam = Picamera2()
    cfg = cam.create_video_configuration(
        main={"size": CAPTURE_RESOLUTION, "format": "RGB888"}
    )
    cam.configure(cfg)
    cam.start()
    time.sleep(2)
    print("Camera pornita.")
    return cam


def main():
    cam    = init_camera()
    engine = init_ocr()

    threading.Thread(target=capture_loop, args=(cam,), daemon=True).start()
    threading.Thread(target=anpr_loop,    args=(engine,), daemon=True).start()

    pid = os.getpid()
    print(f"\n=== ANPR + camera live pe http://<IP_RPI>:{PORT}  | Ctrl+C pentru oprire ===")
    print(f"PID: {pid}   monitorizare:  top -p {pid}   (sau: ps -o pid,%cpu,%mem,rss -p {pid})")
    print(f"OCR limitat la {OCR_THREADS} thread-uri\n")
    try:
        app.run(host=HOST, port=PORT, threaded=True)
    except KeyboardInterrupt:
        pass
    finally:
        _stop.set()
        cam.stop()
        print("\nOprire ANPR live.")


if __name__ == "__main__":
    main()
