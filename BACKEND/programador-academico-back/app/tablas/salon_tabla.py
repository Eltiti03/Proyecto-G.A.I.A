from sqlalchemy import Column, Integer, String, Boolean
from ..conexion.database import Base


class Salon(Base):
    __tablename__ = "salones"

    id               = Column(Integer, primary_key=True, index=True, autoincrement=True)
    nombre           = Column(String, nullable=False)
    capacidad_maxima = Column(Integer, nullable=True)
    tipo             = Column(String, nullable=False, default="sala_compu")  # normal | laboratorio | sala_compu
    esta_activo      = Column(Boolean, default=True)
