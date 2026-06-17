import sys, os
sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))

from app.reglas.colocador import colocar_greedy
from app.reglas.validar_reglas import viola_por_slot

PARTICIONES = {1: [1], 2: [2], 3: [3], 4: [2, 2], 5: [3, 2]}
DIAS = ["Lunes", "Martes", "Miercoles", "Jueves", "Viernes", "Sabado"]
HORAS = [f"{h:02d}:00:00" for h in range(6, 22)]


def _slot_permitido(dia, hora, jornada, claves):
    h = int(hora.split(':')[0])
    if jornada == 'nocturna':
        return h >= 18 and dia != 'Sabado'
    if dia == 'Sabado':
        return 'sabado_solo_noche' not in claves and h < 18
    return 6 <= h < 18


def _comun(**kw):
    base = dict(particiones=PARTICIONES, dias_validos=DIAS, horas_validas=HORAS,
               jornada='diurna', claves_activas={'bloques_consecutivos', 'particiones'},
               reglas_slot=[], ctx_base={"nivel": 1, "programa": "sistemas", "docente_id": 7},
               docente_id=7, grupo_letra='A', nivel=1,
               slot_permitido=_slot_permitido, viola_por_slot=viola_por_slot)
    base.update(kw)
    return base


def test_coloca_5h_en_3mas2_dias_distintos():
    occ, niv = set(), set()
    slots = colocar_greedy(5, occupied_slots=occ, nivel_slots=niv, **_comun())
    assert slots is not None
    assert len(slots) == 5
    dias = {d for d, _ in slots}
    assert len(dias) == 2  # 3+2 en dos días
    # todo dentro de 06-18 diurna
    assert all(6 <= int(h.split(':')[0]) < 18 for _, h in slots)

def test_respeta_ocupado_del_docente():
    # docente ocupado lunes-viernes 6-18 → no debe pisar; con sábado libre coloca ahí (si jornada lo permite)
    occ = {(7, d, f"{h:02d}:00:00") for d in ["Lunes", "Martes", "Miercoles", "Jueves", "Viernes"] for h in range(6, 18)}
    niv = set()
    # 2h: el único espacio diurno libre sería sábado, pero diurna sábado permitido (sin sabado_solo_noche)
    slots = colocar_greedy(2, occupied_slots=occ, nivel_slots=niv, **_comun())
    assert slots is not None
    assert all(d == 'Sabado' for d, _ in slots)

def test_sin_espacio_devuelve_none():
    # todo el horario diurno ocupado para el grupo → no hay dónde
    niv = {('A', 1, d, f"{h:02d}:00:00") for d in DIAS for h in range(6, 18)}
    occ = set()
    slots = colocar_greedy(2, occupied_slots=occ, nivel_slots=niv, **_comun())
    assert slots is None

def test_franja_docente_limita():
    # regla dura: docente 7 solo de noche → en jornada diurna no hay slot válido → None
    regla = {"tipo": "franja_docente", "docente_id": 7, "franja": ["18:00", "22:00"], "nivel": None, "programa": None, "dias": None}
    occ, niv = set(), set()
    slots = colocar_greedy(2, occupied_slots=occ, nivel_slots=niv, **_comun(reglas_slot=[regla]))
    assert slots is None

if __name__ == "__main__":
    for fn in [test_coloca_5h_en_3mas2_dias_distintos, test_respeta_ocupado_del_docente,
               test_sin_espacio_devuelve_none, test_franja_docente_limita]:
        fn()
    print("OK test_colocador")
