from pydantic import BaseModel

class GrupoSemestreResponse(BaseModel):
    id: int
    programa: str
    nivel: int
    letra: str
    jornada: str

    class Config:
        from_attributes = True
