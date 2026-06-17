from sqlalchemy import Column, ForeignKey, Integer, String, Time, Boolean
from sqlalchemy.orm import relationship
from ..conexion.database import Base

class Programacion(Base):
    __tablename__ = "programaciones"

    id            = Column(Integer, primary_key=True, index=True, autoincrement=True)
    asignatura_id = Column(Integer, ForeignKey("asignaturas.id"), nullable=False)
    docente_id    = Column(Integer, ForeignKey("docentes.id"), nullable=True)
    dia_semana    = Column(String, nullable=True)
    hora_inicio   = Column(Time, nullable=True)
    hora_fin      = Column(Time, nullable=True)
    esta_activo   = Column(Boolean, default=True)
    grupo_letra   = Column(String, nullable=True)
    salon_id      = Column(Integer, ForeignKey("salones.id"), nullable=True)

    asignatura = relationship("Asignatura")
    docente    = relationship("Docente")
    salon      = relationship("Salon")
