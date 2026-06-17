from fastapi import APIRouter, Depends, HTTPException
from typing import Optional, List
from datetime import time, datetime, timedelta
from pydantic import BaseModel
from sqlalchemy.orm import Session
from ..conexion.database import get_db
from ..tablas import programacion_tabla, docente_tabla, asignatura_tabla
from ..reglas.gestion_datos import validar_conflicto_horario
from ..reglas.programacion_esquema import ProgramacionResponse

router = APIRouter(prefix="/programacion", tags=["programacion"])


class MovimientoItem(BaseModel):
    id: int
    dia_semana: str
    hora_inicio: time
    hora_fin: time


class MoverBloquePayload(BaseModel):
    movimientos: List[MovimientoItem]


class EditarBloquePayload(BaseModel):
    ids: List[int]
    dia_semana: str
    hora_inicio: time
    hora_fin: time
    docente_id: Optional[int] = None
    salon_id: Optional[int] = None


def _rango_horas(hi: time, hf: time):
    """Devuelve [(inicio, fin), ...] de bloques de 1h entre hi y hf."""
    out = []
    cur = datetime(2000, 1, 1, hi.hour, hi.minute)
    end = datetime(2000, 1, 1, hf.hour, hf.minute)
    while cur < end:
        nxt = cur + timedelta(hours=1)
        out.append((cur.time(), nxt.time()))
        cur = nxt
    return out

@router.get("/", response_model=list[ProgramacionResponse])
def obtener_programaciones(db: Session = Depends(get_db)):
    return db.query(programacion_tabla.Programacion).all()

@router.get("/{programacion_id}", response_model=ProgramacionResponse)
def obtener_programacion_por_id(programacion_id: int, db: Session = Depends(get_db)):
    p = db.query(programacion_tabla.Programacion).filter(
        programacion_tabla.Programacion.id == programacion_id
    ).first()
    if not p:
        raise HTTPException(status_code=404, detail="Programación no encontrada")
    return p

@router.post("/", response_model=ProgramacionResponse)
def crear_programacion(
    asignatura_id: int,
    docente_id: Optional[int] = None,
    dia_semana: Optional[str] = None,
    hora_inicio: Optional[time] = None,
    hora_fin: Optional[time] = None,
    grupo_letra: Optional[str] = None,
    salon_id: Optional[int] = None,
    db: Session = Depends(get_db)
):
    asignatura = db.query(asignatura_tabla.Asignatura).filter(
        asignatura_tabla.Asignatura.id == asignatura_id
    ).first()
    if not asignatura:
        raise HTTPException(status_code=404, detail="Asignatura no encontrada")

    if docente_id is not None:
        docente = db.query(docente_tabla.Docente).filter(
            docente_tabla.Docente.id == docente_id
        ).first()
        if not docente:
            raise HTTPException(status_code=404, detail="Docente no existe")

    # Con día+rango: crear UNA fila por cada hora (07:00-11:00 → 4 filas de 1h).
    # El resto del sistema (grid, conteo de horas_programadas) asume filas de 1h.
    if dia_semana and hora_inicio and hora_fin:
        if hora_inicio >= hora_fin:
            raise HTTPException(status_code=400, detail="hora_inicio debe ser anterior a hora_fin")
        if docente_id:
            validar_conflicto_horario(db, dia_semana, hora_inicio, hora_fin, docente_id=docente_id)
        bloques = _rango_horas(hora_inicio, hora_fin)
        # Tope: no permitir programar más horas de las que tiene la materia.
        ya_programadas = db.query(programacion_tabla.Programacion).filter(
            programacion_tabla.Programacion.asignatura_id == asignatura_id,
            programacion_tabla.Programacion.grupo_letra == grupo_letra,
            programacion_tabla.Programacion.esta_activo == True,
            programacion_tabla.Programacion.dia_semana.isnot(None),
            programacion_tabla.Programacion.hora_inicio.isnot(None),
        ).count()
        restante = asignatura.horas - ya_programadas
        if len(bloques) > restante:
            raise HTTPException(
                status_code=400,
                detail=(f"'{asignatura.nombre}' solo admite {asignatura.horas}h/sem. "
                        f"Ya tiene {ya_programadas}h programadas; restan {max(restante,0)}h, "
                        f"intentas agregar {len(bloques)}h."),
            )
        creadas = []
        for hi, hf in bloques:
            row = programacion_tabla.Programacion(
                asignatura_id=asignatura_id, docente_id=docente_id, dia_semana=dia_semana,
                hora_inicio=hi, hora_fin=hf, grupo_letra=grupo_letra, salon_id=salon_id,
                esta_activo=True,
            )
            db.add(row)
            creadas.append(row)
        db.commit()
        for r in creadas:
            db.refresh(r)
        return creadas[0]

    # Sin horario (materia sin programar aún): fila única.
    p = programacion_tabla.Programacion(
        asignatura_id=asignatura_id,
        docente_id=docente_id,
        dia_semana=dia_semana,
        hora_inicio=hora_inicio,
        hora_fin=hora_fin,
        grupo_letra=grupo_letra,
        salon_id=salon_id,
        esta_activo=True,
    )
    db.add(p)
    db.commit()
    db.refresh(p)
    return p

@router.patch("/{programacion_id}")
def actualizar_programacion(
    programacion_id: int,
    docente_id: Optional[int] = None,
    dia_semana: Optional[str] = None,
    hora_inicio: Optional[time] = None,
    hora_fin: Optional[time] = None,
    salon_id: Optional[int] = None,
    db: Session = Depends(get_db)
):
    p = db.query(programacion_tabla.Programacion).filter(
        programacion_tabla.Programacion.id == programacion_id
    ).first()
    if not p:
        raise HTTPException(status_code=404, detail="Programación no encontrada")

    if salon_id is not None:
        p.salon_id = salon_id

    if docente_id is not None:
        docente = db.query(docente_tabla.Docente).filter(
            docente_tabla.Docente.id == docente_id
        ).first()
        if not docente:
            raise HTTPException(status_code=404, detail="Docente no existe")
        p.docente_id = docente_id

    if dia_semana is not None:
        p.dia_semana = dia_semana
    if hora_inicio is not None:
        p.hora_inicio = hora_inicio
    if hora_fin is not None:
        p.hora_fin = hora_fin

    if p.dia_semana and p.hora_inicio and p.hora_fin:
        if p.hora_inicio >= p.hora_fin:
            raise HTTPException(status_code=400, detail="hora_inicio debe ser anterior a hora_fin")
        if p.docente_id:
            validar_conflicto_horario(
                db, p.dia_semana, p.hora_inicio, p.hora_fin,
                docente_id=p.docente_id, exclude_id=programacion_id
            )

    db.commit()
    db.refresh(p)
    return {"mensaje": "Programación actualizada", "datos": p}

@router.post("/mover")
def mover_bloque(payload: MoverBloquePayload, db: Session = Depends(get_db)):
    """Reubica atómicamente un conjunto de filas (un bloque movido y, opcionalmente,
    un bloque empujado). Valida cruces de docente EXCLUYENDO el set que se mueve, para
    no detectar auto-conflictos transitorios al mover hora por hora."""
    movs = payload.movimientos
    if not movs:
        raise HTTPException(status_code=400, detail="Sin movimientos")

    ids_mov = {m.id for m in movs}
    filas = db.query(programacion_tabla.Programacion).filter(
        programacion_tabla.Programacion.id.in_(ids_mov)
    ).all()
    by_id = {f.id: f for f in filas}
    faltantes = ids_mov - set(by_id.keys())
    if faltantes:
        raise HTTPException(status_code=404, detail=f"Programaciones inexistentes: {sorted(faltantes)}")

    # Validar cada movimiento y cruces contra filas FUERA del set
    for m in movs:
        if m.hora_inicio >= m.hora_fin:
            raise HTTPException(status_code=400, detail="hora_inicio debe ser anterior a hora_fin")
        fila = by_id[m.id]
        if fila.docente_id is not None:
            choque = db.query(programacion_tabla.Programacion).filter(
                programacion_tabla.Programacion.docente_id == fila.docente_id,
                programacion_tabla.Programacion.dia_semana == m.dia_semana,
                programacion_tabla.Programacion.hora_inicio < m.hora_fin,
                programacion_tabla.Programacion.hora_fin > m.hora_inicio,
                programacion_tabla.Programacion.id.notin_(ids_mov),
            ).first()
            if choque:
                raise HTTPException(
                    status_code=409,
                    detail="El docente ya tiene una clase en ese horario en otro grupo/semestre.",
                )

    # Aplicar
    for m in movs:
        fila = by_id[m.id]
        fila.dia_semana = m.dia_semana
        fila.hora_inicio = m.hora_inicio
        fila.hora_fin = m.hora_fin
    db.commit()
    return {"mensaje": f"Se reubicaron {len(movs)} bloques horarios"}


@router.post("/editar-bloque")
def editar_bloque(payload: EditarBloquePayload, db: Session = Depends(get_db)):
    """Edita un bloque completo (varias filas de 1h): cambia día/rango/docente y
    ajusta el nº de filas al nuevo rango (crea o borra). Atómico, valida cruces."""
    if not payload.ids:
        raise HTTPException(status_code=400, detail="Sin filas a editar")
    if payload.hora_inicio >= payload.hora_fin:
        raise HTTPException(status_code=400, detail="hora_inicio debe ser anterior a hora_fin")

    ids_set = set(payload.ids)
    filas = db.query(programacion_tabla.Programacion).filter(
        programacion_tabla.Programacion.id.in_(ids_set)
    ).order_by(programacion_tabla.Programacion.hora_inicio).all()
    if not filas:
        raise HTTPException(status_code=404, detail="Bloque no encontrado")

    base = filas[0]
    docente_final = payload.docente_id if payload.docente_id is not None else base.docente_id
    salon_final = payload.salon_id if payload.salon_id is not None else base.salon_id
    horas = _rango_horas(payload.hora_inicio, payload.hora_fin)

    # Validar cruce de docente contra filas fuera del bloque
    if docente_final:
        choque = db.query(programacion_tabla.Programacion).filter(
            programacion_tabla.Programacion.docente_id == docente_final,
            programacion_tabla.Programacion.dia_semana == payload.dia_semana,
            programacion_tabla.Programacion.hora_inicio < payload.hora_fin,
            programacion_tabla.Programacion.hora_fin > payload.hora_inicio,
            programacion_tabla.Programacion.id.notin_(ids_set),
        ).first()
        if choque:
            raise HTTPException(
                status_code=409,
                detail="El docente ya tiene una clase en ese horario en otro grupo/semestre.",
            )

    reuse = min(len(filas), len(horas))
    for k in range(reuse):
        f = filas[k]
        f.dia_semana = payload.dia_semana
        f.hora_inicio, f.hora_fin = horas[k]
        f.docente_id = docente_final
        f.salon_id = salon_final

    # Sobran filas → borrar
    for f in filas[len(horas):]:
        db.delete(f)

    # Faltan filas → crear
    for hi, hf in horas[len(filas):]:
        db.add(programacion_tabla.Programacion(
            asignatura_id=base.asignatura_id, docente_id=docente_final,
            dia_semana=payload.dia_semana, hora_inicio=hi, hora_fin=hf,
            grupo_letra=base.grupo_letra, salon_id=salon_final, esta_activo=True,
        ))

    db.commit()
    return {"mensaje": "Bloque actualizado"}


@router.delete("/limpiar-todo")
def limpiar_todo(db: Session = Depends(get_db)):
    deleted = db.query(programacion_tabla.Programacion).delete(synchronize_session=False)
    db.commit()
    return {"mensaje": f"Se eliminaron {deleted} programaciones"}

@router.delete("/limpiar-semestre")
def limpiar_semestre(programa: str, nivel: int, grupo_letra: str, db: Session = Depends(get_db)):
    deleted = db.query(programacion_tabla.Programacion).join(
        asignatura_tabla.Asignatura,
        programacion_tabla.Programacion.asignatura_id == asignatura_tabla.Asignatura.id
    ).filter(
        asignatura_tabla.Asignatura.programa.in_([programa, 'mixto']),
        asignatura_tabla.Asignatura.nivel == nivel,
        asignatura_tabla.Asignatura.grupo == grupo_letra,
        programacion_tabla.Programacion.grupo_letra == grupo_letra,
    ).delete(synchronize_session=False)
    db.commit()
    return {"mensaje": f"Se eliminaron {deleted} programaciones del semestre {nivel} grupo {grupo_letra}"}

@router.delete("/{programacion_id}")
def eliminar_programacion(programacion_id: int, db: Session = Depends(get_db)):
    p = db.query(programacion_tabla.Programacion).filter(
        programacion_tabla.Programacion.id == programacion_id
    ).first()
    if not p:
        raise HTTPException(status_code=404, detail="Esta programación no existe")
    db.delete(p)
    db.commit()
    return {"mensaje": "Programación eliminada correctamente"}
