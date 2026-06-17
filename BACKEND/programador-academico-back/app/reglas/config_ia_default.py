"""Defaults de código para la configuración editable de la IA.
El coordinador puede editar estos valores desde Opciones; si nunca los toca, se usan estos."""

# Reglas estructurales duras disponibles (red de seguridad). Cada una se puede activar/desactivar
# desde Opciones. Las claves coinciden con la validación en ia_ruta.py.
CLAVES_DISPONIBLES = [
    "bloques_consecutivos",
    "particiones",
    "max_dos_dias",
    "sabado_solo_noche",
    "extension_nocturna",
]

# Por defecto todas activas.
CLAVES_DEFAULT = list(CLAVES_DISPONIBLES)

# Prompt base editable: guía que la IA lee SIEMPRE antes de armar el horario.
# Es texto plano; el coordinador lo edita a gusto desde Opciones.
PROMPT_BASE_DEFAULT = """REGLAS DE ARMADO:
- Las horas de una misma materia en un mismo día deben ser consecutivas, sin huecos.
- Particiones por horas/semana: 5h = un bloque de 3 y otro de 2 en días distintos; 4h = dos bloques de 2; 2h y 3h en un solo bloque sin dividir.
- Una materia ocupa máximo 2 días distintos de la semana.
- Solo los grupos de la noche pueden tener clases los sábados.
- Los grupos de la noche también pueden usar la franja de 6:00 a 8:00 entre semana, y los sábados de 6:00 a 11:00.

PREFERENCIAS:
- Si una materia va en dos días, usar preferiblemente la misma franja horaria en ambos días.
- Agrupar las clases del día minimizando huecos entre clases del grupo.
- En jornada diurna, dejar preferiblemente libre la franja de 12:00 a 14:00.
- Evitar cargar a un grupo con más de 6 horas de clase en un mismo día.
- Cuando sea posible, dejar al grupo un día de la semana libre o con poca carga."""
