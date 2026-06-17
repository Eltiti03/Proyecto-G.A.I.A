from sqlalchemy import Column, Integer, String, Boolean
from ..conexion.database import Base

class Docente(Base):
    __tablename__ = "docentes"

    id           = Column(Integer, primary_key=True, index=True, autoincrement=True)
    nombre       = Column(String, nullable=False)
    correo       = Column(String, unique=True, index=True, nullable=False)
    limite_horas = Column(Integer, nullable=True)   # None = sin límite, usa sum(asignatura.horas)
    observacion  = Column(String, nullable=True)
    esta_activo  = Column(Boolean, default=True)
