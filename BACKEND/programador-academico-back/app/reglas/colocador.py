"""Colocador greedy determinista de UNA asignatura. Sirve de backfill cuando la IA deja
materias incompletas: garantiza colocar todas las horas respetando ocupados + reglas, o
devuelve None si no hay espacio físico. Puro: recibe todo inyectado, no importa el router."""


def colocar_greedy(
    horas, *, particiones, dias_validos, horas_validas, jornada, claves_activas,
    reglas_slot, ctx_base, docente_id, grupo_letra, nivel,
    occupied_slots, nivel_slots, slot_permitido, viola_por_slot,
):
    """Coloca `horas` horas de una asignatura. Muta `occupied_slots` (set de (docente_id, dia, hora))
    y `nivel_slots` (set de (grupo_letra, nivel, dia, hora)) con lo colocado.
    Devuelve [(dia, hora), ...] o None si no entra (revierte sus reservas si falla)."""
    bloques = particiones.get(horas, [horas])
    dias_usados = []
    colocados = []
    for bloque in bloques:
        puesto = False
        for dia in dias_validos:
            if dia in dias_usados:
                continue
            for idx in range(len(horas_validas) - bloque + 1):
                ventana = horas_validas[idx:idx + bloque]
                if 'bloques_consecutivos' in claves_activas and any(
                    int(ventana[i + 1].split(':')[0]) - int(ventana[i].split(':')[0]) != 1
                    for i in range(len(ventana) - 1)
                ):
                    continue
                ok = True
                for h in ventana:
                    if not slot_permitido(dia, h, jornada, claves_activas):
                        ok = False; break
                    if docente_id is not None and (docente_id, dia, h) in occupied_slots:
                        ok = False; break
                    if (grupo_letra, nivel, dia, h) in nivel_slots:
                        ok = False; break
                    ctx = dict(ctx_base); ctx["dia"] = dia; ctx["hora"] = h
                    if any(viola_por_slot(f, ctx) for f in reglas_slot):
                        ok = False; break
                if not ok:
                    continue
                for h in ventana:
                    if docente_id is not None:
                        occupied_slots.add((docente_id, dia, h))
                    nivel_slots.add((grupo_letra, nivel, dia, h))
                    colocados.append((dia, h))
                dias_usados.append(dia)
                puesto = True
                break
            if puesto:
                break
        if not puesto:
            for dia, h in colocados:
                if docente_id is not None:
                    occupied_slots.discard((docente_id, dia, h))
                nivel_slots.discard((grupo_letra, nivel, dia, h))
            return None
    return colocados
