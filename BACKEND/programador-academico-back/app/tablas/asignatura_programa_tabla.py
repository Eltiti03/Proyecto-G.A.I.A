from sqlalchemy import Column, Integer, String, UniqueConstraint
from ..conexion.database import Base


class AsignaturaPrograma(Base):
    __tablename__ = "asignatura_programa"

    id              = Column(Integer, primary_key=True, index=True, autoincrement=True)
    asignatura_id   = Column(Integer, nullable=False, index=True)
    programa_codigo = Column(String, nullable=False)

    __table_args__ = (
        UniqueConstraint('asignatura_id', 'programa_codigo', name='uq_asignatura_programa'),
    )
