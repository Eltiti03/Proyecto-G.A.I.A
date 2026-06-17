# AGENTS.md - Guidelines for Agentic Coding Agents

## Project Overview
FastAPI-based backend for academic programming system with modular structure.

## Technology Stack
- Framework: FastAPI 0.129.0
- Language: Python 3.x
- ORM: SQLAlchemy 2.0.46
- Database: PostgreSQL
- Authentication: Custom bcrypt hashing
- Validation: Pydantic 2.12.5

## Build & Development Commands

### Environment Setup
```bash
# Create virtual environment
python -m venv venv
source venv/bin/activate  # Windows: venv\Scripts\activate

# Install dependencies
pip install -r requirements.txt
pip install pytest pytest-asyncio httpx  # dev dependencies
```

### Running the Application
```bash
# Development server
uvicorn app.main:app --reload --host 0.0.0.0 --port 8000
```

### Testing Commands
*Note: No test files exist yet. These are for future implementation.*

```bash
# Run all tests
pytest

# Run specific test file
pytest tests/test_auth_routes.py

# Run specific test function
pytest tests/test_auth_routes.py::test_login_success

# Run with coverage
pytest --cov=app --cov-report=term-missing
```

### Linting & Formatting
```bash
# Check formatting
black --check app/

# Format code
black app/

# Check imports
isort --check-only app/
isort app()

# Linting
flake8 app/
pylint app/
```

### Type Checking
```bash
mypy app/
mypy --strict app/
```

## Code Style Guidelines

### Import Organization
Order: Standard library → Third-party → Local application

Example:
```python
# Standard library
import time
import csv
import io
from typing import Optional, List

# Third-party
from fastapi import APIRouter, Depends, File, HTTPException, UploadFile
from sqlalchemy.orm import Session
from pydantic import BaseModel

# Local application
from app.filtros.seguridad import Hash
from ..conexion.database import get_db
from ..tablas import usuarios_tabla, docente_tabla, alumnos_tabla
from ..reglas import autenticacion_esquema
```

### Code Formatting
- Line length: 88 characters (Black default)
- Indentation: 4 spaces
- Blank lines: 2 between top-level definitions, 1 between methods
- Trailing commas: Use in multi-line constructs

### Type Hints
- Use type hints for all parameters and return values
- Use Optional[T] for nullable values
- Use List[T], Dict[K, V] for collections
- Use Pydantic models for FastAPI request/response bodies

Example:
```python
def get_user_by_email(email: str, db: Session) -> Optional[Usuario]:
    return db.query(Usuario).filter(Usuario.username == email).first()
```

### Naming Conventions
- Classes: PascalCase (UserCreate)
- Functions/variables: snake_case (get_user_by_id)
- Constants: UPPER_SNAKE_CASE (MAX_LOGIN_ATTEMPTS)
- Routes: Descriptive names (/auth/login, /alumnos/{id})
- Router instances: router variable
- Database models: Match table names (Usuario class)
- Pydantic schemas: Descriptive names with suffix (LoginRequest)

### Error Handling
- Use FastAPI's HTTPException for API errors
- Handle database integrity errors globally (see main.py)
- Provide meaningful messages without leaking information
- Log unexpected errors for debugging
- Use specific exception types instead of broad Exception

Example from autenticacion_ruta.py:
```python
raise HTTPException(
    status_code=400, 
    detail="El correo institucional no está registrado en el sistema."
)
```

### Security Guidelines
- Never hardcode secrets/credentials
- Use environment variables for configuration
- Hash passwords with bcrypt (as implemented)
- Validate all input data (FastAPI + Pydantic)
- Implement proper CORS policies (configured in main.py)
- Use HTTPS in production
- Implement rate limiting for auth endpoints

### Database Practices
- Use dependency injection for sessions (get_db)
- Handle transactions with commit/rollback
- Use SQLAlchemy ORM methods over raw SQL
- Create indexes on frequently queried columns
- Use relationships with proper loading strategies

### Async/Await Usage
- Use async def for I/O operations
- Use async/await with async SQLAlchemy
- For sync operations (current), regular def is acceptable
- Maintain consistency: avoid mixing async/sync inappropriately

### Documentation
- Use docstrings for all public functions/classes
- Follow Google or NumPy docstring style
- Include parameter descriptions, return values, exceptions
- For FastAPI endpoints, use docstring for OpenAPI docs

Example:
```python
def configurar_password(
    request: autenticacion_esquema.PasswordUpdateRequest, 
    db: Session = Depends(get_db)
):
    """
    Configure password for a user.
    
    Args:
        request: Password update request with email and new password
        db: Database session dependency
        
    Returns:
        dict: Success message
        
    Raises:
        HTTPException: 404 if user not found
    """
```

## Testing Guidelines (Future Implementation)

### Test Structure
```
tests/
├── test_auth_routes.py
├── test_alumnos_routes.py
├── test_programacion_routes.py
└── conftest.py
```

### Test Best Practices
- Use pytest fixtures for database setup/teardown
- Use TestClient from fastapi.testclient for endpoints
- Mock external services when needed
- Test success and failure cases
- Test authentication/authorization separately
- Use factories/fixtures for test data
- Keep tests independent and isolated

## Directory Structure
```
programador-academico-back/
├── app/
│   ├── __init__.py
│   ├── main.py
│   ├── conexion/
│   │   └── database.py
│   ├── filtros/
│   │   └── seguridad.py
│   ├── reglas/
│   │   ├── autenticacion_esquema.py
│   │   ├── gestion_datos.py
│   │   ├── opciones.py
│   │   └── programacion_esquema.py
│   ├── rutas/
│   │   ├── alumnos_ruta.py
│   │   ├── asignatura_ruta.py
│   │   ├── autenticacion_ruta.py
│   │   ├── consultas_ruta.py
│   │   ├── docente_ruta.py
│   │   ├── ia_ruta.py
│   │   ├── programacion_ruta.py
│   │   ├── programa_ruta.py
│   │   └── salon_ruta.py
│   └── tablas/
│       ├── alumnos_tabla.py
│       ├── asignatura_tabla.py
│       ├── docente_tabla.py
│       └── programacion_tabla.py
├── tests/
├── requirements.txt
└── AGENTS.md
```

## Common Patterns

### Route Pattern
```python
from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session

router = APIRouter(prefix="/resource", tags=["Resource"])

@router.get("/")
def get_resources(db: Session = Depends(get_db)):
    pass

@router.post("/")
def create_resource(resource: ResourceCreate, db: Session = Depends(get_db)):
    pass
```

### Database Session Dependency
```python
# In database.py
def get_db():
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()
```

### Usage in Routes
```python
def endpoint(db: Session = Depends(get_db)):
    pass
```

## Maintenance Guidelines

### Adding New Features
1. Create/update Pydantic schemas in `reglas/`
2. Add database models in `tablas/` if needed
3. Implement business logic in appropriate `reglas/` modules
4. Create/update routes in `rutas/` directory
5. Add security considerations in `filtros/` if needed
6. Update main.py to include new router for new feature areas

### Making Changes
1. Run linting/formatting before committing
2. Ensure type checking passes
3. Run existing tests to prevent regressions
4. Test new functionality manually or with automated tests
5. Update documentation as needed

### Dependency Management
- Pin exact versions in requirements.txt for reproducibility
- Review dependencies periodically for security updates
- Use `pip list --outdated` to check for updates
- Test thoroughly after updating dependencies