import re
import unicodedata

# Sin morados (#8B5CF6 violeta, #6366F1 índigo): morado se reserva SIEMPRE para 'mixto'.
PALETA = [
    '#3B82F6', '#EC4899', '#10B981', '#F59E0B', '#06B6D4',
    '#EF4444', '#14B8A6', '#F97316', '#0EA5E9', '#84CC16',
]


def color_por_orden(orden: int) -> str:
    """orden es 1-based; devuelve color ciclando la paleta."""
    return PALETA[(max(1, orden) - 1) % len(PALETA)]


def slugify(texto: str) -> str:
    base = unicodedata.normalize('NFKD', texto).encode('ascii', 'ignore').decode()
    base = re.sub(r'[^a-zA-Z0-9]+', '_', base).strip('_').lower()
    return base or 'programa'
