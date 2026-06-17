import sys, os
sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))

from app.reglas.interpretar_restriccion import compilar, construir_buscador

def _sin_docentes(_nombre):
    return None

def _docente_perez(nombre):
    return (4, "Pérez") if "perez" in nombre.lower() else None

# Roster realista para regresión del matcher (nombres con substrings traicioneros: "no" en Espinosa).
_ROSTER = [
    (1, "Juan Carlos Carrasco"), (2, "Maria Lopez"), (3, "Augusto de Arco"),
    (4, "Eduardo Espinosa"), (5, "Edgardo Buelvas"),
]
_buscar = construir_buscador(_ROSTER)

def test_franja_semestre():
    r = compilar("semestre 5 solo tarde", _sin_docentes)
    assert r["forma"]["tipo"] == "franja_semestre"
    assert r["forma"]["nivel"] == 5
    assert r["forma"]["franja"] == ["12:00", "18:00"]
    assert "tarde" in r["resumen"].lower() or "12:00" in r["resumen"]
    assert "5" in r["resumen"]

def test_franja_semestre_con_programa():
    r = compilar("semestre 3 de sistemas solo en la mañana", _sin_docentes)
    assert r["forma"]["tipo"] == "franja_semestre"
    assert r["forma"]["nivel"] == 3
    assert r["forma"]["programa"] == "sistemas"
    assert r["forma"]["franja"] == ["06:00", "12:00"]

def test_dia_bloqueado_docente():
    r = compilar("el docente Pérez no puede los lunes", _docente_perez)
    assert r["forma"]["tipo"] == "dia_bloqueado_docente"
    assert r["forma"]["docente_id"] == 4
    assert r["forma"]["dias"] == ["Lunes"]

def test_franja_docente():
    r = compilar("Pérez solo en la mañana", _docente_perez)
    assert r["forma"]["tipo"] == "franja_docente"
    assert r["forma"]["docente_id"] == 4
    assert r["forma"]["franja"] == ["06:00", "12:00"]

def test_no_parseable_queda_blanda():
    r = compilar("agrupar las clases minimizando huecos", _sin_docentes)
    assert r["forma"] is None
    assert r["resumen"] == "agrupar las clases minimizando huecos"

def test_docente_no_encontrado_queda_blanda():
    r = compilar("el docente Ramírez no puede los martes", _sin_docentes)
    assert r["forma"] is None

# --- Regresión del matcher (bug: frases capitalizadas falseaban un docente) ---

def test_no_falsea_docente_por_substring():
    # "No" NO debe pegar con "Espinosa" (contiene 'no'); estas quedan blandas.
    for txt in [
        "No poner clases los viernes en la noche",
        "No clases en la noche",
        "Las materias de la tarde van juntas",
        "Dejar libre el mediodia",
        "Evitar huecos entre clases",
    ]:
        r = compilar(txt, _buscar)
        assert r["forma"] is None, f"{txt!r} no debería matchear docente: {r['resumen']}"

def test_matchea_docente_real_con_roster():
    r = compilar("El docente Eduardo Espinosa solo en la noche", _buscar)
    assert r["forma"]["tipo"] == "franja_docente"
    assert r["forma"]["docente_id"] == 4
    assert r["forma"]["franja"] == ["18:00", "22:00"]

def test_matchea_por_apellido_suelto():
    r = compilar("Carrasco no puede los lunes", _buscar)
    assert r["forma"]["tipo"] == "dia_bloqueado_docente"
    assert r["forma"]["docente_id"] == 1
    assert r["forma"]["dias"] == ["Lunes"]

if __name__ == "__main__":
    for fn in [test_franja_semestre, test_franja_semestre_con_programa,
               test_dia_bloqueado_docente, test_franja_docente,
               test_no_parseable_queda_blanda, test_docente_no_encontrado_queda_blanda,
               test_no_falsea_docente_por_substring, test_matchea_docente_real_con_roster,
               test_matchea_por_apellido_suelto]:
        fn()
    print("OK test_interpretar")
