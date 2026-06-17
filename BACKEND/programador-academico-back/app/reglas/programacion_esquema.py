from pydantic import BaseModel
from datetime import time
from typing import Optional

class DocenteSimple(BaseModel):
    id: int
    nombre: str
    correo: str
    class Config:
        from_attributes = True

class AsignaturaSimple(BaseModel):
    id: int
    nombre: str
    nivel: int
    programa: str
    grupo: str
    horas: int
    compartida_con_id: Optional[int] = None
    class Config:
        from_attributes = True

class SalonSimple(BaseModel):
    id: int
    nombre: str
    tipo: str
    class Config:
        from_attributes = True

class ProgramacionResponse(BaseModel):
    id: int
    dia_semana: Optional[str]
    hora_inicio: Optional[time]
    hora_fin: Optional[time]
    esta_activo: bool
    grupo_letra: Optional[str] = None
    docente: Optional[DocenteSimple]
    asignatura: AsignaturaSimple
    salon: Optional[SalonSimple] = None

    class Config:
        from_attributes = True
