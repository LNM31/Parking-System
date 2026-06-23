"""
Acces la baza de date (MariaDB, Docker) + contorul de locuri.

STARE: stub in-memory. Toata logica reala de DB e marcata cu TODO.
Interfata e gandita ca sa NU se schimbe cand inlocuim stub-ul cu interogari reale:
state_machine si ocr_worker depind doar de functiile publice de mai jos.
"""

import threading

# Numarul total de locuri (din diagrama: 6).  TODO: citeste din config/DB.
TOTAL_SPOTS = 6

_lock = threading.Lock()
_occupied = 0                 # contor ocupare (intrari - iesiri)
_paid: set[str] = set()       # placute care au plata inregistrata pt. sesiunea curenta

# Allowlist pentru intrare. Gol => accepta orice placuta valida (usor de testat).
# TODO: inlocuieste cu SELECT din tabela de abonati/permisi.
ALLOWLIST: set[str] = set()


# ─── Locuri ───────────────────────────────────────────────────────────────────
def free_spots() -> int:
    with _lock:
        return TOTAL_SPOTS - _occupied


# ─── Intrare ──────────────────────────────────────────────────────────────────
def is_authorized_entry(plate: str | None) -> bool:
    """Are voie placuta sa intre?  TODO: interogare MariaDB."""
    if plate is None:
        return False
    return (not ALLOWLIST) or (plate in ALLOWLIST)


def register_entry(plate: str | None) -> None:
    """O masina a intrat: ocupa un loc.  TODO: INSERT sesiune in DB."""
    global _occupied
    with _lock:
        _occupied = min(TOTAL_SPOTS, _occupied + 1)


# ─── Iesire ───────────────────────────────────────────────────────────────────
def has_paid(plate: str | None) -> bool:
    """A platit placuta?  TODO: SELECT plata sesiune din MariaDB."""
    if plate is None:
        return False
    with _lock:
        return plate in _paid


def mark_paid(plate: str) -> None:
    """Backend-ul a confirmat plata (push).  TODO: e oglinda starii din DB."""
    with _lock:
        _paid.add(plate)


def register_exit(plate: str | None) -> None:
    """O masina a iesit: elibereaza un loc.  TODO: UPDATE sesiune in DB."""
    global _occupied
    with _lock:
        _occupied = max(0, _occupied - 1)
        if plate is not None:
            _paid.discard(plate)
