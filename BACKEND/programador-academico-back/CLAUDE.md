# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project

FastAPI backend for **Programador Académico Unilibre** — an academic scheduling system for Universidad Libre that manages classrooms, teachers, subjects, programs, and generates/queries schedules. It integrates with Google Gemini AI and Google Sheets for smart schedule assistance.

## Commands

### Run locally (requires PostgreSQL running and `.env` configured)
```bash
uvicorn app.main:app --reload --host 0.0.0.0 --port 8000
```

### Run with Docker (recommended)
```bash
docker-compose up --build
```
The backend is exposed on port **8001** (mapped from container 8000). PostgreSQL runs on 5432.

### Install dependencies
```bash
pip install -r requirements.txt
```

### Environment variables (`.env`)
```
DB_USER=postgres
DB_PASSWORD=postgres
DB_NAME=programador_academico
DB_HOST=localhost
DB_PORT=5432
GEMINI_API_KEY=<google_gemini_key>
```

For Docker, `DB_HOST` must be `db` (the Docker service name), not `localhost`.

The AI routes also require `credenciales.json` (Google service account) in the project root for Google Sheets access.

## Architecture

### Folder convention
| Folder | Purpose |
|--------|---------|
| `app/conexion/` | SQLAlchemy engine + `get_db` session dependency |
| `app/tablas/` | SQLAlchemy ORM models (one file per table) |
| `app/reglas/` | Pydantic schemas, business logic validators, and enum definitions |
| `app/filtros/` | Cross-cutting concerns (currently: bcrypt password hashing) |
| `app/rutas/` | FastAPI `APIRouter` files, one per domain |
| `app/main.py` | App entry point: creates all tables, mounts routers, adds CORS and global error handlers |

### Data model relationships
- `Asignatura` owns a `docente_id` and `programa_id` — when a `Programacion` entry is created, the docente and programa are auto-derived from the asignatura (no need to supply them separately).
- `Programacion` is the central scheduling entity linking `Asignatura`, `Docente`, `Salon`, and `Programa` with day/time/capacity.
- `Usuario` has a `vinculo_id` that points to either a `Docente.id` (rol=`"docente"`) or `Alumno.id` (rol=`"estudiante"`). This is a soft FK (no DB-level constraint).
- `Alumno` stores `programa_id` + `semestre`, which drives schedule lookups.

### Key business rules (in `app/reglas/gestion_datos.py`)
- `validar_conflicto_horario`: prevents double-booking a teacher or room in the same time slot on the same day. Called explicitly in both create and update routes.
- Emails must end with `@unilibre.edu.co`.
- Hours and days are constrained by `Horas` and `DiasSemana` enums in `app/reglas/opciones.py`.

### AI integration (`app/rutas/ia_ruta.py`)
- `/ia/consultar`: role-aware chatbot (admin/docente/estudiante) backed by DB data, sent as context to Gemini 2.5 Flash.
- `/ia/chat-admin`: cross-references Google Sheets survey data with current DB schedule to detect conflicts and missing responses.

### Authentication flow
- Users are created via CSV upload (`/auth/cargar-usuarios-csv`) with no password (null).
- Users set their own password via `/auth/configurar-password` (PATCH, uses email as username).
- Login via `/auth/login` returns role and `vinculo_id` (no JWT — stateless session managed client-side).

### Adding a new resource
1. Create the SQLAlchemy model in `app/tablas/<name>_tabla.py`.
2. Add Pydantic schemas in `app/reglas/<name>_esquema.py` if needed.
3. Create the router in `app/rutas/<name>_ruta.py` with an `APIRouter(prefix="/name", tags=["..."])`.
4. Register the router in `app/main.py` with `app.include_router(...)`.
5. Tables are created automatically by `Base.metadata.create_all(bind=engine)` on startup.
