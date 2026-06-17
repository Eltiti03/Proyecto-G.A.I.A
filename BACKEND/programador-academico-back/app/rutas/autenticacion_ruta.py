from fastapi import APIRouter, Depends, File, HTTPException, UploadFile
from sqlalchemy.orm import Session
from app.filtros.seguridad import Hash, create_access_token
from ..conexion.database import get_db
from ..tablas import usuarios_tabla, docente_tabla, alumnos_tabla
from ..reglas import autenticacion_esquema
import csv, io

router = APIRouter(prefix="/auth", tags=["Autenticación"])

@router.post("/crear-usuario", summary="Crear usuario directamente (solo admin)")
def crear_usuario(request: autenticacion_esquema.CrearUsuarioRequest, db: Session = Depends(get_db)):
    existente = db.query(usuarios_tabla.Usuario).filter(usuarios_tabla.Usuario.username == request.email).first()
    if existente:
        raise HTTPException(status_code=400, detail="El usuario ya existe")
    nuevo = usuarios_tabla.Usuario(
        username=request.email,
        password=Hash.hash_password(request.password),
        rol=request.rol,
        vinculo_id=request.vinculo_id,
    )
    db.add(nuevo)
    db.commit()
    return {"mensaje": f"Usuario {request.email} creado correctamente", "rol": request.rol}

@router.patch("/configurar-password")
def configurar_password(request: autenticacion_esquema.PasswordUpdateRequest, db: Session = Depends(get_db)):
    usuario = db.query(usuarios_tabla.Usuario).filter(usuarios_tabla.Usuario.username == request.email).first()
    
    if not usuario:
        raise HTTPException(
            status_code=404, 
            detail="El correo institucional no está registrado en el sistema."
        )

    # Aquí actualizamos la contraseña
    usuario.password = Hash.hash_password(request.nueva_password)
    db.commit()
    
    return {"mensaje": "Contraseña actualizada exitosamente. Ya puedes iniciar sesión."}

@router.post("/login", response_model=autenticacion_esquema.LoginResponse)
def login(request: autenticacion_esquema.LoginRequest, db: Session = Depends(get_db)):
    usuario = db.query(usuarios_tabla.Usuario).filter(usuarios_tabla.Usuario.username == request.username).first()
    
    if not usuario:
        raise HTTPException(status_code=404, detail="Usuario no encontrado")

    # Si la contraseña está vacía en la DB, significa que no la ha creado
    if not usuario.password:
        raise HTTPException(status_code=403, detail="Debes configurar tu contraseña primero")

    if not Hash.verify_password(request.password, usuario.password):
        raise HTTPException(status_code=401, detail="Contraseña incorrecta")

    return {
        "mensaje": "Inicio de sesión exitoso",
        "username": usuario.username,
        "rol": usuario.rol,
        "vinculo_id": usuario.vinculo_id,
        "access_token": create_access_token(usuario.username),
        "token_type": "bearer",
    }
    
# Ruta para carga masiva de usuarios vía CSV
@router.post("/cargar-usuarios-csv", summary="Carga masiva de usuarios desde Excel/CSV")
async def cargar_usuarios_csv(file: UploadFile = File(...), db: Session = Depends(get_db)):

    if not file.filename.endswith('.csv'):
        raise HTTPException(status_code=400, detail="El archivo debe ser un formato .csv válido.")

    try:
        contenido = await file.read()
        
        archivo_texto = io.StringIO(contenido.decode('utf-8'))
        dict_reader = csv.DictReader(archivo_texto)
        
        encabezados_esperados = {'email', 'rol', 'vinculo_id'}
        if not encabezados_esperados.issubset(dict_reader.fieldnames):
            raise HTTPException(
                status_code=400, 
                detail=f"El CSV debe tener las columnas: {encabezados_esperados}"
            )

        contador_creados = 0
        contador_actualizados = 0

        for fila in dict_reader:
            email = fila['email'].strip()
            rol = fila['rol'].strip().lower()
            v_id_raw = fila['vinculo_id'].strip()
            v_id = int(v_id_raw) if v_id_raw else None
            
            # Si es docente, verificar que el ID exista en la tabla docentes
            if rol == "docente" and v_id:
                if not db.query(docente_tabla.Docente).filter(docente_tabla.Docente.id == v_id).first():
                    raise HTTPException(
                        status_code=400, 
                        detail=f"Error en {email}: El docente con ID {v_id} no existe."
                    )
            
            # Si es estudiante, verificar que el ID sea un programa válido
            if rol == "estudiante" and v_id:
                if not db.query(alumnos_tabla.Alumno).filter(alumnos_tabla.Alumno.id == v_id).first():
                    raise HTTPException(
                        status_code=400, 
                        detail=f"Error en {email}: El alumno con ID {v_id} no existe."
                    )
            
            # Buscar si el usuario ya existe en la tabla de credenciales
            usuario_db = db.query(usuarios_tabla.Usuario).filter(usuarios_tabla.Usuario.username == email).first()

            if not usuario_db:
                # Digitar nuevo usuario
                nuevo = usuarios_tabla.Usuario(
                    username=email,
                    password=None, 
                    rol=rol,
                    vinculo_id=v_id
                )
                db.add(nuevo)
                contador_creados += 1
            else:
                # Actualizar existente
                usuario_db.rol = rol
                usuario_db.vinculo_id = v_id
                contador_actualizados += 1

        db.commit()

        return {
            "mensaje": "Procesamiento de lista institucional completado",
            "nuevos": contador_creados,
            "actualizados": contador_actualizados,
            "estado": "Éxito"
        }

    except Exception as e:
        db.rollback()
        if isinstance(e, HTTPException):
            raise e
        raise HTTPException(status_code=500, detail=f"Error interno: {str(e)}")