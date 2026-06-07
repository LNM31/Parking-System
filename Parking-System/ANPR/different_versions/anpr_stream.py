#!/usr/bin/env python3
"""
ANPR cu preview live in browser (MJPEG peste reteaua locala).

Refoloseste logica din anpr_rpi.py / validate_number.py si adauga peste ea:
  - un thread care citeste continuu frame-uri de la camera (preview fluid)
  - un thread separat care ruleaza RapidOCR rar (decuplat de preview)
  - un server Flask care serveste imaginea cu detectiile desenate

Deschizi de pe laptop:  http://IP_RASPBERRY:8080
"""

import os
import time
import threading

import cv2
import numpy as np
from flask import Flask, Response
from picamera2 import Picamera2

# Refolosim logica existenta (NU o duplicam)
from anpr_rpi import preprocess, init_ocr
from validate_number import parse_and_validate_plate

# ─── Configurare (regleaza dupa cat de incarcat e Pi-ul) ──────────────────────
CAPTURE_RESOLUTION = (1280, 720)   # rezolutia camerei (frame-ul pe care ruleaza OCR)
PREVIEW_RESOLUTION = (640, 480)    # rezolutia trimisa in browser (mai mica = mai usor)
PREVIEW_FPS        = 15            # FPS preview; OCR ramane decuplat, vezi mai jos
JPEG_QUALITY       = 75            # 70-80 e suficient, scade banda fata de 95
OCR_INTERVAL       = 2.0           # secunde intre inferentele OCR (greul pe CPU)
MIN_CONFIDENCE     = 0.25          # prag minim incredere RapidOCR
HOST               = "0.0.0.0"     # asculta pe toata reteaua locala
PORT               = 8080

# ─── Stare partajata intre thread-uri ─────────────────────────────────────────
_latest_frame = None               # ultimul frame RGB de la camera
_frame_lock   = threading.Lock()
_detections   = []                 # ultimele detectii: list de dict(box, label, valid)
_det_lock     = threading.Lock()
_stop         = threading.Event()


# ─── Thread 1: capturare continua (preview fluid) ─────────────────────────────
def capture_loop(cam):
    global _latest_frame
    period = 1.0 / PREVIEW_FPS
    while not _stop.is_set():
        t0 = time.time()
        frame = cam.capture_array()
        with _frame_lock:
            _latest_frame = frame
        # mentine FPS-ul tinta fara busy-wait
        dt = time.time() - t0
        if dt < period:
            time.sleep(period - dt)


# ─── Thread 2: OCR rar, decuplat de preview ───────────────────────────────────
def ocr_loop(engine):
    global _detections
    while not _stop.is_set():
        with _frame_lock:
            frame = None if _latest_frame is None else _latest_frame.copy()

        if frame is None:
            time.sleep(0.1)
            continue

        # OCR pe frame-ul intreg => coordonatele box-urilor sunt in spatiul frame-ului
        gray = preprocess(frame)
        ocr_result, _ = engine(gray)
        results = ocr_result if ocr_result is not None else []

        dets = []
        for (box, text, confidence) in results:
            if confidence < MIN_CONFIDENCE:
                continue
            clean = "".join(ch for ch in text.upper() if ch.isalnum())
            if not (5 <= len(clean) <= 9):
                continue
            is_valid, plate, plate_type = parse_and_validate_plate(clean)
            label = f"{plate} ({plate_type})" if is_valid else f"? {clean}"
            dets.append({
                "box":   np.array(box, dtype=np.int32),
                "label": label,
                "valid": is_valid,
            })
            ts = time.strftime("%H:%M:%S")
            tag = "VALID  " if is_valid else "INVALID"
            print(f"[{ts}] {tag} {label}  |  conf OCR: {round(confidence, 2)}")

        with _det_lock:
            _detections = dets

        _stop.wait(OCR_INTERVAL)


# ─── Generator MJPEG pentru Flask ─────────────────────────────────────────────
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

        # RGB (Picamera2) -> BGR (OpenCV), micsorat pentru preview
        frame_bgr = cv2.cvtColor(frame, cv2.COLOR_RGB2BGR)
        frame_bgr = cv2.resize(frame_bgr, PREVIEW_RESOLUTION)

        # detectiile au fost calculate pe frame-ul mare; scalam pe preview
        sx = PREVIEW_RESOLUTION[0] / CAPTURE_RESOLUTION[0]
        sy = PREVIEW_RESOLUTION[1] / CAPTURE_RESOLUTION[1]
        with _det_lock:
            dets = list(_detections)
        for d in dets:
            box = (d["box"] * np.array([sx, sy])).astype(np.int32)
            color = (0, 200, 0) if d["valid"] else (0, 0, 255)
            cv2.polylines(frame_bgr, [box], isClosed=True, color=color, thickness=2)
            x, y = box[0]
            cv2.putText(frame_bgr, d["label"], (int(x), max(0, int(y) - 8)),
                        cv2.FONT_HERSHEY_SIMPLEX, 0.6, color, 2, cv2.LINE_AA)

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
            '<h2 style="color:#eee;font-family:sans-serif">ANPR live</h2>'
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
    threading.Thread(target=ocr_loop,     args=(engine,), daemon=True).start()

    pid = os.getpid()
    print(f"\n=== ANPR live pe http://<IP_RPI>:{PORT}  | Ctrl+C pentru oprire ===")
    print(f"PID: {pid}   monitorizare:  top -p {pid}   (sau: ps -o pid,%cpu,%mem,rss -p {pid})\n")
    try:
        app.run(host=HOST, port=PORT, threaded=True)
    except KeyboardInterrupt:
        pass
    finally:
        _stop.set()
        cam.stop()
        print("\nOprire ANPR stream.")


if __name__ == "__main__":
    main()
