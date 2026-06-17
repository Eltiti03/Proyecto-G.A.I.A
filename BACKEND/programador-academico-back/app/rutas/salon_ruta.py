import unicodedata
from io import BytesIO
from typing import Optional

from fastapi import APIRouter, Depends, HTTPException, UploadFile, File
from sqlalchemy.orm import Session

import openpyxl

from ..conexion.database import get_db
from ..tablas import salon_tabla
from ..reglas.salon_esquema import SalonResponse, TIPOS_SALON

router = APIRouter(prefix="/salones", tags=["salones"])

# Columnas mínimas del Excel (mismo formato que el resto: fila 1 = encabezados).
COLUMNAS_REQUERIDAS = {"nombre"}


def _norm_col(s: str) -> str:
    sin_tildes = ''.join(
        c for c in unicodedata.normalize('NFD', s)
        if unicodedata.category(c) != 'Mn'
    )
    return sin_tildes.strip().lower()


def _norm_tipo(valor: str) -> str:
    """Mapea texto libre a normal|laboratorio|sala_compu. Default sala_compu."""
    v = _norm_col(valor or '').replace(' ', '_')
    if v in TIPOS_SALON:
        return v
    if v.startswith('lab'):
        return 'laboratorio'
    if 'compu' in v or 'sala' in v:
        return 'sala_compu'
    if v in ('normal', 'aula', 'teorica', 'salon'):
        return 'normal'
    return 'sala_compu'


@router.get("/", response_model=list[SalonResponse])
def listar_salones(db: Session = Depends(get_db)):
    return db.query(salon_tabla.Salon).filter(
        salon_tabla.Salon.esta_activo == True
    ).order_by(salon_tabla.Salon.nombre).all()


@router.post("/", response_model=SalonResponse)
def crear_salon(
    nombre: str,
    capacidad_maxima: Optional[int] = None,
    tipo: str = "sala_compu",
    db: Session = Depends(get_db),
):
    nombre = (nombre or '').strip()
    if not nombre:
        raise HTTPException(status_code=400, detail="El nombre no puede estar vacío")
    s = salon_tabla.Salon(
        nombre=nombre, capacidad_maxima=capacidad_maxima,
        tipo=_norm_tipo(tipo), esta_activo=True,
    )
    db.add(s)
    db.commit()
    db.refresh(s)
    return s


@router.patch("/{salon_id}", response_model=SalonResponse)
def actualizar_salon(
    salon_id: int,
    nombre: Optional[str] = None,
    capacidad_maxima: Optional[int] = None,
    tipo: Optional[str] = None,
    esta_activo: Optional[bool] = None,
    db: Session = Depends(get_db),
):
    s = db.query(salon_tabla.Salon).filter(salon_tabla.Salon.id == salon_id).first()
    if not s:
        raise HTTPException(status_code=404, detail="Salón no encontrado")
    if nombre is not None:
        s.nombre = nombre.strip()
    if capacidad_maxima is not None:
        s.capacidad_maxima = capacidad_maxima
    if tipo is not None:
        s.tipo = _norm_tipo(tipo)
    if esta_activo is not None:
        s.esta_activo = esta_activo
    db.commit()
    db.refresh(s)
    return s


@router.delete("/{salon_id}")
def eliminar_salon(salon_id: int, db: Session = Depends(get_db)):
    s = db.query(salon_tabla.Salon).filter(salon_tabla.Salon.id == salon_id).first()
    if not s:
        raise HTTPException(status_code=404, detail="Salón no encontrado")
    s.esta_activo = False  # soft-delete: programaciones con este salon_id quedan intactas
    db.commit()
    return {"mensaje": f"Salón {s.nombre} desactivado"}


@router.post("/upload-excel")
async def upload_salones(file: UploadFile = File(...), db: Session = Depends(get_db)):
    """Mismo formato que el resto: fila 1 encabezados, filas siguientes datos.
    Columnas: nombre (req), capacidad, tipo. Upsert por nombre."""
    if not file.filename.endswith('.xlsx'):
        raise HTTPException(status_code=400, detail="Solo se aceptan archivos .xlsx")

    contenido = await file.read()
    wb = openpyxl.load_workbook(BytesIO(contenido), data_only=True)

    ws = encabezados = None
    for sheet in wb.worksheets:
        enc = [_norm_col(str(c.value)) if c.value else '' for c in next(sheet.iter_rows(min_row=1, max_row=1))]
        if not (COLUMNAS_REQUERIDAS - set(enc)):
            ws, encabezados = sheet, enc
            break
    if ws is None:
        raise HTTPException(status_code=400, detail="Ninguna hoja tiene la columna 'nombre'.")

    col_idx = {name: idx for idx, name in enumerate(encabezados)}

    def get(row, col):
        if col not in col_idx:
            return ''
        v = row[col_idx[col]].value
        return str(v).strip() if v is not None else ''

    def cap(v):
        try:
            return int(float(v)) if v else None
        except (ValueError, TypeError):
            return None

    creados = actualizados = 0
    for row in ws.iter_rows(min_row=2):
        if all(c.value is None for c in row):
            continue
        nombre = get(row, 'nombre')
        if not nombre:
            continue
        capacidad = cap(get(row, 'capacidad') or get(row, 'capacidad maxima'))
        tipo = _norm_tipo(get(row, 'tipo'))

        existe = db.query(salon_tabla.Salon).filter(salon_tabla.Salon.nombre == nombre).first()
        if existe:
            existe.capacidad_maxima = capacidad
            existe.tipo = tipo
            existe.esta_activo = True
            actualizados += 1
        else:
            db.add(salon_tabla.Salon(
                nombre=nombre, capacidad_maxima=capacidad, tipo=tipo, esta_activo=True,
            ))
            creados += 1

    db.commit()
    return {"creados": creados, "actualizados": actualizados}
