from sqlalchemy import Column, Integer, String
from ..conexion.database import Base

class ConfiguracionIA(Base):
    """Configuración editable de la IA (1 sola fila, id=1). El default vive en código
    (config_ia_default.py); esta tabla guarda lo que el coordinador edita desde Opciones."""
    __tablename__ = "configuracion_ia"

    id          = Column(Integer, primary_key=True, index=True)
    prompt_base = Column(String, nullable=False)   # guía editable que la IA lee siempre
    claves      = Column(String, nullable=False)   # JSON: lista de reglas duras activas
