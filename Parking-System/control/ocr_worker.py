"""
Worker OCR — un singur thread, o singura camera (resursa serializata).

Asculta o coada de cereri (tag-ul portii: "intrare"/"iesire"). Pentru fiecare:
captura cadru -> preprocesare -> RapidOCR -> validare placuta RO -> decizie DB.
Trimite rezultatul inapoi in coada FSM-ului prin `emit`.

Refoloseste pipeline-ul din ANPR/anpr_rpi.py. Import-urile grele (Picamera2,
RapidOCR) se fac in `run()`, ca importul acestui modul sa nu ceara hardware-ul.
"""

import logging
import os
import queue
import sys
import time

from . import db

log = logging.getLogger("control.ocr")

# ANPR/ pe sys.path ca sa refolosim pipeline-ul de referinta.
_ANPR_DIR = os.path.join(os.path.dirname(__file__), "..", "ANPR")
sys.path.insert(0, _ANPR_DIR)


class OcrWorker:
    def __init__(self, ocr_queue: "queue.Queue[str]", emit, retries: int = 3):
        self._queue = ocr_queue
        self._emit = emit            # callable(("ocr_result", gate, plate, decision))
        self._retries = retries
        self._cam = None
        self._engine = None
        self._stop = False
        self._thread = None

    def start(self):
        import threading
        self._thread = threading.Thread(target=self.run, daemon=True, name="ocr")
        self._thread.start()

    def run(self):
        # Import greu aici (Picamera2 + RapidOCR).
        from anpr_rpi import (init_camera, init_ocr, preprocess,
                              find_plate_roi, extract_candidates)
        from validate_number import parse_and_validate_plate

        self._preprocess = preprocess
        self._find_roi = find_plate_roi
        self._extract = extract_candidates
        self._validate = parse_and_validate_plate

        self._cam = init_camera()
        self._engine = init_ocr()

        while not self._stop:
            try:
                gate = self._queue.get(timeout=0.5)
            except queue.Empty:
                continue
            plate = self._recognize()
            log.info("OCR [%s] -> placa=%r", gate, plate)
            if gate == "intrare":
                # Autorizarea (placuta cunoscuta? loc liber?) o ia backend-ul.
                info = db.check_entry(plate)
                log.info("check_entry(%r) -> %s", plate, info)
                self._emit(("ocr_result", "intrare", plate, info))
            else:
                # Iesirea e mereu permisa (taxarea se face dupa trecere). FSM doar deschide.
                self._emit(("ocr_result", "iesire", plate, None))

    def _recognize(self):
        """Incearca de cateva ori; intoarce prima placuta valida sau None."""
        for _ in range(self._retries):
            frame = self._cam.capture_array()
            gray = self._preprocess(frame)
            roi = self._find_roi(gray)
            target = roi if roi is not None else gray

            ocr_result, _ = self._engine(target)
            for raw, _conf in self._extract(ocr_result or []):
                ok, plate, _type = self._validate(raw)
                if ok:
                    return plate
            time.sleep(0.3)
        return None

    def stop(self):
        self._stop = True
