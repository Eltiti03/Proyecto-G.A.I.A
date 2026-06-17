from sqlalchemy import Column, Integer, String, Boolean
from ..conexion.database import Base


class Programa(Base):
    __tablename__ = "programas"

    id          = Column(Integer, primary_key=True, index=True, autoincrement=True)
    codigo      = Column(String, nullable=False, unique=True)   # slug estable, clave referenciada
    nombre      = Column(String, nullable=False)
    color       = Column(String, nullable=False)
    orden       = Column(Integer, nullable=False, default=0)
    esta_activo = Column(Boolean, default=True)
