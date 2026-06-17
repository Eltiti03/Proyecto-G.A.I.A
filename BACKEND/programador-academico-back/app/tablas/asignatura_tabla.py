from sqlalchemy import Column, Integer, String, Boolean, UniqueConstraint
from ..conexion.database import Base

class Asignatura(Base):
    __tablename__ = "asignaturas"

    id                = Column(Integer, primary_key=True, index=True, autoincrement=True)
    nombre            = Column(String, nullable=False)
    nivel             = Column(Integer, nullable=False)
    programa          = Column(String, nullable=False)
    creditos          = Column(Integer, nullable=False)
    horas             = Column(Integer, nullable=False)
    grupo             = Column(String, nullable=False)
    docente_id        = Column(Integer, nullable=True)
    compartida_con_id = Column(Integer, nullable=True)
    esta_activo       = Column(Boolean, default=True)

    __table_args__ = (
        UniqueConstraint('nombre', 'nivel', 'grupo', 'programa', name='uq_asignatura_pensum'),
    )
