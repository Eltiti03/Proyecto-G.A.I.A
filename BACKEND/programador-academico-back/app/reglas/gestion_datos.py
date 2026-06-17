import re
from fastapi import HTTPException
from sqlalchemy.orm import Session
from datetime import time
from ..tablas import programacion_tabla

# Esta función servirá para CUALQUIER campo que solo deba tener letras
def validar_solo_letras(texto: str, nombre_campo: str):
    if not re.match(r'^[a-zA-ZáéíóúÁÉÍÓÚñÑ\s]+$', texto):
        raise HTTPException(
            status_code=400, 
            detail=f"El campo '{nombre_campo}' no puede contener números ni caracteres especiales"
        )
    return True

# Esta servirá para validar correos institucionales en cualquier módulo
def validar_correo_institucional(correo: str):
    if not correo.endswith("@unilibre.edu.co"):
        raise HTTPException(
            status_code=400, 
            detail="El correo debe ser institucional (@unilibre.edu.co)"
        )
    return True

# Verifica que el texto contenga únicamente números del 0 al 9
def validar_solo_numeros(valor: str, nombre_campo: str):
    if not valor.isdigit():
        raise HTTPException(
            status_code=400, 
            detail=f"El campo '{nombre_campo}' debe contener solo números, sin letras, ni espacios, ni caracteres especiales."
        )
    return True

# Verifica que el documento de identidad sea unico en la base de datos
def validar_unicidad(db: Session, modelo, campo, valor: str, nombre_campo: str, exclude_id: int = None):
    query = db.query(modelo).filter(getattr(modelo, campo) == valor)
    
    if exclude_id:
        query = query.filter(modelo.id != exclude_id)
        
    existe = query.first()
    
    if existe:
        raise HTTPException(
            status_code=400, 
            detail=f"El {nombre_campo} '{valor}' ya está registrado en el sistema."
        )
    return True

# Valida que un número esté dentro de un rango permitido
def validar_rango_numero(valor: int, minimo: int, maximo: int, nombre_campo: str):
    if valor < minimo or valor > maximo:
        raise HTTPException(
            status_code=400,
            detail=f"El campo '{nombre_campo}' debe estar entre {minimo} y {maximo}. (Recibido: {valor})"
        )
    return True

# Validar que existe el correo institucional en la base de datos
def validar_existencia_institucional(correo: str, db: Session):
    #Validacion de formato de correo unilibrista
    if not correo.endswith("@unilibre.edu.co"):
        raise HTTPException(status_code=400, detail="Debe ser un correo institucional.")

    #Espacio reservado para futuro integracion de base de datos de correos institucionales oficiales
    
    
    return True

def validar_conflicto_horario(db, dia, h_inicio, h_fin, docente_id=None, exclude_id=None):
    hi_val = h_inicio.value if hasattr(h_inicio, 'value') else h_inicio
    hf_val = h_fin.value if hasattr(h_fin, 'value') else h_fin
    dia_val = dia.value if hasattr(dia, 'value') else dia

    if hi_val >= hf_val:
        raise HTTPException(
            status_code=400,
            detail="La hora de inicio debe ser menor a la hora de fin."
        )

    if docente_id:
        query = db.query(programacion_tabla.Programacion).filter(
            programacion_tabla.Programacion.dia_semana == dia_val,
            programacion_tabla.Programacion.hora_inicio < hf_val,
            programacion_tabla.Programacion.hora_fin > hi_val,
            programacion_tabla.Programacion.docente_id == docente_id,
        )
        if exclude_id:
            query = query.filter(programacion_tabla.Programacion.id != exclude_id)
        if query.first():
            raise HTTPException(
                status_code=400,
                detail="Conflicto de horario: el docente ya tiene una clase en ese bloque."
            )