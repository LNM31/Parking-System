"""
Client HTTP catre backend-ul `mobbe` (FastAPI + MariaDB, ruleaza pe acelasi Pi).

Programul de control NU vorbeste direct cu MariaDB, ci prin rutele backend-ului
(routers/gate.py + /parking/status). Asa logica de DB ramane intr-un singur loc.

Robustete: daca backend-ul nu raspunde, functiile intorc valori sigure
(intrare -> neautorizat; iesire -> permisa, ca sa nu blocam o masina inauntru).

Foloseste doar stdlib (urllib) ca sa nu adaugam dependinte.
"""

import json
import logging
import urllib.error
import urllib.request

log = logging.getLogger("control.db")

# Backend pe acelasi Pi (vezi mobbe/docker-compose.yml: web pe :8080).
BASE_URL = "http://127.0.0.1:8080"
TOTAL_SPOTS = 6           # fallback daca /parking/status nu raspunde
TIMEOUT = 2.0


def set_base_url(url: str) -> None:
    global BASE_URL
    BASE_URL = url.rstrip("/")


def _get(path: str):
    with urllib.request.urlopen(BASE_URL + path, timeout=TIMEOUT) as r:
        return json.loads(r.read().decode())


def _post(path: str, payload: dict):
    data = json.dumps(payload).encode()
    req = urllib.request.Request(
        BASE_URL + path, data=data,
        headers={"Content-Type": "application/json"}, method="POST",
    )
    with urllib.request.urlopen(req, timeout=TIMEOUT) as r:
        return json.loads(r.read().decode())


# ─── Locuri ───────────────────────────────────────────────────────────────────
def free_spots():
    """Locuri libere fizic (total - ocupate). None daca backend-ul nu raspunde."""
    try:
        s = _get("/parking/status")
        return max(0, s["total_spots"] - s["occupied_spots"])
    except Exception as e:  # noqa: BLE001
        log.warning("free_spots: backend indisponibil (%s)", e)
        return None


# ─── Intrare ──────────────────────────────────────────────────────────────────
def check_entry(plate):
    """Read-only: {authorized, reason, free_spots}. La eroare -> neautorizat."""
    try:
        return _post("/gate/check-entry", {"plate_nr": plate or ""})
    except Exception as e:  # noqa: BLE001
        log.warning("check_entry: backend indisponibil (%s)", e)
        return {"authorized": False, "reason": "backend_error", "free_spots": None}


def confirm_entry(plate):
    """Ocupa locul (dupa trecerea masinii): {ok, reason, free_spots}."""
    try:
        return _post("/gate/confirm-entry", {"plate_nr": plate or ""})
    except Exception as e:  # noqa: BLE001
        log.warning("confirm_entry: backend indisponibil (%s)", e)
        return {"ok": False, "reason": "backend_error", "free_spots": None}


# ─── Iesire ───────────────────────────────────────────────────────────────────
def check_exit(plate):
    """Read-only: placuta corespunde unei masini dinauntru? {matched, plate, reason}.
    La eroare -> matched False (poarta ramane galben, reincearca)."""
    try:
        return _post("/gate/check-exit", {"plate_nr": plate or ""})
    except Exception as e:  # noqa: BLE001
        log.warning("check_exit: backend indisponibil (%s)", e)
        return {"matched": False, "reason": "backend_error", "plate": None}


def exit_session(plate):
    """Inchide sesiunea + taie tokens. Iesirea e mereu permisa local."""
    try:
        return _post("/gate/exit", {"plate_nr": plate or ""})
    except Exception as e:  # noqa: BLE001
        log.warning("exit_session: backend indisponibil (%s)", e)
        return {"allowed": True, "reason": "backend_error", "tokens_charged": 0, "free_spots": None}
