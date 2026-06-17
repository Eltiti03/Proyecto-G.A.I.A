from io import BytesIO

from fastapi import APIRouter, Depends, HTTPException
from fastapi.responses import StreamingResponse
from sqlalchemy.orm import Session
import openpyxl
from openpyxl.styles import Font, Alignment, PatternFill, Border, Side

from ..conexion.database import get_db
from ..tablas import programacion_tabla, asignatura_tabla, alumnos_tabla, asignatura_programa_tabla
from ..reglas.programacion_esquema import ProgramacionResponse

router = APIRouter(prefix="/consultas", tags=["Consultas Avanzadas"])

DIAS_GRID = ["Lunes", "Martes", "Miercoles", "Jueves", "Viernes", "Sabado"]
HORAS_GRID = [f"{h:02d}:00:00" for h in range(6, 22)]  # 06:00 .. 21:00

@router.get("/horario-docente/{docente_id}", response_model=list[ProgramacionResponse])
def obtener_horario_docente(docente_id: int, db: Session = Depends(get_db)):
    return db.query(programacion_tabla.Programacion).filter(
        programacion_tabla.Programacion.docente_id == docente_id
    ).order_by(programacion_tabla.Programacion.dia_semana, programacion_tabla.Programacion.hora_inicio).all()

@router.get("/horario-programa", response_model=list[ProgramacionResponse])
def obtener_programa_semestre(programa: str, nivel: int, grupo_letra: str, db: Session = Depends(get_db)):
    # Filtro preciso por programa vía tabla puente: una materia (normal o mixta)
    # pertenece a `programa` solo si tiene una fila en asignatura_programa con ese código.
    return db.query(programacion_tabla.Programacion).join(asignatura_tabla.Asignatura).join(
        asignatura_programa_tabla.AsignaturaPrograma,
        asignatura_programa_tabla.AsignaturaPrograma.asignatura_id == asignatura_tabla.Asignatura.id,
    ).filter(
        asignatura_programa_tabla.AsignaturaPrograma.programa_codigo == programa,
        asignatura_tabla.Asignatura.nivel == nivel,
        asignatura_tabla.Asignatura.grupo == grupo_letra,
        programacion_tabla.Programacion.grupo_letra == grupo_letra,
        programacion_tabla.Programacion.esta_activo == True,
    ).all()

@router.get("/horario-programa-excel")
def exportar_horario_programa_excel(programa: str, nivel: int, grupo_letra: str, db: Session = Depends(get_db)):
    """Grid del horario (filas=horas, columnas=días) como .xlsx. Misma data que la
    vista de calendario para ese programa/semestre/grupo."""
    progs = db.query(programacion_tabla.Programacion).join(asignatura_tabla.Asignatura).join(
        asignatura_programa_tabla.AsignaturaPrograma,
        asignatura_programa_tabla.AsignaturaPrograma.asignatura_id == asignatura_tabla.Asignatura.id,
    ).filter(
        asignatura_programa_tabla.AsignaturaPrograma.programa_codigo == programa,
        asignatura_tabla.Asignatura.nivel == nivel,
        asignatura_tabla.Asignatura.grupo == grupo_letra,
        programacion_tabla.Programacion.grupo_letra == grupo_letra,
        programacion_tabla.Programacion.esta_activo == True,
        programacion_tabla.Programacion.dia_semana.isnot(None),
        programacion_tabla.Programacion.hora_inicio.isnot(None),
    ).all()

    # (dia, hora_inicio "HH:MM:SS") -> lista de textos de celda
    celdas: dict = {}
    for p in progs:
        clave = (p.dia_semana, p.hora_inicio.strftime("%H:%M:%S"))
        partes = [f"{p.asignatura.grupo} - {p.asignatura.nombre}"]
        partes.append(f"Prof. {p.docente.nombre}" if p.docente else "Sin docente")
        if p.salon:
            partes.append(p.salon.nombre)
        celdas.setdefault(clave, []).append("\n".join(partes))

    wb = openpyxl.Workbook()
    ws = wb.active
    ws.title = f"Sem {nivel}{grupo_letra}"

    thin = Side(style="thin", color="999999")
    borde = Border(left=thin, right=thin, top=thin, bottom=thin)
    head_fill = PatternFill("solid", fgColor="111111")
    head_font = Font(bold=True, color="FFFFFF", size=11)
    center = Alignment(horizontal="center", vertical="center", wrap_text=True)

    encabezados = ["HORA"] + [d.upper() for d in DIAS_GRID]
    ws.append(encabezados)
    for c in ws[1]:
        c.fill = head_fill; c.font = head_font; c.alignment = center; c.border = borde

    for i, hora in enumerate(HORAS_GRID[:-1]):
        ini = f"{int(hora[:2])}:00"
        fin = f"{int(HORAS_GRID[i+1][:2])}:00"
        fila = [f"{ini} - {fin}"]
        for dia in DIAS_GRID:
            fila.append("\n".join(celdas.get((dia, hora), [])))
        ws.append(fila)
        for c in ws[ws.max_row]:
            c.alignment = center; c.border = borde
        ws[f"A{ws.max_row}"].font = Font(bold=True, size=10)
        ws.row_dimensions[ws.max_row].height = 42

    ws.column_dimensions["A"].width = 14
    for col in "BCDEFG":
        ws.column_dimensions[col].width = 26
    ws.freeze_panes = "B2"

    buf = BytesIO()
    wb.save(buf)
    buf.seek(0)
    nombre = f"horario-{programa}-sem{nivel}{grupo_letra}.xlsx"
    return StreamingResponse(
        buf,
        media_type="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        headers={"Content-Disposition": f'attachment; filename="{nombre}"'},
    )


@router.get("/mi-horario/{alumno_id}", response_model=list[ProgramacionResponse])
def obtener_programacion_estudiante(alumno_id: int, db: Session = Depends(get_db)):
    alumno = db.query(alumnos_tabla.Alumno).filter(alumnos_tabla.Alumno.id == alumno_id).first()
    if not alumno:
        raise HTTPException(status_code=404, detail="Alumno no encontrado")
    return db.query(programacion_tabla.Programacion).all()
