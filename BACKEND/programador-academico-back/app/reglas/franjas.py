"""Vocabulario determinista de franjas horarias. Traduce palabras a (hora_inicio, hora_fin)."""
import re
import unicodedata

CIERRE_JORNADA = "22:00"
APERTURA_JORNADA = "06:00"

_PALABRAS = {
    "manana":   ("06:00", "12:00"),
    "tarde":    ("12:00", "18:00"),
    "noche":    ("18:00", "22:00"),
    "mediodia": ("12:00", "14:00"),
}


def _norm(s: str) -> str:
    sin_tildes = ''.join(c for c in unicodedata.normalize('NFD', s) if unicodedata.category(c) != 'Mn')
    return sin_tildes.strip().lower()


def _hora_a_hhmm(num: int, sufijo: str) -> str | None:
    """num 1..12 con 'pm'/'am', o num 0..22 sin sufijo, → 'HH:00'. None si fuera de rango."""
    if sufijo == "pm" and num < 12:
        num += 12
    elif sufijo == "am" and num == 12:
        num = 0
    if 0 <= num <= 22:
        return f"{num:02d}:00"
    return None


def expandir_franja(texto: str) -> tuple[str, str] | None:
    """'tarde' → ('12:00','18:00'); 'antes de las 10' → ('06:00','10:00'). None si no reconoce."""
    t = _norm(texto)
    if not t:
        return None

    if t in _PALABRAS:
        return _PALABRAS[t]

    m = re.search(r'antes de (?:las?\s+)?(\d{1,2})\s*(am|pm)?', t)
    if m:
        h = _hora_a_hhmm(int(m.group(1)), m.group(2) or "")
        return (APERTURA_JORNADA, h) if h else None

    m = re.search(r'(?:despues|luego) de (?:las?\s+)?(\d{1,2})\s*(am|pm)?', t)
    if m:
        h = _hora_a_hhmm(int(m.group(1)), m.group(2) or "")
        return (h, CIERRE_JORNADA) if h else None

    return None
