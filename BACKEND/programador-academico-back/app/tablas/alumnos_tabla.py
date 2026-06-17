from sqlalchemy import Column, Integer, String, ForeignKey
from ..conexion.database import Base

class Alumno(Base):
    __tablename__ = "alumnos"

    id = Column(Integer, primary_key=True, index=True)
    nombre = Column(String, nullable=False)
    apellido = Column(String, nullable=False)
    semestre = Column(Integer, nullable=False)
    
    # Relación con programa académico
    programa_id = Column(Integer, ForeignKey("programas.id"), nullable=False)