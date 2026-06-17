"""Validadores duros por-slot para los tipos de restricción que NO son estructurales.
Las estructurales (bloques_consecutivos, particiones, max_dos_dias, sabado_solo_noche,
extension_nocturna) se validan aparte en ia_ruta.py vía claves_activas."""

CLAVES_ESTRUCTURALES = {
    "bloques_consecutivos", "particiones", "max_dos_dias",
    "sabado_solo_noche", "extension_nocturna",
}

# Tipos que el sistema sabe validar de verdad (duros). Crece a medida que se agregan validadores.
TIPOS_DUROS = CLAVES_ESTRUCTURALES | {
    "franja_semestre", "franja_docente", "dia_bloqueado_docente",
}


def es_tipo_duro(tipo) -> bool:
    return tipo in TIPOS_DUROS


def _hora_int(hora: str) -> int:
    return int(str(hora).split(":")[0])


def _dentro_de_franja(hora: str, franja) -> bool:
    if not franja or len(franja) != 2:
        return True
    h = _hora_int(hora)
    return _hora_int(franja[0]) <= h < _hora_int(franja[1])


def viola_por_slot(forma: dict, ctx: dict) -> str | None:
    """Devuelve un texto de violación o None. ctx = {nivel, programa, docente_id, dia, hora}.
    Solo valida los tipos NO estructurales; el resto devuelve None aquí."""
    tipo = forma.get("tipo")

    if tipo == "franja_semestre":
        if ctx.get("nivel") == forma.get("nivel") and forma.get("programa") in (None, ctx.get("programa")):
            if not _dentro_de_franja(ctx.get("hora", ""), forma.get("franja")):
                fr = forma.get("franja") or []
                return f"semestre {forma.get('nivel')}: {ctx.get('hora')} fuera de la franja {fr[0]}-{fr[1]}"
        return None

    if tipo == "franja_docente":
        if ctx.get("docente_id") is not None and ctx.get("docente_id") == forma.get("docente_id"):
            if not _dentro_de_franja(ctx.get("hora", ""), forma.get("franja")):
                fr = forma.get("franja") or []
                return f"docente {forma.get('docente_id')}: {ctx.get('hora')} fuera de la franja {fr[0]}-{fr[1]}"
        return None

    if tipo == "dia_bloqueado_docente":
        if ctx.get("docente_id") == forma.get("docente_id") and ctx.get("dia") in (forma.get("dias") or []):
            return f"docente {forma.get('docente_id')}: no puede el {ctx.get('dia')}"
        return None

    return None
