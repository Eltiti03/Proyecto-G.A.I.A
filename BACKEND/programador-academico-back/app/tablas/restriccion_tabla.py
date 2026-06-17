from sqlalchemy import Column, Integer, String, Boolean
from ..conexion.database import Base

class Restriccion(Base):
    __tablename__ = "restricciones"

    id          = Column(Integer, primary_key=True, index=True, autoincrement=True)
    texto       = Column(String, nullable=False)
    clave       = Column(String, nullable=True)   # legacy machine key; null = prompt-only
    forma       = Column(String, nullable=True)   # JSON compilado (texto); null = restricción blanda
    resumen     = Column(String, nullable=True)   # read-back legible en español
    origen      = Column(String, nullable=False, default='coordinador')  # coordinador|adhoc|default
    esta_activo = Column(Boolean, default=True)
