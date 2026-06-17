"""Compila restricciones en lenguaje natural a una forma estructurada + read-back.
Patrones deterministas primero; lo no reconocido queda blando (forma=None)."""
import re
import unicodedata
from typing import Callable

from .franjas import expandir_franja

DIAS = {
    "lunes": "Lunes", "martes": "Martes", "miercoles": "Miercoles",
    "jueves": "Jueves", "viernes": "Viernes", "sabado": "Sabado",
}

# Palabras comunes que NO son nombres de docente. Evitan falsos positivos cuando una
# frase arranca con mayúscula ("No clases...", "Las materias...") o usa vocabulario del dominio.
STOPWORDS = {
    "no", "si", "los", "las", "una", "uno", "del", "para", "por", "con", "sin",
    "solo", "nunca", "cada", "todo", "toda", "todos", "todas", "este", "esta",
    "clase", "clases", "materia", "materias", "semestre", "grupo", "grupos",
    "dia", "dias", "hora", "horas", "franja", "jornada", "docente", "docentes",
    "profesor", "profesora", "profesores", "manana", "tarde", "noche", "mediodia",
    "lunes", "martes", "miercoles", "jueves", "viernes", "sabado", "domingo",
    "evitar", "dejar", "poner", "antes", "despues", "luego", "puede", "pueden",
    "dicta", "dictan", "libre", "ocupar", "minimizar", "agrupar",
}

# buscar_docente: nombre_normalizado -> (docente_id, nombre_display) | None
BuscarDocente = Callable[[str], "tuple[int, str] | None"]


def construir_buscador(docentes: "list[tuple[int, str]]") -> BuscarDocente:
    """Matcher puro de docentes. `docentes` = [(id, nombre), ...].
    Coincide por token EXACTO de nombre (len>=4) o por nombre completo. SIN substring
    (un 'no' no debe pegar con 'Espinosa')."""
    indice = [(_norm(nombre), did, nombre) for did, nombre in docentes]

    def buscar(candidato: str):
        c = _norm(candidato)
        if not c:
            return None
        cand_tokens = {t for t in c.split() if len(t) >= 4 and t not in STOPWORDS}
        for nombre_norm, did, display in indice:
            if c == nombre_norm:
                return (did, display)
            if cand_tokens & set(nombre_norm.split()):
                return (did, display)
        return None

    return buscar


def _norm(s: str) -> str:
    sin_tildes = ''.join(c for c in unicodedata.normalize('NFD', s) if unicodedata.category(c) != 'Mn')
    return sin_tildes.strip().lower()


def _forma_vacia(tipo: str) -> dict:
    return {
        "tipo": tipo, "alcance": None, "nivel": None, "programa": None,
        "docente_id": None, "docente_nombre": None, "grupo": None,
        "franja": None, "dias": None, "max_horas": None,
    }


def _detectar_franja(texto_norm: str) -> tuple[str, str] | None:
    """Busca cualquier palabra/expresión de franja dentro del texto."""
    for palabra in ("mediodia", "manana", "tarde", "noche"):
        if re.search(rf'\b{palabra}\b', texto_norm):
            return expandir_franja(palabra)
    m = re.search(r'(antes de (?:las?\s+)?\d{1,2}\s*(?:am|pm)?)', texto_norm)
    if m:
        return expandir_franja(m.group(1))
    m = re.search(r'((?:despues|luego) de (?:las?\s+)?\d{1,2}\s*(?:am|pm)?)', texto_norm)
    if m:
        return expandir_franja(m.group(1))
    return None


def _detectar_dias(texto_norm: str) -> list[str]:
    return [DIAS[k] for k in DIAS if re.search(rf'\b{k}', texto_norm)]


def _detectar_programa(texto_norm: str) -> str | None:
    if "sistemas" in texto_norm:
        return "sistemas"
    if "industrial" in texto_norm:
        return "industrial"
    return None


def compilar(texto: str, buscar_docente: BuscarDocente) -> dict:
    """Devuelve {forma, resumen, conflictos}. forma=None si no se reconoce (queda blanda)."""
    original = texto.strip()
    t = _norm(original)

    # --- Patrón: semestre N <franja> ---
    m = re.search(r'semestre\s+(\d{1,2})', t)
    if m:
        franja = _detectar_franja(t)
        if franja:
            forma = _forma_vacia("franja_semestre")
            forma["alcance"] = "semestre"
            forma["nivel"] = int(m.group(1))
            forma["programa"] = _detectar_programa(t)
            forma["franja"] = [franja[0], franja[1]]
            prog = f" de {forma['programa']}" if forma["programa"] else ""
            resumen = (f"Semestre {forma['nivel']}{prog} solo en la franja "
                       f"{franja[0]}–{franja[1]}.")
            return {"forma": forma, "resumen": resumen, "conflictos": []}

    # --- Patrón con docente (requiere lookup) ---
    doc = _buscar_docente_en_texto(original, buscar_docente)
    if doc:
        doc_id, doc_nombre = doc
        dias = _detectar_dias(t)
        franja = _detectar_franja(t)
        niega = bool(re.search(r'\b(no|sin|nunca)\b', t))

        if dias and (niega or "solo" not in t):
            forma = _forma_vacia("dia_bloqueado_docente")
            forma["alcance"] = "docente"
            forma["docente_id"] = doc_id
            forma["docente_nombre"] = doc_nombre
            forma["dias"] = dias
            resumen = f"El docente {doc_nombre} no dicta los {', '.join(dias).lower()}."
            return {"forma": forma, "resumen": resumen, "conflictos": []}

        if franja:
            forma = _forma_vacia("franja_docente")
            forma["alcance"] = "docente"
            forma["docente_id"] = doc_id
            forma["docente_nombre"] = doc_nombre
            forma["franja"] = [franja[0], franja[1]]
            resumen = (f"El docente {doc_nombre} solo dicta en la franja "
                       f"{franja[0]}–{franja[1]}.")
            return {"forma": forma, "resumen": resumen, "conflictos": []}

    # --- No reconocido: queda blanda ---
    return {"forma": None, "resumen": original, "conflictos": []}


def _buscar_docente_en_texto(texto: str, buscar_docente: BuscarDocente):
    """Extrae candidatos de nombre y los busca, de más específico a menos:
    1) lo que sigue a 'docente/profesor', 2) secuencias de 2+ palabras Capitalizadas
    (nombre completo), 3) palabras sueltas Capitalizadas plausibles (len>=4, no stopword)."""
    t_norm = _norm(texto)
    candidatos = []

    m = re.search(r'(?:docente|profe(?:sor)?a?)\s+([a-záéíóúñ]+(?:\s+[a-záéíóúñ]+){0,2})', t_norm)
    if m:
        candidatos.append(m.group(1).strip())

    # Secuencias de 2+ palabras Capitalizadas seguidas → nombre completo probable.
    for seq in re.findall(r'\b([A-ZÁÉÍÓÚÑ][a-záéíóúñ]+(?:\s+[A-ZÁÉÍÓÚÑ][a-záéíóúñ]+)+)\b', texto):
        candidatos.append(seq)

    # Palabras sueltas Capitalizadas: solo si parecen nombre (len>=4 y no es palabra común).
    for tok in re.findall(r'\b([A-ZÁÉÍÓÚÑ][a-záéíóúñ]{3,})\b', texto):
        if _norm(tok) not in STOPWORDS:
            candidatos.append(tok)

    for c in candidatos:
        c = _norm(c)
        if not c:
            continue
        res = buscar_docente(c)
        if res:
            return res
    return None
