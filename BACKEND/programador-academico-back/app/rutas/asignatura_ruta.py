from typing import Optional
from fastapi import APIRouter, Depends, HTTPException, Body
from sqlalchemy import func
from sqlalchemy.orm import Session
from ..conexion.database import get_db
from ..tablas import asignatura_tabla, programacion_tabla, docente_tabla, programa_tabla, asignatura_programa_tabla
from ..reglas.grupos import ensure_grupo
from ..reglas.asignatura_programas import sync_programas, programas_de

router = APIRouter(prefix="/asignaturas", tags=["asignaturas"])


def _programa_valido(db: Session, codigo: str) -> bool:
    """'mixto' es marcador válido; el resto debe existir en la tabla Programa."""
    if codigo == 'mixto':
        return True
    return db.query(programa_tabla.Programa).filter(
        programa_tabla.Programa.codigo == codigo
    ).first() is not None

@router.post("/")
def crear_asignatura(
    nombre: str,
    nivel: int,
    creditos: int,
    horas: int,
    grupo: str,
    programa: str = None,
    programas: list[str] = Body(default=None),
    db: Session = Depends(get_db)
):
    codigos = programas if programas else ([programa] if programa else [])
    if not codigos:
        raise HTTPException(status_code=400, detail="Debe indicar al menos un programa")
    a = asignatura_tabla.Asignatura(
        nombre=nombre, nivel=nivel, programa=codigos[0],
        creditos=creditos, horas=horas, grupo=grupo, esta_activo=True)
    db.add(a); db.flush()
    try:
        sync_programas(db, a, codigos)
    except ValueError as e:
        raise HTTPException(status_code=400, detail=str(e))
    db.commit(); db.refresh(a)
    return a

@router.get("/")
def obtener_asignaturas(
    para_grupo_letra: Optional[str] = None,
    db: Session = Depends(get_db)
):
    asignaturas = db.query(asignatura_tabla.Asignatura).filter(
        asignatura_tabla.Asignatura.esta_activo == True
    ).all()

    count_q = db.query(
        programacion_tabla.Programacion.asignatura_id,
        func.count(programacion_tabla.Programacion.id).label("total"),
    ).filter(
        programacion_tabla.Programacion.esta_activo == True,
        programacion_tabla.Programacion.dia_semana.isnot(None),
        programacion_tabla.Programacion.hora_inicio.isnot(None),
    )
    if para_grupo_letra is not None:
        count_q = count_q.filter(
            programacion_tabla.Programacion.grupo_letra == para_grupo_letra
        )
    counts = count_q.group_by(programacion_tabla.Programacion.asignatura_id).all()
    count_map = {row.asignatura_id: row.total for row in counts}

    # Build docente name map
    docentes = {d.id: d.nombre for d in db.query(docente_tabla.Docente).filter(docente_tabla.Docente.esta_activo == True).all()}

    asig_nombre_map = {
        a2.id: f"{a2.nombre} — {a2.programa}, sem. {a2.nivel}, gr. {a2.grupo}"
        for a2 in asignaturas
    }

    puente = {}
    for r in db.query(asignatura_programa_tabla.AsignaturaPrograma).all():
        puente.setdefault(r.asignatura_id, []).append(r.programa_codigo)

    return [
        {
            "id": a.id,
            "nombre": a.nombre,
            "nivel": a.nivel,
            "programa": a.programa,
            "programas": puente.get(a.id) or ([a.programa] if a.programa != 'mixto' else []),
            "creditos": a.creditos,
            "horas": a.horas,
            "grupo": a.grupo,
            "docente_id": a.docente_id,
            "docente_nombre": docentes.get(a.docente_id) if a.docente_id else None,
            "esta_activo": a.esta_activo,
            "horas_programadas": count_map.get(a.id, 0),
            "compartida_con_id": a.compartida_con_id,
            "compartida_con_nombre": asig_nombre_map.get(a.compartida_con_id) if a.compartida_con_id else None,
        }
        for a in asignaturas
    ]

@router.get("/{asignatura_id}")
def obtener_asignatura_por_id(asignatura_id: int, db: Session = Depends(get_db)):
    a = db.query(asignatura_tabla.Asignatura).filter(
        asignatura_tabla.Asignatura.id == asignatura_id
    ).first()
    if not a:
        raise HTTPException(status_code=404, detail="Asignatura no encontrada")
    return a

@router.patch("/{asignatura_id}")
def actualizar_asignatura(
    asignatura_id: int,
    nombre: Optional[str] = None,
    nivel: Optional[int] = None,
    programa: Optional[str] = None,
    creditos: Optional[int] = None,
    horas: Optional[int] = None,
    grupo: Optional[str] = None,
    docente_id: Optional[int] = None,
    programas: list[str] = Body(default=None),
    db: Session = Depends(get_db)
):
    a = db.query(asignatura_tabla.Asignatura).filter(
        asignatura_tabla.Asignatura.id == asignatura_id
    ).first()
    if not a:
        raise HTTPException(status_code=404, detail="Asignatura no encontrada")

    if nombre is not None:
        a.nombre = nombre
    if nivel is not None:
        a.nivel = nivel
    if creditos is not None:
        a.creditos = creditos
    if horas is not None:
        a.horas = horas
    if grupo is not None:
        a.grupo = grupo
    if docente_id is not None:
        a.docente_id = docente_id

    nuevos = programas if programas else ([programa] if programa else None)
    if nuevos is not None:
        try:
            sync_programas(db, a, nuevos)
        except ValueError as e:
            raise HTTPException(status_code=400, detail=str(e))
    elif a.programa != 'mixto':
        ensure_grupo(db, a.programa, a.nivel, a.grupo)
    db.commit(); db.refresh(a)
    return a

@router.delete("/{asignatura_id}")
def eliminar_asignatura(asignatura_id: int, db: Session = Depends(get_db)):
    a = db.query(asignatura_tabla.Asignatura).filter(
        asignatura_tabla.Asignatura.id == asignatura_id
    ).first()
    if not a:
        raise HTTPException(status_code=404, detail="Asignatura no encontrada")
    a.esta_activo = False
    db.commit()
    return {"mensaje": f"Asignatura {a.nombre} desactivada correctamente"}

@router.post("/{asignatura_id}/vincular/{otra_id}")
def vincular_asignaturas(asignatura_id: int, otra_id: int, db: Session = Depends(get_db)):
    if asignatura_id == otra_id:
        raise HTTPException(status_code=400, detail="No se puede vincular una asignatura consigo misma")
    a = db.query(asignatura_tabla.Asignatura).filter(asignatura_tabla.Asignatura.id == asignatura_id).first()
    b = db.query(asignatura_tabla.Asignatura).filter(asignatura_tabla.Asignatura.id == otra_id).first()
    if not a or not b:
        raise HTTPException(status_code=404, detail="Asignatura no encontrada")
    a.compartida_con_id = otra_id
    b.compartida_con_id = asignatura_id
    db.commit()
    return {"mensaje": f"Vinculadas: {a.nombre} ↔ {b.nombre}"}

@router.delete("/{asignatura_id}/vincular")
def desvincular_asignatura(asignatura_id: int, db: Session = Depends(get_db)):
    a = db.query(asignatura_tabla.Asignatura).filter(asignatura_tabla.Asignatura.id == asignatura_id).first()
    if not a:
        raise HTTPException(status_code=404, detail="Asignatura no encontrada")
    partner_id = a.compartida_con_id
    a.compartida_con_id = None
    if partner_id:
        partner = db.query(asignatura_tabla.Asignatura).filter(asignatura_tabla.Asignatura.id == partner_id).first()
        if partner and partner.compartida_con_id == asignatura_id:
            partner.compartida_con_id = None
    db.commit()
    return {"mensaje": "Desvinculada correctamente"}


@router.post("/{asignatura_id}/vincular-programa/{programa_destino}")
def vincular_con_programa(asignatura_id: int, programa_destino: str, db: Session = Depends(get_db)):
    if programa_destino == 'mixto' or not _programa_valido(db, programa_destino):
        raise HTTPException(status_code=400, detail=f"Programa destino '{programa_destino}' no existe")

    a = db.query(asignatura_tabla.Asignatura).filter(asignatura_tabla.Asignatura.id == asignatura_id).first()
    if not a:
        raise HTTPException(status_code=404, detail="Asignatura no encontrada")
    if a.programa == programa_destino:
        raise HTTPException(status_code=400, detail="La asignatura ya pertenece a ese programa")

    # Clean up previous link if any
    if a.compartida_con_id:
        old_partner = db.query(asignatura_tabla.Asignatura).filter(
            asignatura_tabla.Asignatura.id == a.compartida_con_id
        ).first()
        if old_partner and old_partner.compartida_con_id == asignatura_id:
            old_partner.compartida_con_id = None

    # Find or create partner
    partner = db.query(asignatura_tabla.Asignatura).filter(
        asignatura_tabla.Asignatura.nombre   == a.nombre,
        asignatura_tabla.Asignatura.nivel    == a.nivel,
        asignatura_tabla.Asignatura.grupo    == a.grupo,
        asignatura_tabla.Asignatura.programa == programa_destino,
    ).first()

    if not partner:
        partner = asignatura_tabla.Asignatura(
            nombre=a.nombre,
            nivel=a.nivel,
            programa=programa_destino,
            creditos=a.creditos,
            horas=a.horas,
            grupo=a.grupo,
            docente_id=a.docente_id,
            esta_activo=True,
        )
        db.add(partner)
        db.flush()
    else:
        # Clean up any stale link on the existing partner
        if partner.compartida_con_id and partner.compartida_con_id != asignatura_id:
            stale = db.query(asignatura_tabla.Asignatura).filter(
                asignatura_tabla.Asignatura.id == partner.compartida_con_id
            ).first()
            if stale and stale.compartida_con_id == partner.id:
                stale.compartida_con_id = None
        partner.esta_activo = True

    a.compartida_con_id = partner.id
    partner.compartida_con_id = a.id
    db.commit()
    return {"mensaje": f"Vinculadas: {a.nombre} ({a.programa}) ↔ {partner.nombre} ({partner.programa})", "partner_id": partner.id}
