import json

from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session

from ..conexion.database import get_db
from ..tablas import restriccion_tabla, docente_tabla
from ..reglas.interpretar_restriccion import compilar, construir_buscador
from ..reglas.validar_reglas import es_tipo_duro

router = APIRouter(prefix="/restricciones", tags=["Restricciones IA"])


def _hacer_buscar_docente(db: Session):
    """Devuelve un callback nombre→(id, nombre) sobre docentes activos."""
    docentes = db.query(docente_tabla.Docente).filter(docente_tabla.Docente.esta_activo == True).all()
    return construir_buscador([(d.id, d.nombre) for d in docentes])


def _detectar_conflictos(forma: dict | None, db: Session) -> list:
    """Conflicto básico: ya existe una restricción activa estructurada del mismo tipo+alcance
    con franja/días distintos."""
    if not forma:
        return []
    activas = db.query(restriccion_tabla.Restriccion).filter(
        restriccion_tabla.Restriccion.esta_activo == True,
        restriccion_tabla.Restriccion.forma.isnot(None),
    ).all()
    conflictos = []
    for r in activas:
        try:
            otra = json.loads(r.forma)
        except (ValueError, TypeError):
            continue
        if otra.get("tipo") != forma.get("tipo"):
            continue
        mismo_alcance = (
            otra.get("nivel") == forma.get("nivel")
            and otra.get("docente_id") == forma.get("docente_id")
        )
        if mismo_alcance and (otra.get("franja") != forma.get("franja")
                              or otra.get("dias") != forma.get("dias")):
            conflictos.append({"restriccion": r.resumen or r.texto,
                               "motivo": "Choca con una regla activa del mismo alcance."})
    return conflictos


@router.get("/")
def listar_restricciones(db: Session = Depends(get_db)):
    filas = db.query(restriccion_tabla.Restriccion).order_by(restriccion_tabla.Restriccion.id).all()
    salida = []
    for r in filas:
        tipo = None
        if r.forma:
            try:
                tipo = json.loads(r.forma).get("tipo")
            except (ValueError, TypeError):
                tipo = None
        salida.append({
            "id": r.id, "texto": r.texto, "clave": r.clave, "forma": r.forma,
            "resumen": r.resumen, "origen": r.origen, "esta_activo": r.esta_activo,
            "es_dura": es_tipo_duro(tipo),
        })
    return salida


@router.post("/interpretar")
def interpretar_restriccion(texto: str, db: Session = Depends(get_db)):
    """Compila texto libre → {forma, resumen, conflictos}. No persiste nada."""
    texto = texto.strip()
    if not texto:
        raise HTTPException(status_code=400, detail="El texto de la restricción no puede estar vacío")
    resultado = compilar(texto, _hacer_buscar_docente(db))
    resultado["conflictos"] = _detectar_conflictos(resultado["forma"], db)
    return resultado


@router.post("/")
def crear_restriccion(
    texto: str,
    forma: str = None,
    resumen: str = None,
    origen: str = "coordinador",
    db: Session = Depends(get_db),
):
    texto = texto.strip()
    if not texto:
        raise HTTPException(status_code=400, detail="El texto de la restricción no puede estar vacío")
    # Si no llega forma precompilada, compilar ahora (idempotente con el read-back del front).
    if forma is None:
        resultado = compilar(texto, _hacer_buscar_docente(db))
        forma = json.dumps(resultado["forma"]) if resultado["forma"] else None
        resumen = resumen or resultado["resumen"]
    r = restriccion_tabla.Restriccion(
        texto=texto, clave=None, forma=forma,
        resumen=resumen or texto, origen=origen, esta_activo=True,
    )
    db.add(r)
    db.commit()
    db.refresh(r)
    return r


@router.patch("/{restriccion_id}")
def actualizar_restriccion(
    restriccion_id: int,
    texto: str = None,
    esta_activo: bool = None,
    db: Session = Depends(get_db),
):
    r = db.query(restriccion_tabla.Restriccion).filter(
        restriccion_tabla.Restriccion.id == restriccion_id
    ).first()
    if not r:
        raise HTTPException(status_code=404, detail="Restricción no encontrada")
    if texto is not None:
        nuevo = texto.strip()
        r.texto = nuevo
        # Recompilar al editar el texto
        resultado = compilar(nuevo, _hacer_buscar_docente(db))
        r.forma = json.dumps(resultado["forma"]) if resultado["forma"] else None
        r.resumen = resultado["resumen"]
    if esta_activo is not None:
        r.esta_activo = esta_activo
    db.commit()
    db.refresh(r)
    return r


@router.delete("/{restriccion_id}")
def eliminar_restriccion(restriccion_id: int, db: Session = Depends(get_db)):
    r = db.query(restriccion_tabla.Restriccion).filter(
        restriccion_tabla.Restriccion.id == restriccion_id
    ).first()
    if not r:
        raise HTTPException(status_code=404, detail="Restricción no encontrada")
    db.delete(r)
    db.commit()
    return {"mensaje": "Restricción eliminada"}
