import sys, os
sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))

from app.reglas.franjas import expandir_franja

def test_palabras_directas():
    assert expandir_franja("tarde") == ("12:00", "18:00")
    assert expandir_franja("mañana") == ("06:00", "12:00")
    assert expandir_franja("manana") == ("06:00", "12:00")  # sin tilde
    assert expandir_franja("noche") == ("18:00", "22:00")
    assert expandir_franja("mediodia") == ("12:00", "14:00")

def test_antes_despues():
    assert expandir_franja("antes de las 10") == ("06:00", "10:00")
    assert expandir_franja("despues de las 14") == ("14:00", "22:00")
    assert expandir_franja("después de la 1 pm") == ("13:00", "22:00")

def test_no_reconocido():
    assert expandir_franja("cualquier cosa rara") is None
    assert expandir_franja("") is None

if __name__ == "__main__":
    test_palabras_directas()
    test_antes_despues()
    test_no_reconocido()
    print("OK test_franjas")
