# Magna — Sistem de parcare automat (ANPR)

Sistem de parcare cu barieră automată, recunoaștere plăcuțe (ANPR) și aplicație
mobilă. Două „creiere": un **Raspberry Pi 4 (2GB)** care decide, și un **Arduino
Nano** care citește senzorii și acționează hardware-ul. Comentariile din cod sunt
în română — păstrează stilul.

## Hardware

- **Raspberry Pi 4 2GB**: cameră CSI (Picamera2), rulează OCR + logica de control +
  baza de date (Docker). 4 core-uri.
- **Arduino Nano (ATmega328)**: 4 senzori ultrasonici, 2 servo (bariere), LCD I2C
  20×4, semafor (3 LED-uri).
- **Legătura RPi ↔ Arduino**: USB-serial (cablu mini-USB → USB-A), **NU** UART pe
  GPIO. Port pe Pi: `/dev/ttyUSB0` (Nano = cip CH340), baud **9600**.
- Cameră unică, servește și intrarea și ieșirea.

## Structura repo

- `Nano_Parking/` — proiect **PlatformIO** (firmware Arduino). `pio run` / `pio run -t upload` (rulează pe Pi; nu pe stația de dev).
  - `src/main.cpp` — bucla de control (senzori → serial, comenzi → hardware).
  - `src/UartProtocol.*` — parser cadrat `TIP:ARG\n`.
  - `src/ultrasonics.*`, `src/servos.*`, `src/lcd.*`, `src/semaphore.*` — drivere.
- `Parking-System/` — cod RPi (Python, `uv` / `.venv`, Python 3.13).
  - `ANPR/anpr_rpi.py` — pipeline OCR de referință (Picamera2 + RapidOCR + validare).
  - `ANPR/validate_number.py` — validare plăcuțe RO.
  - `ANPR/camera_stream.py` — preview MJPEG (debug).
  - `control/` — procesul de control (Faza 2): `serial_link.py`, `state_machine.py`,
    `ocr_worker.py`, `db.py` (stub), `payment.py` (stub HTTP), `main.py`.
    Rulare: `uv run -m control.main` din `Parking-System/`.
  - `test_serial.py` — test de comunicare RPi↔Arduino (auto/interactive/listen).
- `L5_UART/` — test C vechi de serial (referință istorică; nu mai e folosit).
- Aplicația mobilă + backend: în alt loc; backend-ul vorbește cu MariaDB.

## Arhitectură: RPi decide, Arduino execută

Arduino e „prost și sincer": raportează adevărul senzorilor și execută comenzi. Toată
decizia (OCR, validare DB, are loc?, a plătit?) stă pe RPi. Motiv: înțelesul unui
eveniment de senzor depinde de stare, iar starea + DB-ul sunt pe RPi.

### Model de concurență pe RPi (cheia: GIL)

- **CPU-bound → proces/core**: doar **OCR-ul** (RapidOCR/onnxruntime + OpenCV).
  Limitat la 2 core-uri (`intra_op_num_threads=2`). Restul de 2 core-uri rămân
  pentru UART + DB. RapidOCR și OpenCV **eliberează GIL** în calcul → un singur
  proces cu thread-uri e suficient (Opțiunea A). Proces separat pt. OCR (Opțiunea B)
  doar dacă se măsoară jitter pe răspunsul barierei.
- **I/O-bound → thread**: ascultarea serialului și sync-ul cu DB. Eliberează GIL cât
  așteaptă, deci nu cer core dedicat.
- **Un singur thread deține portul serial** (citire). Scrierile se serializează cu
  `Lock`. NU două thread-uri pe același port.
- **Un singur worker OCR** (o cameră = resursă serializată), alimentat de o coadă cu
  tag-ul porții (`intrare`/`iesire`).
- MariaDB = proces propriu (Docker). Server REST pt. app mobilă = proces separat.

## Protocol serial (sursa de adevăr)

Linie ASCII terminată cu `\n`, format `TIP:ARG`. Pe `Serial` merge **DOAR**
protocolul — fără print-uri de debug (ar corupe fluxul).

**Arduino → RPi:**

| Mesaj | Înțeles |
|---|---|
| `SE1:1`/`SE1:0` | senzor intrare-față (înainte de barieră): mașină prezentă/plecată |
| `SE2:1`/`SE2:0` | senzor intrare-spate (după barieră) |
| `SX1:1`/`SX1:0` | senzor ieșire-față |
| `SX2:1`/`SX2:0` | senzor ieșire-spate |
| `ACK:EU`/`ACK:ED`/`ACK:XU`/`ACK:XD` | confirmare că servo a terminat mișcarea |
| `HB` | heartbeat (~2s) — watchdog pe RPi |
| `RDY` | Arduino a pornit/resetat → RPi resetează toate porțile la IDLE |

**RPi → Arduino:**

| Mesaj | Acțiune |
|---|---|
| `BAR:EU` / `BAR:ED` | ridică / coboară bariera de **intrare** (→ `ACK:EU`/`ACK:ED`) |
| `BAR:XU` / `BAR:XD` | ridică / coboară bariera de **ieșire** (→ `ACK:XU`/`ACK:XD`) |
| `SEM:RED` / `SEM:YELLOW` / `SEM:GREEN` | semafor (doar la **ieșire**) |
| `LCD:layout;spots;plate` | afișaj LCD (doar la **intrare**); câmpuri goale permise |

Layout-uri LCD: `SPOTS` (locuri libere), `VALIDATING`, `GRANTED`, `DENIED`, `FULL`.
Ex: `LCD:SPOTS;4;`, `LCD:VALIDATING;;`, `LCD:GRANTED;4;TM06EHL`, `LCD:DENIED;;B12ABC`.

### Alocarea dispozitivelor partajate (1 LCD, 1 semafor)

Pentru ca intrarea și ieșirea să ruleze în paralel fără conflict pe un singur LCD și
un singur semafor: **LCD = doar intrarea**, **semafor = doar ieșirea**. Bariera e
oricum semnalul fizic de stop/go la fiecare poartă.

## Mașina de stări (pe RPi)

Cei 4 senzori = senzori de poartă (NU per loc). Locurile libere = contor (intrări −
ieșiri), nu senzori per loc.

**Intrare** per poartă: `IDLE → VERIFIC (SE1:1 → OCR+DB) →`
- acceptat → `BAR:EU` + LCD GRANTED → `DESCHIS`
- respins → `RESPINS` (LCD DENIED, **hold**, fără re-interogare) → iese doar pe `SE1:0`
- parcare plină → LCD FULL → IDLE

**Închidere barieră pe frontul căzător**: senzorul de după barieră (SE2/SX2) face
`0→1→0`. Închizi pe **1→0** (mașina a eliberat complet zona), NU pe `0→1` (ar lovi
mașina). Necesită să reții că ai văzut întâi `1`.

**Ieșire**: `SX1:1 → VERIFIC → a plătit?`. Plata e prin **push** de la backend (nu
poll): când se înregistrează plata, backend-ul anunță procesul de control → `BAR:XU`
+ `SEM:GREEN`. Închidere pe `SX2 1→0`.

## Stare curentă

- **Faza 1 (Arduino) — FĂCUTĂ**: protocol cadrat, drivere (servo/lcd/ultrasonic/
  semafor), `main.cpp` cu edge-detection round-robin pe senzori, dispecer comenzi,
  HB, RDY. De compilat/testat pe Pi (`pio run`).
- **Faza 2 (control RPi) — FĂCUTĂ (cu stub-uri)**: `control/` complet — coadă unică
  de evenimente → FSM cu un singur thread (proprietar unic al stării); SerialLink,
  OcrWorker, PaymentListener (HTTP). De testat end-to-end pe Pi.
- **Faza 3 — DE FĂCUT**: înlocuiește stub-urile din `db.py` cu MariaDB/Docker real
  și aliniază `payment.py` la contractul real al backend-ului (mobbe).

### TODO / necunoscute (marcate `# TODO` în cod)
- Schema DB + interogările exacte.
- Contractul push al backend-ului pentru plată.
- Calibrare: unghiuri servo (`servos.cpp`), praguri senzori (`ultrasonics.cpp`),
  pini semafor (`semaphore.h`: A0/A1/A2).

## Convenții
- Comentarii în română.
- Pe `Serial` (Arduino) merge doar protocolul — niciun `Serial.print` de debug.
- Pe Nano, citirea unui senzor durează ~150ms (mediană pe 5 ping-uri) → `loop()`
  citește **un senzor pe iterație** (round-robin) și servește UART-ul în fiecare loop.
- Nano se resetează când Pi-ul deschide portul → trimite `RDY`; RPi așteaptă `RDY`.
