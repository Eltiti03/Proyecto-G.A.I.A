from ..tablas import grupo_semestre_tabla


def ensure_grupo(db, programa: str, nivel: int, letra: str):
    """Crea el GrupoSemestre si no existe. jornada: 'N' -> nocturna, si no diurna.
    No hace commit (lo hace el caller)."""
    if not (programa and nivel and letra):
        return
    existe = db.query(grupo_semestre_tabla.GrupoSemestre).filter(
        grupo_semestre_tabla.GrupoSemestre.programa == programa,
        grupo_semestre_tabla.GrupoSemestre.nivel == nivel,
        grupo_semestre_tabla.GrupoSemestre.letra == letra,
    ).first()
    if existe:
        return
    jornada = 'nocturna' if str(letra).upper() == 'N' else 'diurna'
    db.add(grupo_semestre_tabla.GrupoSemestre(
        programa=programa, nivel=nivel, letra=letra, jornada=jornada,
    ))
    # SessionLocal usa autoflush=False → sin este flush el dedup de las
    # siguientes llamadas (y de _seed_grupos_post_upload) no ve este registro
    # pendiente y se insertan duplicados que violan uq_grupo_semestre.
    db.flush()
