"""Tabla puente asignatura_programa: fuente de verdad de a qué programas pertenece
una materia. asignaturas.programa se mantiene como marcador ('mixto' si 2+)."""

from ..tablas import asignatura_programa_tabla, programa_tabla
from .grupos import ensure_grupo


def _programa_valido(db, codigo: str) -> bool:
    return db.query(programa_tabla.Programa).filter(
        programa_tabla.Programa.codigo == codigo
    ).first() is not None


def programas_de(db, asignatura_id: int, fallback: str = None) -> list[str]:
    """Lista de programas del puente; si vacía, [fallback] (si fallback y != 'mixto')."""
    filas = db.query(asignatura_programa_tabla.AsignaturaPrograma).filter(
        asignatura_programa_tabla.AsignaturaPrograma.asignatura_id == asignatura_id
    ).all()
    codigos = [f.programa_codigo for f in filas]
    if codigos:
        return codigos
    if fallback and fallback != 'mixto':
        return [fallback]
    return []


def sync_programas(db, asignatura, codigos: list[str]):
    """Reemplaza las filas puente de la asignatura por `codigos` (validados, sin dups),
    setea asignatura.programa = codigos[0] si 1, 'mixto' si 2+, y ensure_grupo por código.
    No hace commit; hace flush."""
    limpios = []
    for c in codigos:
        c = (c or '').strip()
        if c and c != 'mixto' and c not in limpios and _programa_valido(db, c):
            limpios.append(c)
    if not limpios:
        raise ValueError("Debe seleccionar al menos un programa válido")

    db.query(asignatura_programa_tabla.AsignaturaPrograma).filter(
        asignatura_programa_tabla.AsignaturaPrograma.asignatura_id == asignatura.id
    ).delete(synchronize_session=False)
    db.flush()

    for c in limpios:
        db.add(asignatura_programa_tabla.AsignaturaPrograma(
            asignatura_id=asignatura.id, programa_codigo=c))
        ensure_grupo(db, c, asignatura.nivel, asignatura.grupo)

    asignatura.programa = limpios[0] if len(limpios) == 1 else 'mixto'
    db.flush()


def backfill_programas(db):
    """Una sola vez: por cada asignatura sin filas puente, crearlas.
    normal -> [programa]. mixto -> inferir de compartida_con_id (cadena de vinculados)."""
    from ..tablas import asignatura_tabla
    existentes = {
        r.asignatura_id for r in
        db.query(asignatura_programa_tabla.AsignaturaPrograma.asignatura_id).distinct().all()
    }
    asigs = db.query(asignatura_tabla.Asignatura).all()
    por_id = {a.id: a for a in asigs}

    for a in asigs:
        if a.id in existentes:
            continue
        if a.programa != 'mixto':
            db.add(asignatura_programa_tabla.AsignaturaPrograma(
                asignatura_id=a.id, programa_codigo=a.programa))
            continue
        codigos, visto, cur = [], set(), a
        while cur and cur.id not in visto:
            visto.add(cur.id)
            if cur.programa and cur.programa != 'mixto' and cur.programa not in codigos:
                codigos.append(cur.programa)
            nxt_id = cur.compartida_con_id
            cur = por_id.get(nxt_id) if nxt_id else None
        for c in codigos:
            db.add(asignatura_programa_tabla.AsignaturaPrograma(
                asignatura_id=a.id, programa_codigo=c))
    db.flush()
