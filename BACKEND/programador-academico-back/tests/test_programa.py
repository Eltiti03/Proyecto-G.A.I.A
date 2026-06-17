import sys, os
sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))

from app.reglas.paleta_programas import color_por_orden, slugify, PALETA


def test_color_por_orden_cicla():
    assert color_por_orden(1) == PALETA[0]
    assert color_por_orden(2) == PALETA[1]
    assert color_por_orden(len(PALETA) + 1) == PALETA[0]  # cicla


def test_slugify():
    assert slugify("Ing. Sistemas") == "ing_sistemas"
    assert slugify("Diseño Gráfico") == "diseno_grafico"
    assert slugify("   ") == "programa"


if __name__ == "__main__":
    test_color_por_orden_cicla()
    test_slugify()
    print("OK test_programa")
