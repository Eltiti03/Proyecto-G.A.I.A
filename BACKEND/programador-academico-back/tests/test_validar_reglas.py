import sys, os
sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))

from app.reglas.validar_reglas import viola_por_slot, TIPOS_DUROS, es_tipo_duro

def _forma(**kw):
    base = {"tipo": None, "nivel": None, "programa": None, "docente_id": None,
            "franja": None, "dias": None}
    base.update(kw)
    return base

def test_franja_semestre_fuera():
    f = _forma(tipo="franja_semestre", nivel=5, programa=None, franja=["12:00", "18:00"])
    assert viola_por_slot(f, {"nivel": 5, "programa": "sistemas", "docente_id": 1, "dia": "Lunes", "hora": "08:00"})
    assert viola_por_slot(f, {"nivel": 5, "programa": "sistemas", "docente_id": 1, "dia": "Lunes", "hora": "14:00"}) is None
    assert viola_por_slot(f, {"nivel": 3, "programa": "sistemas", "docente_id": 1, "dia": "Lunes", "hora": "08:00"}) is None

def test_franja_semestre_con_programa():
    f = _forma(tipo="franja_semestre", nivel=5, programa="sistemas", franja=["12:00", "18:00"])
    assert viola_por_slot(f, {"nivel": 5, "programa": "industrial", "docente_id": 1, "dia": "Lunes", "hora": "08:00"}) is None
    assert viola_por_slot(f, {"nivel": 5, "programa": "sistemas", "docente_id": 1, "dia": "Lunes", "hora": "08:00"})

def test_franja_docente():
    f = _forma(tipo="franja_docente", docente_id=7, franja=["18:00", "22:00"])
    assert viola_por_slot(f, {"nivel": 5, "programa": "sistemas", "docente_id": 7, "dia": "Lunes", "hora": "10:00"})
    assert viola_por_slot(f, {"nivel": 5, "programa": "sistemas", "docente_id": 7, "dia": "Lunes", "hora": "19:00"}) is None
    assert viola_por_slot(f, {"nivel": 5, "programa": "sistemas", "docente_id": 2, "dia": "Lunes", "hora": "10:00"}) is None

def test_dia_bloqueado_docente():
    f = _forma(tipo="dia_bloqueado_docente", docente_id=7, dias=["Lunes"])
    assert viola_por_slot(f, {"nivel": 5, "programa": "sistemas", "docente_id": 7, "dia": "Lunes", "hora": "10:00"})
    assert viola_por_slot(f, {"nivel": 5, "programa": "sistemas", "docente_id": 7, "dia": "Martes", "hora": "10:00"}) is None

def test_tipo_estructural_no_se_valida_por_slot():
    f = _forma(tipo="particiones")
    assert viola_por_slot(f, {"nivel": 5, "programa": "sistemas", "docente_id": 7, "dia": "Lunes", "hora": "08:00"}) is None

def test_es_tipo_duro():
    assert es_tipo_duro("franja_semestre")
    assert es_tipo_duro("particiones")
    assert not es_tipo_duro("preferencia_rara")
    assert not es_tipo_duro(None)

if __name__ == "__main__":
    for fn in [test_franja_semestre_fuera, test_franja_semestre_con_programa, test_franja_docente,
               test_dia_bloqueado_docente, test_tipo_estructural_no_se_valida_por_slot, test_es_tipo_duro]:
        fn()
    print("OK test_validar_reglas")
