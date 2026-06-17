import time
from fastapi import FastAPI, Request, Depends
from fastapi.responses import JSONResponse
from sqlalchemy.exc import IntegrityError
from sqlalchemy import text
from .conexion.database import engine, Base, SessionLocal
from .rutas import (
    docente_ruta, programa_ruta, asignatura_ruta,
    autenticacion_ruta, programacion_ruta, consultas_ruta,
    alumnos_ruta, ia_ruta, pensum_ruta, email_ruta, grupo_semestre_ruta,
    restriccion_ruta, config_ia_ruta, salon_ruta,
)
from .filtros.seguridad import get_current_user
from fastapi.middleware.cors import CORSMiddleware

print("Esperando a que la base de datos esté lista...")
time.sleep(5)
print("¡Intentando conectar ahora!")

Base.metadata.create_all(bind=engine)


def _normalizar_grupo_letra(grupo_raw: str) -> str:
    """Strips program suffixes from grupo field: 'A - SIST' → 'A', 'N - SIST' → 'N'."""
    import re
    return re.sub(r'\s*-\s*(SIST|IND|SIS|INDUSTRIAL|SISTEMAS)\s*$', '', grupo_raw.strip(), flags=re.IGNORECASE).strip()


def _migrate():
    """Run DB migrations for the new grupo_letra architecture."""
    with engine.connect() as conn:
        try:
            # 1. Add grupo_letra to programaciones
            conn.execute(text(
                "ALTER TABLE programaciones ADD COLUMN IF NOT EXISTS grupo_letra VARCHAR"
            ))

            # 2. Migrate programaciones: grupo_semestral_id → grupo_letra via grupos_semestre.letra
            conn.execute(text("""
                UPDATE programaciones p
                SET grupo_letra = g.letra
                FROM grupos_semestre g
                WHERE p.grupo_semestral_id = g.id
                  AND p.grupo_letra IS NULL
            """))

            # 3. Add jornada to grupos_semestre
            conn.execute(text(
                "ALTER TABLE grupos_semestre ADD COLUMN IF NOT EXISTS jornada VARCHAR DEFAULT 'diurna'"
            ))

            # 4. Infer jornada from letra (N = nocturna)
            conn.execute(text("""
                UPDATE grupos_semestre
                SET jornada = 'nocturna'
                WHERE (letra = 'N' OR letra LIKE 'N-%' OR letra LIKE 'N %')
                  AND jornada = 'diurna'
            """))

            # 5. Normalize asignatura.grupo: strip ' - SIST' and similar suffixes
            conn.execute(text(r"""
                UPDATE asignaturas
                SET grupo = TRIM(REGEXP_REPLACE(grupo, '\s*-\s*(SIST|IND|SIS|INDUSTRIAL|SISTEMAS)\s*$', '', 'i'))
                WHERE grupo ~* '\s*-\s*(SIST|IND|SIS|INDUSTRIAL|SISTEMAS)\s*$'
            """))

            # 6. Drop old grupo_semestral_id column from asignaturas
            conn.execute(text(
                "ALTER TABLE asignaturas DROP COLUMN IF EXISTS grupo_semestral_id"
            ))

            # 7. Drop old grupo_semestral_id column from programaciones (replaced by grupo_letra)
            conn.execute(text(
                "ALTER TABLE programaciones DROP COLUMN IF EXISTS grupo_semestral_id"
            ))

            # 8. Replace uniqueness constraint on asignaturas
            conn.execute(text(
                "ALTER TABLE asignaturas DROP CONSTRAINT IF EXISTS uq_asignatura_pensum"
            ))
            conn.execute(text(
                "ALTER TABLE asignaturas ADD CONSTRAINT uq_asignatura_pensum "
                "UNIQUE (nombre, nivel, grupo, programa)"
            ))

            # 9. Add compartida_con_id for linked shared subjects
            conn.execute(text(
                "ALTER TABLE asignaturas ADD COLUMN IF NOT EXISTS compartida_con_id INTEGER"
            ))

            # 10. Restricciones inteligentes: forma compilada + read-back + origen
            conn.execute(text(
                "ALTER TABLE restricciones ADD COLUMN IF NOT EXISTS forma VARCHAR"
            ))
            conn.execute(text(
                "ALTER TABLE restricciones ADD COLUMN IF NOT EXISTS resumen VARCHAR"
            ))
            conn.execute(text(
                "ALTER TABLE restricciones ADD COLUMN IF NOT EXISTS origen VARCHAR DEFAULT 'coordinador'"
            ))
            # Backfill: las 5 claves estructurales existentes pasan a forma {"tipo": clave};
            # su resumen es el texto actual; su origen es 'default' (vienen del seed).
            conn.execute(text("""
                UPDATE restricciones
                SET forma = '{"tipo": "' || clave || '"}',
                    resumen = texto,
                    origen = 'default'
                WHERE clave IS NOT NULL AND forma IS NULL
            """))
            # Las blandas existentes (clave NULL) llevan resumen = texto, origen 'default'
            conn.execute(text("""
                UPDATE restricciones
                SET resumen = texto, origen = 'default'
                WHERE resumen IS NULL
            """))

            # 11. Programas dinámicos: nuevas columnas codigo/color/orden/esta_activo
            conn.execute(text(
                "ALTER TABLE programas ADD COLUMN IF NOT EXISTS codigo VARCHAR"
            ))
            conn.execute(text(
                "ALTER TABLE programas ADD COLUMN IF NOT EXISTS color VARCHAR"
            ))
            conn.execute(text(
                "ALTER TABLE programas ADD COLUMN IF NOT EXISTS orden INTEGER DEFAULT 0"
            ))
            conn.execute(text(
                "ALTER TABLE programas ADD COLUMN IF NOT EXISTS esta_activo BOOLEAN DEFAULT TRUE"
            ))
            # La vieja columna 'facultad' era NOT NULL; ya no se usa → permitir NULL
            conn.execute(text(
                "ALTER TABLE programas ALTER COLUMN facultad DROP NOT NULL"
            ))
            # codigo debe ser único (idempotente: solo si no existe ya)
            conn.execute(text("""
                DO $$
                BEGIN
                    IF NOT EXISTS (
                        SELECT 1 FROM pg_constraint WHERE conname = 'uq_programa_codigo'
                    ) THEN
                        ALTER TABLE programas ADD CONSTRAINT uq_programa_codigo UNIQUE (codigo);
                    END IF;
                END $$;
            """))

            # 12. Tabla puente asignatura_programa (fuente de verdad de programas por materia)
            conn.execute(text("""
                CREATE TABLE IF NOT EXISTS asignatura_programa (
                    id SERIAL PRIMARY KEY,
                    asignatura_id INTEGER NOT NULL,
                    programa_codigo VARCHAR NOT NULL
                )
            """))
            conn.execute(text(
                "CREATE UNIQUE INDEX IF NOT EXISTS uq_asignatura_programa "
                "ON asignatura_programa (asignatura_id, programa_codigo)"
            ))
            conn.execute(text(
                "CREATE INDEX IF NOT EXISTS ix_asignatura_programa_asignatura_id "
                "ON asignatura_programa (asignatura_id)"
            ))

            # 13. Recolorear programas que quedaron con morado/índigo (reservado para 'mixto')
            conn.execute(text(
                "UPDATE programas SET color = '#06B6D4' WHERE color = '#8B5CF6'"
            ))
            conn.execute(text(
                "UPDATE programas SET color = '#0EA5E9' WHERE color = '#6366F1'"
            ))

            conn.commit()
            print("Migration: OK")
        except Exception as e:
            print(f"Migration error (may be already applied): {e}")
            conn.rollback()


def _migrate_salon():
    """Transacción aparte: si el _migrate grande hace rollback por un ADD CONSTRAINT
    ya aplicado, este ALTER no debe arrastrarse. Idempotente."""
    with engine.connect() as conn:
        try:
            conn.execute(text(
                "ALTER TABLE programaciones ADD COLUMN IF NOT EXISTS salon_id INTEGER"
            ))
            conn.commit()
            print("Migration salon_id: OK")
        except Exception as e:
            print(f"Migration salon_id error: {e}")
            conn.rollback()


def _seed_grupos_semestre():
    """Auto-create grupos_semestre from distinct (programa, nivel, grupo) in asignaturas."""
    from .tablas import asignatura_tabla, grupo_semestre_tabla
    db = SessionLocal()
    try:
        combos = db.execute(text(
            "SELECT DISTINCT programa, nivel, grupo FROM asignaturas "
            "WHERE esta_activo = TRUE AND programa != 'mixto'"
        )).fetchall()

        for programa, nivel, grupo in combos:
            existing = db.query(grupo_semestre_tabla.GrupoSemestre).filter_by(
                programa=programa, nivel=nivel, letra=grupo
            ).first()
            if not existing:
                jornada = 'nocturna' if (grupo.upper() == 'N' or grupo.upper().startswith('N-') or grupo.upper().startswith('N ')) else 'diurna'
                g = grupo_semestre_tabla.GrupoSemestre(
                    programa=programa, nivel=nivel, letra=grupo, jornada=jornada
                )
                db.add(g)

        db.commit()
        print("Seed grupos_semestre: OK")
    except Exception as e:
        db.rollback()
        print(f"Seed grupos_semestre ERROR: {e}")
    finally:
        db.close()


def _seed_config_ia():
    """Crea la fila única de configuración de la IA con los defaults de código si no existe.
    Reemplaza al viejo seed de restricciones: lo básico ahora vive en el prompt base editable."""
    import json as _json
    from .tablas import configuracion_ia_tabla
    from .reglas.config_ia_default import PROMPT_BASE_DEFAULT, CLAVES_DEFAULT
    db = SessionLocal()
    try:
        if db.query(configuracion_ia_tabla.ConfiguracionIA).filter_by(id=1).first() is None:
            db.add(configuracion_ia_tabla.ConfiguracionIA(
                id=1, prompt_base=PROMPT_BASE_DEFAULT, claves=_json.dumps(CLAVES_DEFAULT),
            ))
            db.commit()
            print("Seed config IA: OK")
    except Exception as e:
        db.rollback()
        print(f"Seed config IA ERROR: {e}")
    finally:
        db.close()


def _seed_reglas_estructurales():
    """Siembra las 5 reglas estructurales como restricciones editables (forma con su tipo).
    Aparecen en el panel como reglas 'Dura' por defecto; el coordinador puede editarlas o borrarlas."""
    import json as _json
    from .tablas import restriccion_tabla
    estructurales = [
        ("bloques_consecutivos", "Las horas de una misma materia en un mismo día deben ser consecutivas, sin huecos."),
        ("particiones", "Particiones por horas/semana: 5h = 3+2 en días distintos; 4h = 2+2; 2h y 3h en un solo bloque."),
        ("max_dos_dias", "Una materia ocupa máximo 2 días distintos de la semana."),
        ("sabado_solo_noche", "Solo los grupos de la noche pueden tener clases los sábados."),
        ("extension_nocturna", "Los grupos de la noche también pueden usar 6:00-8:00 entre semana y sábados 6:00-11:00."),
    ]
    db = SessionLocal()
    try:
        existentes = {
            r.clave for r in db.query(restriccion_tabla.Restriccion).filter(
                restriccion_tabla.Restriccion.clave.isnot(None)
            ).all()
        }
        creadas = 0
        for clave, texto in estructurales:
            if clave in existentes:
                continue
            db.add(restriccion_tabla.Restriccion(
                texto=texto, clave=clave, forma=_json.dumps({"tipo": clave}),
                resumen=texto, origen="default", esta_activo=True,
            ))
            creadas += 1
        if creadas:
            db.commit()
            print(f"Seed reglas estructurales: {creadas}")
    except Exception as e:
        db.rollback()
        print(f"Seed reglas estructurales ERROR: {e}")
    finally:
        db.close()


def _seed_programas():
    """Siembra los programas por defecto (sistemas, industrial). Idempotente.
    'mixto' NO se siembra: es marcador de compartida, no un programa."""
    from .tablas import programa_tabla
    from .reglas.paleta_programas import PALETA
    db = SessionLocal()
    try:
        defaults = [
            ("sistemas", "Ing. Sistemas", PALETA[0], 1),
            ("industrial", "Ing. Industrial", PALETA[1], 2),
        ]
        for codigo, nombre, color, orden in defaults:
            existe = db.query(programa_tabla.Programa).filter(
                programa_tabla.Programa.codigo == codigo
            ).first()
            if not existe:
                db.add(programa_tabla.Programa(
                    codigo=codigo, nombre=nombre, color=color, orden=orden, esta_activo=True,
                ))
        db.commit()
        print("Seed programas: OK")
    except Exception as e:
        db.rollback()
        print(f"Seed programas ERROR: {e}")
    finally:
        db.close()


_migrate()
_migrate_salon()
_seed_grupos_semestre()
_seed_config_ia()
_seed_reglas_estructurales()
_seed_programas()


def _backfill_asignatura_programa():
    """Una sola vez: rellena la tabla puente asignatura_programa para materias sin filas.
    Requiere que la tabla exista (migración 12) y que los programas estén sembrados."""
    from .reglas.asignatura_programas import backfill_programas
    db = SessionLocal()
    try:
        backfill_programas(db)
        db.commit()
        print("Backfill asignatura_programa: OK")
    except Exception as e:
        db.rollback()
        print(f"Backfill asignatura_programa ERROR: {e}")
    finally:
        db.close()


_backfill_asignatura_programa()

app = FastAPI(title="Programador Académico Unilibre")

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

@app.exception_handler(IntegrityError)
async def gestionador_integridad_db(request: Request, exc: IntegrityError):
    return JSONResponse(
        status_code=400,
        content={
            "error": "Operación no permitida",
            "mensaje": "Este registro está vinculado a otros datos y no puede ser eliminado o modificado.",
            "detalle": "Verifique que no existan dependencias activas antes de intentar esta acción."
        }
    )

_auth = [Depends(get_current_user)]

app.include_router(autenticacion_ruta.router)
app.include_router(grupo_semestre_ruta.router,   dependencies=_auth)
app.include_router(docente_ruta.router,          dependencies=_auth)
app.include_router(programa_ruta.router,         dependencies=_auth)
app.include_router(asignatura_ruta.router,       dependencies=_auth)
app.include_router(programacion_ruta.router,     dependencies=_auth)
app.include_router(consultas_ruta.router,        dependencies=_auth)
app.include_router(alumnos_ruta.router,          dependencies=_auth)
app.include_router(ia_ruta.router,               dependencies=_auth)
app.include_router(pensum_ruta.router,           dependencies=_auth)
app.include_router(email_ruta.router,            dependencies=_auth)
app.include_router(restriccion_ruta.router,      dependencies=_auth)
app.include_router(config_ia_ruta.router,        dependencies=_auth)
app.include_router(salon_ruta.router,            dependencies=_auth)

@app.get("/")
def inicio():
    return {"mensaje": "Bienvenido al Programador Académico Unilibre"}
