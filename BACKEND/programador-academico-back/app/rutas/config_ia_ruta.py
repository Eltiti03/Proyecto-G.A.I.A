import json

from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel
from sqlalchemy.orm import Session

from ..conexion.database import get_db
from ..tablas import configuracion_ia_tabla
from ..reglas.config_ia_default import (
    PROMPT_BASE_DEFAULT, CLAVES_DEFAULT, CLAVES_DISPONIBLES,
)

router = APIRouter(prefix="/config-ia", tags=["Configuración IA"])


def obtener_config(db: Session) -> configuracion_ia_tabla.ConfiguracionIA:
    """Devuelve la fila de config (id=1), creándola con los defaults si no existe."""
    cfg = db.query(configuracion_ia_tabla.ConfiguracionIA).filter_by(id=1).first()
    if not cfg:
        cfg = configuracion_ia_tabla.ConfiguracionIA(
            id=1, prompt_base=PROMPT_BASE_DEFAULT, claves=json.dumps(CLAVES_DEFAULT),
        )
        db.add(cfg)
        db.commit()
        db.refresh(cfg)
    return cfg


def _serializar(cfg: configuracion_ia_tabla.ConfiguracionIA) -> dict:
    try:
        claves = json.loads(cfg.claves)
    except (ValueError, TypeError):
        claves = list(CLAVES_DEFAULT)
    return {
        "prompt_base": cfg.prompt_base,
        "claves": claves,
        "claves_disponibles": list(CLAVES_DISPONIBLES),
    }


class ConfigUpdate(BaseModel):
    prompt_base: str | None = None
    claves: list[str] | None = None


@router.get("/")
def leer_config(db: Session = Depends(get_db)):
    return _serializar(obtener_config(db))


@router.patch("/")
def actualizar_config(datos: ConfigUpdate, db: Session = Depends(get_db)):
    cfg = obtener_config(db)
    if datos.prompt_base is not None:
        texto = datos.prompt_base.strip()
        if not texto:
            raise HTTPException(status_code=400, detail="El prompt base no puede estar vacío")
        cfg.prompt_base = texto
    if datos.claves is not None:
        # Solo se aceptan claves válidas conocidas.
        validas = [c for c in datos.claves if c in CLAVES_DISPONIBLES]
        cfg.claves = json.dumps(validas)
    db.commit()
    db.refresh(cfg)
    return _serializar(cfg)


@router.post("/restablecer")
def restablecer_config(db: Session = Depends(get_db)):
    """Vuelve el prompt base y las claves al default de código."""
    cfg = obtener_config(db)
    cfg.prompt_base = PROMPT_BASE_DEFAULT
    cfg.claves = json.dumps(CLAVES_DEFAULT)
    db.commit()
    db.refresh(cfg)
    return _serializar(cfg)
