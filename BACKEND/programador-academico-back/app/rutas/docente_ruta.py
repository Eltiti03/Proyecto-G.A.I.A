from fastapi import APIRouter, Depends, HTTPException
from typing import Optional
from sqlalchemy import func
from sqlalchemy.orm import Session
from ..conexion.database import get_db
from ..tablas import docente_tabla, asignatura_tabla, programacion_tabla

router = APIRouter(prefix="/docentes", tags=["docentes"])


def _enrich(d: docente_tabla.Docente, db: Session, prog_count_map: dict | None = None) -> dict:
    """Agrega horas calculadas desde asignaturas asignadas en el pensum."""
    asigs = db.query(asignatura_tabla.Asignatura).filter(
        asignatura_tabla.Asignatura.docente_id == d.id,
        asignatura_tabla.Asignatura.esta_activo == True,
    ).all()

    from collections import Counter

    horas_sistemas    = sum(a.horas for a in asigs if a.programa == 'sistemas')
    horas_industrial  = sum(a.horas for a in asigs if a.programa == 'industrial')
    horas_mixto       = sum(a.horas for a in asigs if a.programa == 'mixto')
    # Suma TODAS las horas, sin importar el programa (antes ignoraba contaduria y
    # cualquier programa nuevo → las horas no se sumaban).
    horas_calculadas  = sum(a.horas for a in asigs)

    # Programa dominante (para el color del docente): el que más horas aporte.
    # Generalizado a cualquier programa, no solo sistemas/industrial.
    peso = Counter()
    for a in asigs:
        peso[a.programa] += a.horas
    programa = peso.most_common(1)[0][0] if peso else 'sistemas'
    # Horas por programa real (solo los que tiene), para el detalle del docente.
    horas_por_programa = {p: h for p, h in peso.items() if h > 0}

    if prog_count_map is not None:
        horas_programadas = prog_count_map.get(d.id, 0)
    else:
        horas_programadas = db.query(programacion_tabla.Programacion).filter(
            programacion_tabla.Programacion.docente_id == d.id,
            programacion_tabla.Programacion.esta_activo == True,
            programacion_tabla.Programacion.dia_semana.isnot(None),
        ).count()

    return {
        "id": d.id,
        "nombre": d.nombre,
        "correo": d.correo,
        "limite_horas": d.limite_horas,
        "horas_calculadas": horas_calculadas,
        "horas_display": d.limite_horas if d.limite_horas is not None else horas_calculadas,
        "horas_sistemas_calculadas": horas_sistemas,
        "horas_industrial_calculadas": horas_industrial,
        "horas_por_programa": horas_por_programa,
        "horas_mixto_calculadas": horas_mixto,
        "observacion": d.observacion,
        "programa": programa,
        "esta_activo": d.esta_activo,
        "horas_programadas": horas_programadas,
    }


@router.post("/")
def crear_docente(
    nombre: str,
    correo: str,
    limite_horas: Optional[int] = None,
    observacion: Optional[str] = None,
    db: Session = Depends(get_db),
):
    existente = db.query(docente_tabla.Docente).filter(docente_tabla.Docente.correo == correo).first()
    if existente:
        raise HTTPException(status_code=400, detail=f"Ya existe un docente con correo '{correo}'")
    docente = docente_tabla.Docente(
        nombre=nombre,
        correo=correo,
        limite_horas=limite_horas,
        observacion=observacion,
        esta_activo=True,
    )
    db.add(docente)
    db.commit()
    db.refresh(docente)
    return _enrich(docente, db)


@router.get("/")
def obtener_docentes(db: Session = Depends(get_db)):
    docentes = db.query(docente_tabla.Docente).filter(
        docente_tabla.Docente.esta_activo == True
    ).all()

    counts = db.query(
        programacion_tabla.Programacion.docente_id,
        func.count(programacion_tabla.Programacion.id).label("total"),
    ).filter(
        programacion_tabla.Programacion.esta_activo == True,
        programacion_tabla.Programacion.dia_semana.isnot(None),
    ).group_by(programacion_tabla.Programacion.docente_id).all()

    count_map = {row.docente_id: row.total for row in counts}
    return [_enrich(d, db, count_map) for d in docentes]


@router.get("/{docente_id}")
def obtener_un_docente(docente_id: int, db: Session = Depends(get_db)):
    docente = db.query(docente_tabla.Docente).filter(
        docente_tabla.Docente.id == docente_id
    ).first()
    if not docente:
        raise HTTPException(status_code=404, detail="Docente no encontrado")
    return _enrich(docente, db)


@router.patch("/{docente_id}")
def actualizar_docente(
    docente_id: int,
    nombre: Optional[str] = None,
    correo: Optional[str] = None,
    limite_horas: Optional[int] = None,
    observacion: Optional[str] = None,
    db: Session = Depends(get_db),
):
    docente = db.query(docente_tabla.Docente).filter(
        docente_tabla.Docente.id == docente_id
    ).first()
    if not docente:
        raise HTTPException(status_code=404, detail="Docente no encontrado")

    if nombre is not None:
        docente.nombre = nombre
    if correo is not None:
        docente.correo = correo
    if limite_horas is not None:
        docente.limite_horas = limite_horas
    if observacion is not None:
        docente.observacion = observacion

    db.commit()
    db.refresh(docente)
    return _enrich(docente, db)


@router.delete("/{docente_id}")
def eliminar_docente(docente_id: int, db: Session = Depends(get_db)):
    docente = db.query(docente_tabla.Docente).filter(
        docente_tabla.Docente.id == docente_id
    ).first()
    if not docente:
        raise HTTPException(status_code=404, detail="Docente no encontrado")
    docente.esta_activo = False
    db.commit()
    return {"mensaje": f"Docente {docente.nombre} desactivado correctamente"}
