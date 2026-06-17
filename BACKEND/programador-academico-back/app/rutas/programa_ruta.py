from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session

from ..conexion.database import get_db
from ..tablas import (
    programa_tabla, asignatura_tabla, grupo_semestre_tabla,
    docente_tabla, programacion_tabla, asignatura_programa_tabla,
)
from ..reglas.paleta_programas import color_por_orden, slugify
from ..reglas.programas import cap_inicial
from ..reglas.asignatura_programas import programas_de, sync_programas

router = APIRouter(prefix="/programas", tags=["Programas"])


@router.get("/")
def listar_programas(db: Session = Depends(get_db)):
    return db.query(programa_tabla.Programa).filter(
        programa_tabla.Programa.esta_activo == True
    ).order_by(programa_tabla.Programa.orden).all()


@router.post("/")
def crear_programa(nombre: str, color: str = None, db: Session = Depends(get_db)):
    nombre = cap_inicial(nombre)
    if not nombre:
        raise HTTPException(status_code=400, detail="El nombre no puede estar vacío")
    # codigo slug único
    base = slugify(nombre)
    codigo = base
    i = 2
    while db.query(programa_tabla.Programa).filter(programa_tabla.Programa.codigo == codigo).first():
        codigo = f"{base}_{i}"
        i += 1
    orden = (db.query(programa_tabla.Programa).count()) + 1
    p = programa_tabla.Programa(
        codigo=codigo, nombre=nombre,
        color=(color or color_por_orden(orden)), orden=orden, esta_activo=True,
    )
    db.add(p)
    db.commit()
    db.refresh(p)
    return p


@router.patch("/{programa_id}")
def actualizar_programa(
    programa_id: int, nombre: str = None, color: str = None,
    orden: int = None, esta_activo: bool = None, db: Session = Depends(get_db),
):
    p = db.query(programa_tabla.Programa).filter(programa_tabla.Programa.id == programa_id).first()
    if not p:
        raise HTTPException(status_code=404, detail="Programa no encontrado")
    if nombre is not None:
        p.nombre = cap_inicial(nombre)
    if color is not None:
        p.color = color
    if orden is not None:
        p.orden = orden
    if esta_activo is not None:
        p.esta_activo = esta_activo
    db.commit()
    db.refresh(p)
    return p


@router.delete("/{programa_id}")
def eliminar_programa(programa_id: int, db: Session = Depends(get_db)):
    """Elimina el programa y arrastra sus asignaturas/programaciones/grupos. Las
    asignaturas mixtas pierden solo este código: quedan 1 → pasan a ese programa;
    quedan 2+ → siguen mixtas. Docentes sin carga activa restante se desactivan."""
    p = db.query(programa_tabla.Programa).filter(programa_tabla.Programa.id == programa_id).first()
    if not p:
        raise HTTPException(status_code=404, detail="Programa no encontrado")
    codigo = p.codigo

    # Asignaturas ligadas: puente (fuente de verdad) + marcador suelto
    ids = {r.asignatura_id for r in db.query(
        asignatura_programa_tabla.AsignaturaPrograma.asignatura_id
    ).filter(asignatura_programa_tabla.AsignaturaPrograma.programa_codigo == codigo).all()}
    ids |= {a.id for a in db.query(asignatura_tabla.Asignatura.id).filter(
        asignatura_tabla.Asignatura.programa == codigo
    ).all()}

    for aid in ids:
        asig = db.query(asignatura_tabla.Asignatura).filter(
            asignatura_tabla.Asignatura.id == aid
        ).first()
        if not asig:
            continue
        restantes = [c for c in programas_de(db, asig.id, fallback=asig.programa) if c != codigo]
        if restantes:
            sync_programas(db, asig, restantes)  # 1 → ese programa, 2+ → 'mixto'
        else:
            db.query(programacion_tabla.Programacion).filter(
                programacion_tabla.Programacion.asignatura_id == asig.id
            ).delete(synchronize_session=False)
            db.query(asignatura_programa_tabla.AsignaturaPrograma).filter(
                asignatura_programa_tabla.AsignaturaPrograma.asignatura_id == asig.id
            ).delete(synchronize_session=False)
            db.delete(asig)

    db.flush()

    db.query(grupo_semestre_tabla.GrupoSemestre).filter(
        grupo_semestre_tabla.GrupoSemestre.programa == codigo
    ).delete(synchronize_session=False)

    # Docentes sin asignaturas activas en NINGÚN programa → desactivar (los que dan
    # en otro programa conservan carga y siguen activos)
    con_carga = {
        r[0] for r in db.query(asignatura_tabla.Asignatura.docente_id).filter(
            asignatura_tabla.Asignatura.esta_activo == True,
            asignatura_tabla.Asignatura.docente_id.isnot(None),
        ).distinct().all()
    }
    q = db.query(docente_tabla.Docente).filter(docente_tabla.Docente.esta_activo == True)
    if con_carga:
        q = q.filter(docente_tabla.Docente.id.notin_(con_carga))
    q.update({"esta_activo": False}, synchronize_session=False)

    db.delete(p)
    db.commit()
    return {"mensaje": "Programa eliminado"}
