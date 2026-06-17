from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session
from ..conexion.database import get_db
from ..tablas import grupo_semestre_tabla
from ..reglas.grupo_semestre_esquema import GrupoSemestreResponse

router = APIRouter(prefix="/grupos-semestre", tags=["Grupos Semestre"])

@router.get("/", response_model=list[GrupoSemestreResponse])
def listar_grupos(programa: str, nivel: int, db: Session = Depends(get_db)):
    return db.query(grupo_semestre_tabla.GrupoSemestre).filter_by(
        programa=programa, nivel=nivel
    ).order_by(grupo_semestre_tabla.GrupoSemestre.letra).all()

@router.patch("/{grupo_id}/jornada")
def actualizar_jornada(grupo_id: int, jornada: str, db: Session = Depends(get_db)):
    if jornada not in ('diurna', 'nocturna'):
        raise HTTPException(status_code=400, detail="jornada debe ser 'diurna' o 'nocturna'")
    g = db.query(grupo_semestre_tabla.GrupoSemestre).filter_by(id=grupo_id).first()
    if not g:
        raise HTTPException(status_code=404, detail="Grupo no encontrado")
    g.jornada = jornada
    db.commit()
    db.refresh(g)
    return g
