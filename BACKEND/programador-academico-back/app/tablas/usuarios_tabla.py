from sqlalchemy import Column, Integer, String, ForeignKey
from ..conexion.database import Base

class Usuario(Base):
    __tablename__ = "usuarios"

    id = Column(Integer, primary_key=True, index=True)
    username = Column(String, unique=True, index=True, nullable=False)
    password = Column(String, nullable=True) 
    rol = Column(String, nullable=False) 

    vinculo_id = Column(Integer, nullable=True)