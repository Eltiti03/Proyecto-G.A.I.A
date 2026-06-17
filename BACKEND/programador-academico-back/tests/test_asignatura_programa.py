"""Corre: docker exec unilibre_backend python tests/test_asignatura_programa.py"""
import sys, os
sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))

from app.conexion.database import SessionLocal
from app.tablas import asignatura_tabla, programa_tabla, asignatura_programa_tabla
from app.reglas.asignatura_programas import sync_programas, programas_de, _programa_valido


def _codigos_existentes(db):
    return [p.codigo for p in db.query(programa_tabla.Programa).all()]


def run():
    db = SessionLocal()
    try:
        codigos = _codigos_existentes(db)
        assert len(codigos) >= 2, "Se necesitan 2+ programas para el test"
        p1, p2 = codigos[0], codigos[1]

        a = asignatura_tabla.Asignatura(
            nombre="ZZ Test Mixta", nivel=9, programa=p1,
            creditos=1, horas=1, grupo="Z", esta_activo=True)
        db.add(a); db.flush()

        sync_programas(db, a, [p1, p2])
        assert a.programa == 'mixto', a.programa
        assert sorted(programas_de(db, a.id)) == sorted([p1, p2])

        sync_programas(db, a, [p2])
        assert a.programa == p2, a.programa
        assert programas_de(db, a.id) == [p2]

        sync_programas(db, a, [p1, "no_existe_xyz"])
        assert programas_de(db, a.id) == [p1]
        try:
            sync_programas(db, a, ["no_existe_xyz"])
            assert False, "debió fallar sin programas válidos"
        except ValueError:
            pass

        db.query(asignatura_programa_tabla.AsignaturaPrograma).filter(
            asignatura_programa_tabla.AsignaturaPrograma.asignatura_id == a.id
        ).delete(synchronize_session=False)
        db.delete(a)
        db.commit()
        print("OK test_asignatura_programa")
    finally:
        db.close()


if __name__ == "__main__":
    run()
