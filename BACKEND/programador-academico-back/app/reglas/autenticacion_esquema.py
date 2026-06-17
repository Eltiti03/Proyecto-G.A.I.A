from typing import Optional
from pydantic import BaseModel

class LoginRequest(BaseModel):
    username: str
    password: str

class LoginResponse(BaseModel):
    mensaje: str
    username: str
    rol: str
    vinculo_id: int | None
    access_token: str
    token_type: str = "bearer"
    
class PasswordUpdateRequest(BaseModel):
    email: str
    nueva_password: str

class CrearUsuarioRequest(BaseModel):
    email: str
    password: str
    rol: str = "admin"
    vinculo_id: Optional[int] = None