import re
import unicodedata
from io import BytesIO
from typing import Any

from fastapi import APIRouter, Depends, HTTPException, UploadFile, File
from fastapi.responses import StreamingResponse
from sqlalchemy.orm import Session

import openpyxl

from ..conexion.database import get_db
from ..tablas import docente_tabla, asignatura_tabla, grupo_semestre_tabla
from ..reglas.grupos import ensure_grupo
from ..reglas.programas import ensure_programa
from ..reglas.asignatura_programas import backfill_programas

router = APIRouter(prefix="/pensum", tags=["pensum"])

COLUMNAS_REQUERIDAS = {
    "programa", "nivel", "asignatura", "creditos", "horas",
    "dedicacion", "docente", "grupo", "correo", "observacion"
}


def _norm_col(s: str) -> str:
    """Lowercase + strip accents for case-insensitive column matching."""
    sin_tildes = ''.join(
        c for c in unicodedata.normalize('NFD', s)
        if unicodedata.category(c) != 'Mn'
    )
    return sin_tildes.strip().lower()


def _normalizar_programa(valor: str) -> str:
    sin_tildes = ''.join(
        c for c in unicodedata.normalize('NFD', valor)
        if unicodedata.category(c) != 'Mn'
    )
    return sin_tildes.strip().lower()


def _normalizar_grupo(grupo_raw: str, programa: str) -> str:
    """Strip trailing ' - <sufijo>' del grupo: 'A - SIST' → 'A', 'B - CONT' → 'B'.
    Generalizado para cualquier programa (no solo SIST/IND)."""
    return re.sub(
        r'\s*-\s*[A-Za-zÁÉÍÓÚáéíóúñÑ.]+\s*$',
        '', grupo_raw.strip()
    ).strip()


def _validar_correo(correo: str) -> bool:
    return bool(re.match(r'^[^@\s]+@[^@\s]+\.[^@\s]+$', correo))


def _to_int(val: Any, nombre: str, fila: int, errores: list) -> int | None:
    try:
        v = int(float(str(val).strip()))
        if v <= 0:
            raise ValueError
        return v
    except (ValueError, TypeError):
        errores.append({"fila": fila, "razon": f"'{nombre}' debe ser número mayor a 0 (recibido: '{val}')"})
        return None


def _parse_int_optional(val: Any) -> int | None:
    try:
        v = int(float(str(val).strip()))
        return v if v > 0 else None
    except (ValueError, TypeError):
        return None


def _seed_grupos_post_upload(db: Session):
    """Create/update grupos_semestre from current asignaturas after a pensum upload."""
    from sqlalchemy import text
    combos = db.execute(text(
        "SELECT DISTINCT programa, nivel, grupo FROM asignaturas "
        "WHERE esta_activo = TRUE AND programa != 'mixto'"
    )).fetchall()

    for programa, nivel, grupo in combos:
        existing = db.query(grupo_semestre_tabla.GrupoSemestre).filter_by(
            programa=programa, nivel=nivel, letra=grupo
        ).first()
        if not existing:
            jornada = 'nocturna' if (
                grupo.upper() == 'N' or
                grupo.upper().startswith('N-') or
                grupo.upper().startswith('N ')
            ) else 'diurna'
            g = grupo_semestre_tabla.GrupoSemestre(
                programa=programa, nivel=nivel, letra=grupo, jornada=jornada
            )
            db.add(g)


@router.get("/plantilla")
def descargar_plantilla():
    """Excel vacío con los encabezados que el upload de pensum espera. La persona
    llena las filas debajo y sube el archivo en 'Subir datos de pensum'."""
    columnas = [
        "programa", "nivel", "asignatura", "grupo", "creditos", "horas",
        "dedicacion", "docente", "correo", "horas asignadas", "observacion",
    ]
    ejemplo = [
        "sistemas", 1, "Cálculo Diferencial", "A", 3, 4,
        "TC", "Juan Pérez", "juan.perez@unilibre.edu.co", 40, "",
    ]
    wb = openpyxl.Workbook()
    ws = wb.active
    ws.title = "Pensum"
    ws.append(columnas)
    ws.append(ejemplo)
    for i, col in enumerate(columnas, start=1):
        ws.column_dimensions[openpyxl.utils.get_column_letter(i)].width = max(12, len(col) + 2)

    buf = BytesIO()
    wb.save(buf)
    buf.seek(0)
    return StreamingResponse(
        buf,
        media_type="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        headers={"Content-Disposition": 'attachment; filename="plantilla-pensum.xlsx"'},
    )


@router.post("/upload-pensum")
async def upload_pensum(file: UploadFile = File(...), db: Session = Depends(get_db)):
    if not file.filename.endswith('.xlsx'):
        raise HTTPException(status_code=400, detail="Solo se aceptan archivos .xlsx")

    contenido = await file.read()
    wb = openpyxl.load_workbook(BytesIO(contenido), data_only=True)

    # Find first sheet whose row 1 contains all required columns
    ws = None
    for sheet in wb.worksheets:
        enc_raw = [str(cell.value).strip() if cell.value else '' for cell in next(sheet.iter_rows(min_row=1, max_row=1))]
        enc = [_norm_col(h) for h in enc_raw]
        if not (COLUMNAS_REQUERIDAS - set(enc)):
            ws = sheet
            encabezados = enc
            break

    if ws is None:
        hojas = ', '.join(f"'{s.title}'" for s in wb.worksheets)
        raise HTTPException(
            status_code=400,
            detail=f"Ninguna hoja tiene las columnas requeridas. Hojas en el archivo: {hojas}. Columnas requeridas: {', '.join(sorted(COLUMNAS_REQUERIDAS))}"
        )

    col_idx = {name: idx for idx, name in enumerate(encabezados)}

    def get(row, col_name):
        if col_name not in col_idx:
            return ''
        v = row[col_idx[col_name]].value
        return str(v).strip() if v is not None else ''

    # Pre-scan: build docente registry (correo → data)
    docente_registry: dict[str, dict] = {}
    for row in ws.iter_rows(min_row=2):
        if all(cell.value is None for cell in row):
            continue
        correo = get(row, 'correo')
        if not correo or correo in docente_registry:
            continue
        docente_registry[correo] = {
            'nombre':       get(row, 'docente'),
            'observacion':  get(row, 'observacion'),
            'limite_horas': _parse_int_optional(get(row, 'horas asignadas')),
        }

    nombre_a_correo: dict[str, str] = {}
    for correo_key, data in docente_registry.items():
        if data['nombre']:
            key = data['nombre'].strip().lower()
            if key not in nombre_a_correo:
                nombre_a_correo[key] = correo_key

    docentes_en_db: dict[str, docente_tabla.Docente] = {
        d.correo: d
        for d in db.query(docente_tabla.Docente).filter(docente_tabla.Docente.esta_activo == True).all()
    }

    errores = []
    advertencias = []
    vistos: set = set()
    filas_validas = []
    campos_por_grupo: dict = {}
    programas_nombres: dict = {}   # codigo → nombre visible

    for fila_num, row in enumerate(ws.iter_rows(min_row=2), start=2):
        if all(cell.value is None for cell in row):
            continue

        programa_raw   = get(row, 'programa')
        nombre_asig    = get(row, 'asignatura')
        grupo_raw      = get(row, 'grupo')
        docente_nombre = get(row, 'docente')
        correo         = get(row, 'correo')
        observacion    = get(row, 'observacion')

        if not correo and docente_nombre:
            correo = nombre_a_correo.get(docente_nombre.strip().lower(), '')
        if correo and not docente_nombre and correo in docente_registry:
            docente_nombre = docente_registry[correo]['nombre']

        if not programa_raw:
            continue  # blank / separator row

        programa_norm = _normalizar_programa(programa_raw)
        if not programa_norm:
            continue  # programa vacío tras normalizar → fila separadora
        # Nombre visible (mayúscula inicial por palabra), primera vez que se ve el codigo
        programas_nombres.setdefault(
            programa_norm, ' '.join(w.capitalize() for w in programa_raw.strip().split())
        )

        if correo and not _validar_correo(correo):
            errores.append({"fila": fila_num, "razon": f"Correo con formato inválido: '{correo}'"})
            continue

        nivel = _to_int(get(row, 'nivel'), 'nivel', fila_num, errores)
        if nivel is None:
            continue

        # Normalize grupo: strip program suffix
        grupo = _normalizar_grupo(grupo_raw, programa_norm)

        clave_grupo  = (nombre_asig, nivel, grupo)
        creditos_raw = _parse_int_optional(get(row, 'creditos'))
        horas_raw    = _parse_int_optional(get(row, 'horas'))

        if creditos_raw is None or horas_raw is None:
            if clave_grupo in campos_por_grupo:
                heredados = campos_por_grupo[clave_grupo]
                creditos  = creditos_raw if creditos_raw is not None else heredados['creditos']
                horas     = horas_raw    if horas_raw    is not None else heredados['horas']
            else:
                if creditos_raw is None:
                    errores.append({"fila": fila_num, "razon": f"'creditos' debe ser número mayor a 0 (recibido: '{get(row, 'creditos')}')"})
                if horas_raw is None:
                    errores.append({"fila": fila_num, "razon": f"'horas' debe ser número mayor a 0 (recibido: '{get(row, 'horas')}')"})
                continue
        else:
            creditos = creditos_raw
            horas    = horas_raw

        if clave_grupo not in campos_por_grupo:
            campos_por_grupo[clave_grupo] = {'creditos': creditos, 'horas': horas}

        docente_data: dict | None = None
        if correo:
            if correo in docente_registry:
                d = docente_registry[correo]
                nombre_row = docente_nombre or d['nombre']
                obs_row    = observacion or d['observacion']
                limite     = _parse_int_optional(get(row, 'horas asignadas')) or d['limite_horas']
                docente_data = {'nombre': nombre_row, 'observacion': obs_row, 'limite_horas': limite}
            elif correo in docentes_en_db:
                d_db = docentes_en_db[correo]
                docente_data = {
                    'nombre':       docente_nombre or d_db.nombre,
                    'observacion':  observacion or d_db.observacion,
                    'limite_horas': _parse_int_optional(get(row, 'horas asignadas')) or d_db.limite_horas,
                }

        clave_dup = (nombre_asig, nivel, grupo, correo, programa_norm)
        if clave_dup in vistos:
            advertencias.append({"fila": fila_num, "razon": "Fila duplicada (asignatura+grupo+correo) — ignorada"})
            continue
        vistos.add(clave_dup)

        filas_validas.append({
            "fila_num":      fila_num,
            "programa_asig": programa_norm,
            "nombre_asig":   nombre_asig,
            "nivel":         nivel,
            "creditos":      creditos,
            "horas":         horas,
            "grupo":         grupo,
            "correo":        correo,
            "docente_data":  docente_data,
        })

    if errores:
        return {"procesadas": 0, "advertencias": advertencias, "errores": errores}

    correos_en_excel:   set = set()
    grupos_en_excel:    set = set()
    correos_procesados: set = set()

    # Pasada 1: docentes
    for dato in filas_validas:
        if dato['correo']:
            correos_en_excel.add(dato['correo'])
            if dato['correo'] not in correos_procesados:
                correos_procesados.add(dato['correo'])
                dd = dato['docente_data'] or {}
                docente = db.query(docente_tabla.Docente).filter(
                    docente_tabla.Docente.correo == dato['correo']
                ).first()
                if docente:
                    docente.nombre      = dd.get('nombre') or docente.nombre
                    docente.observacion = dd.get('observacion') or docente.observacion
                    if dd.get('limite_horas') is not None:
                        docente.limite_horas = dd['limite_horas']
                    docente.esta_activo = True
                else:
                    docente = docente_tabla.Docente(
                        nombre=dd.get('nombre') or 'Sin nombre',
                        correo=dato['correo'],
                        limite_horas=dd.get('limite_horas'),
                        observacion=dd.get('observacion'),
                        esta_activo=True,
                    )
                    db.add(docente)

    db.flush()

    correo_a_id: dict = {
        d.correo: d.id
        for d in db.query(docente_tabla.Docente).filter(
            docente_tabla.Docente.correo.in_(correos_en_excel)
        ).all()
    } if correos_en_excel else {}

    # Auto-crear los programas que aparezcan en el pensum (con su nombre/color)
    for codigo, nombre in programas_nombres.items():
        ensure_programa(db, codigo, nombre)

    # Pasada 2: asignaturas — each (nombre, nivel, grupo, programa) is an independent record
    asig_en_sesion: dict = {}  # (nombre, nivel, grupo, programa) → Asignatura

    for dato in filas_validas:
        clave = (dato['nombre_asig'], dato['nivel'], dato['grupo'], dato['programa_asig'])
        grupos_en_excel.add((dato['nombre_asig'], dato['nivel'], dato['grupo']))

        doc_id = correo_a_id.get(dato['correo']) if dato['correo'] else None

        if clave in asig_en_sesion:
            asig = asig_en_sesion[clave]
            asig.creditos    = dato['creditos']
            asig.horas       = dato['horas']
            asig.esta_activo = True
            if doc_id and not asig.docente_id:
                asig.docente_id = doc_id
        else:
            asig = db.query(asignatura_tabla.Asignatura).filter(
                asignatura_tabla.Asignatura.nombre   == dato['nombre_asig'],
                asignatura_tabla.Asignatura.nivel    == dato['nivel'],
                asignatura_tabla.Asignatura.grupo    == dato['grupo'],
                asignatura_tabla.Asignatura.programa == dato['programa_asig'],
            ).first()

            if asig:
                asig.creditos    = dato['creditos']
                asig.horas       = dato['horas']
                asig.esta_activo = True
                if doc_id:
                    asig.docente_id = doc_id
            else:
                asig = asignatura_tabla.Asignatura(
                    nombre=dato['nombre_asig'],
                    nivel=dato['nivel'],
                    programa=dato['programa_asig'],
                    creditos=dato['creditos'],
                    horas=dato['horas'],
                    grupo=dato['grupo'],
                    docente_id=doc_id,
                    esta_activo=True,
                )
                db.add(asig)
            asig_en_sesion[clave] = asig

        if dato['programa_asig'] != 'mixto':
            ensure_grupo(db, dato['programa_asig'], dato['nivel'], dato['grupo'])

    db.flush()

    # Soft-delete acotado a los programas de ESTE Excel. Otros programas (otros Excel)
    # quedan intactos → subir un Excel por programa acumula en vez de borrar.
    programas_en_excel = set(programas_nombres)
    if programas_en_excel:
        for a in db.query(asignatura_tabla.Asignatura).filter(
            asignatura_tabla.Asignatura.programa.in_(programas_en_excel)
        ).all():
            if (a.nombre, a.nivel, a.grupo) not in grupos_en_excel:
                a.esta_activo = False

    # 'mixto' obsoletos, superseded por los registros por-programa de este upload
    for a in db.query(asignatura_tabla.Asignatura).filter(
        asignatura_tabla.Asignatura.programa == 'mixto'
    ).all():
        if (a.nombre, a.nivel, a.grupo) in grupos_en_excel:
            a.esta_activo = False

    db.flush()

    # Docente se desactiva solo si queda SIN asignaturas activas en CUALQUIER programa.
    # Profe que da en otro programa (no re-subido) conserva materias activas → sigue activo.
    # Así un mismo profe en Excel A y B suma materias en vez de pisarse.
    con_carga = {
        r[0] for r in db.query(asignatura_tabla.Asignatura.docente_id).filter(
            asignatura_tabla.Asignatura.esta_activo == True,
            asignatura_tabla.Asignatura.docente_id.isnot(None),
        ).distinct().all()
    }
    q = db.query(docente_tabla.Docente).filter(docente_tabla.Docente.esta_activo == True)
    if con_carga:
        q = q.filter(docente_tabla.Docente.id.notin_(con_carga))
    q.update({"esta_activo": False}, synchronize_session=False)

    # Auto-seed grupos_semestre from updated asignaturas
    _seed_grupos_post_upload(db)

    # Poblar la tabla puente asignatura_programa para las materias nuevas. Sin esto,
    # /consultas/horario-programa (INNER JOIN al puente) no muestra sus programaciones.
    backfill_programas(db)

    db.commit()

    return {
        "procesadas": len(filas_validas),
        "advertencias": advertencias,
        "errores": [],
    }
