from fastapi import APIRouter, Depends, File, HTTPException, UploadFile
from sqlalchemy.orm import Session
from ..conexion.database import get_db
from ..tablas import alumnos_tabla, programa_tabla
import csv
import io

router = APIRouter(
    prefix="/alumnos", 
    tags=["Administración de Alumnos"],
)

@router.post("/cargar-alumnos-csv")
async def cargar_alumnos_csv(file: UploadFile = File(...), db: Session = Depends(get_db)):
    if not file.filename.endswith('.csv'):
        raise HTTPException(status_code=400, detail="Formato inválido. Use .csv")

    creados = 0
    actualizados = 0

    try:
        contenido = await file.read()
        dict_reader = csv.DictReader(io.StringIO(contenido.decode('utf-8')))
        
        for fila in dict_reader:
            alumno_id = int(fila['id'].strip())
            p_id = int(fila['programa_id'].strip())
            
            # Verificamos que el programa exista para no romper la llave foránea
            programa_existe = db.query(programa_tabla.Programa).filter(programa_tabla.Programa.id == p_id).first()
            if not programa_existe:
                raise HTTPException(
                    status_code=400, 
                    detail=f"El programa con ID {p_id} no existe. Créalo antes de cargar alumnos."
                ) 

            alumno_db = db.query(alumnos_tabla.Alumno).filter(alumnos_tabla.Alumno.id == alumno_id).first()
            
            if not alumno_db:
                # Crear nuevo alumno
                nuevo_alumno = alumnos_tabla.Alumno(
                    id=alumno_id,
                    nombre=fila['nombre'].strip(),
                    apellido=fila['apellido'].strip(),
                    semestre=int(fila['semestre'].strip()),
                    programa_id=p_id
                )
                db.add(nuevo_alumno)
                creados += 1
            else:
                # Actualizar alumno existente
                alumno_db.nombre = fila['nombre'].strip() 
                alumno_db.apellido = fila['apellido'].strip()
                alumno_db.semestre = int(fila['semestre'].strip())
                alumno_db.programa_id = p_id
                actualizados += 1
                
        db.commit()
        return {
            "mensaje": "Sincronización de alumnos completada",
            "registros_nuevos": creados,
            "registros_actualizados": actualizados
        }

    except Exception as e:
        db.rollback()
        raise HTTPException(status_code=500, detail=f"Error al procesar el archivo: {str(e)}")