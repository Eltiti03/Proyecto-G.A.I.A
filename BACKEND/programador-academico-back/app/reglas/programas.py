"""Auto-creación de programas. Se usa al subir pensum o crear asignaturas con un
programa que aún no existe en la tabla Programa. El campo string `programa` (codigo)
sigue siendo la clave."""

from sqlalchemy import func

from ..tablas import programa_tabla
from .paleta_programas import color_por_orden


def cap_inicial(s: str) -> str:
    """Fuerza mayúscula inicial sin tocar el resto. 'sistemas' -> 'Sistemas'."""
    s = (s or '').strip()
    return s[:1].upper() + s[1:] if s else s


def ensure_programa(db, codigo: str, nombre: str = None):
    """Crea el Programa si no existe (codigo = clave). nombre con mayúscula inicial,
    color de la paleta por orden. NO hace commit; hace flush para que llamadas
    siguientes vean el nuevo orden y no repitan color."""
    codigo = (codigo or '').strip()
    if not codigo or codigo == 'mixto':
        return
    existe = db.query(programa_tabla.Programa).filter(
        programa_tabla.Programa.codigo == codigo
    ).first()
    if existe:
        return
    max_orden = db.query(func.max(programa_tabla.Programa.orden)).scalar() or 0
    orden = max_orden + 1
    db.add(programa_tabla.Programa(
        codigo=codigo,
        nombre=cap_inicial(nombre or codigo),
        color=color_por_orden(orden),
        orden=orden,
        esta_activo=True,
    ))
    db.flush()
