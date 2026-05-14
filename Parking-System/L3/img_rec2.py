import cv2
import imutils
import numpy as np
import pytesseract
import requests
import base64

pytesseract.pytesseract.tesseract_cmd = r"/usr/bin/tesseract"

image_path = r"/home/ladsrpi/Magna-Echipa-1/Parking-System/L3/masina.png"

ROBOFLOW_API_KEY = "0kiFqgvOMy5wDGzdn6eQ"
ROBOFLOW_MODEL   = "license-plate-recognition-rxg4e"
ROBOFLOW_VERSION = "1"

# ─── citire imagine ───────────────────────────────────────────────
img = cv2.imread(image_path)
if img is None:
    raise FileNotFoundError("Imaginea nu a fost gasita!")

img = imutils.resize(img, width=640)

# ─── trimite la Roboflow ──────────────────────────────────────────
_, img_encoded = cv2.imencode(".jpg", img)
img_base64 = base64.b64encode(img_encoded).decode("utf-8")

url = f"https://detect.roboflow.com/{ROBOFLOW_MODEL}/{ROBOFLOW_VERSION}?api_key={ROBOFLOW_API_KEY}"

response = requests.post(
    url,
    data=img_base64,
    headers={"Content-Type": "application/x-www-form-urlencoded"}
)

result = response.json()
print("Roboflow response:", result)

# ─── proceseaza rezultatul ────────────────────────────────────────
predictions = result.get("predictions", [])

if not predictions:
    print("Roboflow nu a detectat nicio placa!")
    exit()

# ia detectia cu cel mai mare confidence
best = max(predictions, key=lambda p: p["confidence"])
print(f"Detectie: confidence={best['confidence']:.2f}")

# coordonate bounding box
x_center = int(best["x"])
y_center = int(best["y"])
w        = int(best["width"])
h        = int(best["height"])

x1 = max(x_center - w // 2, 0)
y1 = max(y_center - h // 2, 0)
x2 = min(x_center + w // 2, img.shape[1])
y2 = min(y_center + h // 2, img.shape[0])

# ─── crop placa ───────────────────────────────────────────────────
plate_crop = img[y1:y2, x1:x2]
gray = cv2.cvtColor(plate_crop, cv2.COLOR_BGR2GRAY)

# ─── preprocesare OCR ─────────────────────────────────────────────
kernel = np.array([[0, -1, 0], [-1, 5, -1], [0, -1, 0]])
gray = cv2.filter2D(gray, -1, kernel)

_, gray = cv2.threshold(gray, 0, 255, cv2.THRESH_BINARY + cv2.THRESH_OTSU)

gray = cv2.resize(gray, None, fx=2, fy=2, interpolation=cv2.INTER_CUBIC)

# ─── OCR ─────────────────────────────────────────────────────────
text = pytesseract.image_to_string(
    gray,
    config='--psm 7 -c tessedit_char_whitelist=ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789'
)
text = text.strip()
print("Numar de inmatriculare detectat:", text)

# ─── salveaza debug ───────────────────────────────────────────────
cv2.imwrite("/home/ladsrpi/Magna-Echipa-1/Parking-System/L3/debug_crop.png", gray)
print("Crop salvat in debug_crop.png")