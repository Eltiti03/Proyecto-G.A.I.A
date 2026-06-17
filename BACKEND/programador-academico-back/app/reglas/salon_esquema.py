from pydantic import BaseModel
from typing import Optional

TIPOS_SALON = {"normal", "laboratorio", "sala_compu"}


class SalonResponse(BaseModel):
    id: int
    nombre: str
    capacidad_maxima: Optional[int] = None
    tipo: str
    esta_activo: bool

    class Config:
        from_attributes = True


class SalonSimple(BaseModel):
    id: int
    nombre: str
    tipo: str

    class Config:
        from_attributes = True
