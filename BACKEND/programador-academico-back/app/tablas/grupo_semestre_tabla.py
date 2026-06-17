from sqlalchemy import Column, Integer, String, UniqueConstraint
from ..conexion.database import Base

class GrupoSemestre(Base):
    __tablename__ = "grupos_semestre"

    id       = Column(Integer, primary_key=True, index=True, autoincrement=True)
    programa = Column(String, nullable=False)
    nivel    = Column(Integer, nullable=False)
    letra    = Column(String, nullable=False)
    jornada  = Column(String, nullable=False, default='diurna')  # 'diurna' | 'nocturna'

    __table_args__ = (
        UniqueConstraint('programa', 'nivel', 'letra', name='uq_grupo_semestre'),
    )
