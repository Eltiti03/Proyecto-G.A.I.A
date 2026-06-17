import os
import re
import json
import gspread
import requests
from fastapi import APIRouter, Depends, HTTPException
from fastapi.responses import StreamingResponse
from sqlalchemy import or_
from sqlalchemy.orm import Session
from ..conexion.database import get_db
from ..tablas import docente_tabla, asignatura_tabla, programacion_tabla, programa_tabla, alumnos_tabla, grupo_semestre_tabla
from ..tablas.grupo_semestre_tabla import GrupoSemestre
from ..reglas.validar_reglas import viola_por_slot, es_tipo_duro, CLAVES_ESTRUCTURALES
from ..reglas.colocador import colocar_greedy
from dotenv import load_dotenv

load_dotenv()

router = APIRouter(prefix="/ia", tags=["Inteligencia Artificial"])

# Mapa exacto de hora_inicio → hora_fin (coincide con frontend)
HORA_FIN_MAP = {
    "06:00:00": "07:00:00", "07:00:00": "08:00:00",
    "08:00:00": "09:00:00", "09:00:00": "10:00:00",
    "10:00:00": "11:00:00", "11:00:00": "12:00:00",
    "12:00:00": "13:00:00", "13:00:00": "14:00:00",
    "14:00:00": "15:00:00", "15:00:00": "16:00:00",
    "16:00:00": "17:00:00", "17:00:00": "18:00:00",
    "18:00:00": "19:00:00", "19:00:00": "20:00:00",
    "20:00:00": "21:00:00", "21:00:00": "22:00:00",
}
DIAS_VALIDOS = ["Lunes", "Martes", "Miercoles", "Jueves", "Viernes", "Sabado"]

# Partition rules: weekly hours -> required block sizes (keyed to clave 'particiones')
PARTICIONES = {1: [1], 2: [2], 3: [3], 4: [2, 2], 5: [3, 2]}

def _leer_config_ia(db):
    """Devuelve (prompt_base, claves_activas:set) desde la config editable. Si no hay fila,
    cae a los defaults de código."""
    from ..reglas.config_ia_default import PROMPT_BASE_DEFAULT, CLAVES_DEFAULT
    from ..tablas import configuracion_ia_tabla
    import json as _json
    cfg = db.query(configuracion_ia_tabla.ConfiguracionIA).filter_by(id=1).first()
    if not cfg:
        return PROMPT_BASE_DEFAULT, set(CLAVES_DEFAULT)
    try:
        claves = set(_json.loads(cfg.claves))
    except (ValueError, TypeError):
        claves = set(CLAVES_DEFAULT)
    return (cfg.prompt_base or PROMPT_BASE_DEFAULT), claves


def _slot_permitido(dia: str, hora: str, jornada: str, claves_activas: set) -> bool:
    h = int(hora.split(':')[0])
    if jornada == 'nocturna':
        if dia == 'Sabado':
            return 'extension_nocturna' in claves_activas and 6 <= h < 11
        if h >= 18:
            return True
        return 'extension_nocturna' in claves_activas and 6 <= h < 8
    # diurna
    if dia == 'Sabado':
        return 'sabado_solo_noche' not in claves_activas and h < 18
    return 6 <= h < 18


def _validar_estructura(asig_id: int, slots: list, claves_activas: set) -> str | None:
    """Returns error text or None. slots = [(dia, 'HH:MM:SS'), ...]"""
    por_dia: dict = {}
    for dia, hora in slots:
        por_dia.setdefault(dia, []).append(int(hora.split(':')[0]))

    if 'max_dos_dias' in claves_activas and len(por_dia) > 2:
        return f"asignatura {asig_id}: ocupa {len(por_dia)} días (máximo 2)"

    bloques = []
    for dia, horas in por_dia.items():
        horas.sort()
        if 'bloques_consecutivos' in claves_activas:
            if any(horas[i+1] - horas[i] != 1 for i in range(len(horas) - 1)):
                return f"asignatura {asig_id}: horas no consecutivas el {dia}"
        bloques.append(len(horas))

    if 'particiones' in claves_activas:
        total = sum(bloques)
        esperado = PARTICIONES.get(total)
        if esperado and sorted(bloques, reverse=True) != sorted(esperado, reverse=True):
            return (f"asignatura {asig_id}: partición inválida para {total}h "
                    f"(esperado {'+'.join(map(str, esperado))}, recibido {'+'.join(map(str, sorted(bloques, reverse=True)))})")
    return None


# --- 0. OPENROUTER ---
def enviar_a_openrouter(prompt: str) -> str:
    import json as _json
    api_key = os.getenv("OPENROUTER_API_KEY")
    if not api_key:
        return "ERROR: OPENROUTER_API_KEY no configurada"
    
    model = os.getenv("OPENROUTER_MODEL", "google/gemini-2.5-flash")
    try:
        resp = requests.post(
            "https://openrouter.ai/api/v1/chat/completions",
            headers={"Authorization": f"Bearer {api_key}", "Content-Type": "application/json"},
            json={
                "model": model,
                "messages": [
                    {"role": "system", "content": "Eres un planificador académico. Responde ÚNICAMENTE con JSON válido, sin markdown, sin texto extra."},
                    {"role": "user", "content": prompt},
                ],
                "temperature": 0.2,
                "max_tokens": 2000
            },
            timeout=90,
        )
        data = resp.json()
        
        # Verificar si OpenRouter reportó algún error directo en el JSON
        if "error" in data:
            error_details = data["error"]
            err_msg = error_details.get("message", "desconocido")
            return f"ERROR de la IA ({error_details.get('code', 'sin_codigo')}): {err_msg}"
            
        if resp.status_code != 200:
            return f"ERROR {resp.status_code}: {data.get('error', {}).get('message', 'desconocido')}"
            
        if "choices" not in data or not data["choices"]:
            return "ERROR: La IA no devolvió opciones (choices) en la respuesta"
            
        content = data["choices"][0]["message"]["content"]
        return content if content is not None else "ERROR: IA devolvió respuesta vacía"
    except requests.exceptions.RequestException as re:
        return f"ERROR de conexión de red: {str(re)}"
    except Exception as e:
        return f"ERROR interno al procesar respuesta de IA: {str(e)}"


# --- 0b. NVIDIA (integrate.api.nvidia.com, OpenAI-compatible) ---
def enviar_a_nvidia(prompt: str) -> str:
    """Genera horario con un modelo de NVIDIA NIM. API REST OpenAI-compatible (sin paquete extra)."""
    api_key = os.getenv("NVIDIA_API_KEY")
    if not api_key:
        return "ERROR: NVIDIA_API_KEY no configurada"

    base_url = os.getenv("NVIDIA_BASE_URL", "https://integrate.api.nvidia.com/v1")
    model = os.getenv("NVIDIA_MODEL", "openai/gpt-oss-120b")
    esfuerzo = os.getenv("NVIDIA_REASONING_EFFORT", "low")
    # En gpt-oss los tokens de razonamiento cuentan contra max_tokens; con effort bajo el
    # razonamiento es corto y queda budget para el JSON completo.
    max_tokens = int(os.getenv("NVIDIA_MAX_TOKENS", "16000"))
    import json as _json
    cuerpo = {
        "model": model,
        "messages": [
            {"role": "system", "content": "Eres un planificador académico. Responde ÚNICAMENTE con JSON válido, sin markdown, sin texto extra."},
            {"role": "user", "content": prompt},
        ],
        "temperature": 1,
        "top_p": 0.95,
        "max_tokens": max_tokens,
        # reasoning_effort a nivel raíz = estándar OpenAI, lo lee gpt-oss. low/medium/high.
        "reasoning_effort": esfuerzo,
        # chat_template_kwargs = variante deepseek (ignorado sin daño por gpt-oss).
        "chat_template_kwargs": {"thinking": esfuerzo != "none", "reasoning_effort": esfuerzo},
        "stream": True,
    }
    try:
        # Streaming: los modelos con thinking tardan en emitir; sin stream el read-timeout
        # salta porque el servidor bufferea hasta terminar. Con stream, cada chunk renueva
        # el read-timeout y mantiene viva la conexión.
        resp = requests.post(
            f"{base_url}/chat/completions",
            headers={"Authorization": f"Bearer {api_key}", "Content-Type": "application/json"},
            json=cuerpo,
            timeout=(15, 180),  # (connect, read entre chunks)
            stream=True,
        )

        if resp.status_code != 200:
            detalle = resp.text[:300]
            return f"ERROR {resp.status_code}: {detalle}"

        partes = []
        for linea in resp.iter_lines(decode_unicode=True):
            if not linea or not linea.startswith("data:"):
                continue
            payload = linea[len("data:"):].strip()
            if payload == "[DONE]":
                break
            try:
                obj = _json.loads(payload)
            except ValueError:
                continue
            choices = obj.get("choices") or []
            if not choices:
                continue
            delta = choices[0].get("delta") or {}
            trozo = delta.get("content")
            if trozo:
                partes.append(trozo)

        content = "".join(partes).strip()
        if not content:
            return "ERROR: IA devolvió respuesta vacía"
        # Modelos con thinking a veces envuelven el JSON en ```json ... ```; limpiar.
        if content.startswith("```"):
            content = re.sub(r"^```(?:json)?\s*|\s*```$", "", content, flags=re.IGNORECASE).strip()
        return content
    except requests.exceptions.RequestException as re_err:
        return f"ERROR de conexión de red: {str(re_err)}"
    except Exception as e:
        return f"ERROR interno al procesar respuesta de IA: {str(e)}"


def _generar_mock(asignaturas, ocupados, jornada_map, slot_permitido) -> str:
    """Deterministic greedy schedule, same JSON contract as the model. For IA_MOCK=true."""
    import json as _json
    horas_validas = sorted(HORA_FIN_MAP.keys())
    occupied = {(p.docente_id, p.dia_semana, str(p.hora_inicio)) for p in ocupados if p.docente_id}
    nivel_occ = set()
    items = []

    for a in asignaturas:
        jornada = jornada_map.get(a.id, 'diurna')
        bloques = PARTICIONES.get(a.horas, [a.horas])
        dias_usados = []
        for bloque in bloques:
            colocado = False
            for dia in DIAS_VALIDOS:
                if dia in dias_usados:
                    continue
                for idx in range(len(horas_validas) - bloque + 1):
                    horas = horas_validas[idx:idx + bloque]
                    if any(int(horas[i+1].split(':')[0]) - int(horas[i].split(':')[0]) != 1 for i in range(len(horas) - 1)):
                        continue
                    if not all(slot_permitido(dia, h, jornada) for h in horas):
                        continue
                    if any((a.docente_id, dia, h) in occupied for h in horas if a.docente_id):
                        continue
                    if any((dia, h) in nivel_occ for h in horas):
                        continue
                    for h in horas:
                        if a.docente_id:
                            occupied.add((a.docente_id, dia, h))
                        nivel_occ.add((dia, h))
                        items.append({"asignatura_id": a.id, "docente_id": a.docente_id, "dia_semana": dia, "hora_inicio": h})
                    dias_usados.append(dia)
                    colocado = True
                    break
                if colocado:
                    break
    return _json.dumps(items)


def enviar_a_openrouter_chat(sistema: str, mensaje: str) -> str:
    api_key = os.getenv("OPENROUTER_API_KEY")
    if not api_key:
        return "ERROR: OPENROUTER_API_KEY no configurada"
    
    model = os.getenv("OPENROUTER_MODEL", "google/gemini-2.5-flash")
    try:
        resp = requests.post(
            "https://openrouter.ai/api/v1/chat/completions",
            headers={"Authorization": f"Bearer {api_key}", "Content-Type": "application/json"},
            json={
                "model": model,
                "messages": [
                    {"role": "system", "content": sistema},
                    {"role": "user", "content": mensaje},
                ],
                "temperature": 0.5,
                "max_tokens": 2000
            },
            timeout=90,
        )
        data = resp.json()
        
        # Verificar si OpenRouter reportó algún error directo en el JSON
        if "error" in data:
            error_details = data["error"]
            err_msg = error_details.get("message", "desconocido")
            return f"ERROR de la IA ({error_details.get('code', 'sin_codigo')}): {err_msg}"
            
        if resp.status_code != 200:
            return f"ERROR {resp.status_code}: {data.get('error', {}).get('message', 'desconocido')}"
            
        if "choices" not in data or not data["choices"]:
            return "ERROR: La IA no devolvió opciones (choices) en la respuesta"
            
        content = data["choices"][0]["message"]["content"]
        return content if content is not None else "ERROR: IA devolvió respuesta vacía"
    except requests.exceptions.RequestException as re:
        return f"ERROR de conexión de red: {str(re)}"
    except Exception as e:
        return f"ERROR interno al procesar respuesta de IA: {str(e)}"



# --- 1. FUNCIÓN AUXILIAR PARA COMUNICACIÓN CON GEMINI ---
def enviar_a_gemini(prompt_final: str):
    """Envía cualquier prompt al motor de IA y devuelve el texto de respuesta."""
    api_key = os.getenv("GEMINI_API_KEY")
    
    url = f"https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key={api_key}"
    
    payload = {
        "contents": [{"parts": [{"text": prompt_final}]}]
    }
    
    try:
        response = requests.post(url, json=payload)
        res_data = response.json()

        if response.status_code != 200:
            error_msg = res_data.get('error', {}).get('message', 'Error desconocido')
            return f"Error de IA ({response.status_code}): {error_msg}"

        if "candidates" not in res_data or not res_data["candidates"]:
            return "La IA no pudo generar una respuesta (posible filtro de seguridad)."

        return res_data['candidates'][0]['content']['parts'][0]['text']
    except Exception as e:
        return f"Error de red con el servicio de IA: {str(e)}"

# --- 2. FUNCIÓN AUXILIAR PARA LEER GOOGLE SHEETS (DOCENTES Y ESTUDIANTES) ---
def obtener_datos_completos_sheets():
    """Conecta con ambas hojas de Google y extrae los datos combinados."""
    # IDs DEFINITIVOS DE TUS HOJAS
    ID_ESTUDIANTES = "1rbMhQ9rENRJO38DLUhOmKnSbzT3TQuYd2cXwoadCojg"
    ID_DOCENTES = "1ADBc1Tbz9pGE-RZv4Imk4aS3MAYamQRoHHeedwQm2Dk"

    try:
        gc = gspread.service_account(filename='credenciales.json')
        
        # --- LECTURA DE DOCENTES ---
        sh_doc = gc.open_by_key(ID_DOCENTES)
        
        # PRUEBA ESTO: En lugar de get_worksheet(0), busca por el nombre exacto
        # Entra a tu Excel y mira cómo se llama la pestaña de abajo (ej: "Respuestas de formulario 1")
        try:
            hoja_doc = sh_doc.worksheet("Respuestas de formulario 1") 
        except:
            # Si falla, volvemos al índice 0 pero imprimimos qué pestañas existen
            print(f"Pestañas en Docentes: {[w.title for w in sh_doc.worksheets()]}")
            hoja_doc = sh_doc.get_worksheet(0)
            
        datos_doc = hoja_doc.get_all_records()
        print(f"DEBUG: Se encontraron {len(datos_doc)} respuestas de docentes.") # Mira esto en tu terminal de Docker
        
        # --- LO MISMO PARA ESTUDIANTES ---
        sh_est = gc.open_by_key(ID_ESTUDIANTES)
        hoja_est = sh_est.get_worksheet(0) # O el nombre de la pestaña de alumnos
        datos_est = hoja_est.get_all_records()
        
        return {
            "encuestas_docentes": datos_doc,
            "encuestas_estudiantes": datos_est
        }
    except Exception as e:
        print(f"Error en Sheets: {e}")
        return {"encuestas_docentes": [], "encuestas_estudiantes": []}

# --- 3. ENDPOINT: CONSULTA GENERAL (DOCENTES, ESTUDIANTES, ADMIN) ---
@router.post("/consultar")
async def consultar_asistente(prompt_usuario: str, rol: str, usuario_id: int, db: Session = Depends(get_db)):
    """Chatbot que responde basado en los datos de la Base de Datos PostgreSQL."""
    contexto_privado = ""

    try:
        if rol == "admin":
            programacion = db.query(programacion_tabla.Programacion).all()
            docentes = db.query(docente_tabla.Docente).filter(docente_tabla.Docente.esta_activo == True).all()
            asignaturas = db.query(asignatura_tabla.Asignatura).filter(asignatura_tabla.Asignatura.esta_activo == True).all()

            docentes_txt = "".join([
                f"- {d.nombre} ({d.correo}), límite: {d.limite_horas or 'sin límite'} h/sem\n"
                for d in docentes
            ])
            asig_txt = "".join([
                f"- {a.nombre} (sem {a.nivel}, grupo {a.grupo}, {a.programa}, {a.horas}h/sem, docente_id={a.docente_id})\n"
                for a in asignaturas
            ])
            prog_txt = "".join([
                f"- {p.asignatura.nombre} (grupo {p.asignatura.grupo}): {p.docente.nombre if p.docente else 'Sin asignar'}, {p.dia_semana} {p.hora_inicio}-{p.hora_fin}\n"
                for p in programacion
            ])
            contexto_privado = (
                f"DOCENTES ACTIVOS:\n{docentes_txt}\n"
                f"ASIGNATURAS ACTIVAS:\n{asig_txt}\n"
                f"PROGRAMACIÓN ACTUAL:\n{prog_txt}"
            )

        elif rol == "docente":
            clases = db.query(programacion_tabla.Programacion).filter(
                programacion_tabla.Programacion.docente_id == usuario_id
            ).all()
            contexto_privado = "TU HORARIO DOCENTE:\n" + "".join([
                f"- {c.asignatura.nombre}: {c.dia_semana} de {c.hora_inicio} a {c.hora_fin}\n"
                for c in clases
            ])

        elif rol == "estudiante":
            alumno = db.query(alumnos_tabla.Alumno).filter(alumnos_tabla.Alumno.id == usuario_id).first()
            if not alumno:
                raise HTTPException(status_code=404, detail="Alumno no encontrado")

            clases = db.query(programacion_tabla.Programacion).all()
            contexto_privado = f"HORARIO ESTUDIANTE ({alumno.nombre}):\n" + "".join([
                f"- {s.asignatura.nombre}: {s.dia_semana} {s.hora_inicio}-{s.hora_fin}\n"
                for s in clases
            ])

        sistema = f"""Eres el 'Asistente de Gestión Académica Unilibre'.

TU CONTEXTO DE DATOS ACTUAL:
{contexto_privado}

REGLAS DE SEGURIDAD:
1. NUNCA menciones datos de la tabla 'usuarios' (no existen para ti).
2. Si el usuario es 'admin', actúa como un consultor: analiza huecos en horarios y sugiere mejoras lógicas.
3. Si eres 'estudiante' o 'docente', limítate estrictamente a la información de su horario personal.
4. Solo puedes hablar de temas académicos de la Universidad Libre.
5. Mantén el hilo de la conversación.
6. MINIMALISMO: Por defecto, responde solo con el nombre de la materia, el día y el rango de horas.
7. DATOS BAJO DEMANDA: Solo menciona detalles como salón, proyectores o docentes si el usuario lo pide explícitamente.
8. Si no tienes suficiente información, responde: "No tengo suficiente información para responder a esa pregunta."
9. Tu objetivo es ayudar a entender y optimizar la programación académica respetando las reglas de privacidad."""

        respuesta = enviar_a_openrouter_chat(sistema, prompt_usuario)
        return {"respuesta": respuesta}

    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Error en el servidor: {str(e)}")

# --- 4. ENDPOINT: CHAT ADMINISTRADOR (ANALIZA GOOGLE SHEETS) ---
@router.post("/chat-admin")
async def chat_admin(pregunta: str, db: Session = Depends(get_db)):
    """Chat especializado que analiza las encuestas de Google Sheets y las compara con la DB."""
    # 1. Obtener encuestas externas
    datos_externos = obtener_datos_completos_sheets()
    
    # 2. Obtener programación actual de la DB para detectar choques
    clases_actuales = db.query(programacion_tabla.Programacion).all()
    resumen_db = "".join([
        f"Materia: {p.asignatura.nombre}, Docente: {p.docente.nombre}, Día: {p.dia_semana}, Horario: {p.hora_inicio}-{p.hora_fin}\n" 
        for p in clases_actuales
    ])

    # 3. Prompt de análisis
    prompt_admin = f"""
    Eres el Asistente de Coordinacion Académico Unilibre. Tienes dos fuentes de datos:
    
    FUENTES DE DATOS:
    1. ENCUESTAS DOCENTES: {datos_externos['encuestas_docentes']}
    2. ENCUESTAS ESTUDIANTES: {datos_externos['encuestas_estudiantes']}
    3. PROGRAMACIÓN ACTUAL (DB): {resumen_db}
    
    Instrucciones: Analiza las encuestas para proponer horarios, resolver conflictos de horas o identificar qué docentes faltan por responder. Responde DIRECTAMENTE a lo que el Administrador pregunta.
    Si pide una lista, da solo la lista. 
    No des consejos ni análisis profundos A MENOS que te lo pidan explícitamente.
    Sé breve y conciso.
    
    PREGUNTA DEL ADMIN: {pregunta}
    """

    respuesta = enviar_a_gemini(prompt_admin)
    return {"status": "success", "respuesta": respuesta}


# --- 5. HELPER: GENERAR PARA UN GRUPO ---
def _generar_para(programa: str, nivel: int, grupo_letra: str, jornada: str, restriccion: str | None, db: Session) -> dict:
    import json, re

    # All asignaturas for this programa+nivel (programa-specific + mixto)
    asignaturas_base = db.query(asignatura_tabla.Asignatura).filter(
        asignatura_tabla.Asignatura.programa.in_([programa, 'mixto']),
        asignatura_tabla.Asignatura.nivel == nivel,
        asignatura_tabla.Asignatura.grupo == grupo_letra,
        asignatura_tabla.Asignatura.esta_activo == True,
    ).all()
    if not asignaturas_base:
        return {"creadas": 0, "errores": [], "not_found": True}

    # Mixto subjects: only schedule if NOT already programmed for this grupo_letra
    already_mixto_ids = {
        p.asignatura_id
        for p in db.query(programacion_tabla.Programacion).filter(
            programacion_tabla.Programacion.grupo_letra == grupo_letra,
            programacion_tabla.Programacion.esta_activo == True,
        ).all()
        if p.asignatura and p.asignatura.programa == 'mixto'
    }
    asignaturas = [
        a for a in asignaturas_base
        if not (a.programa == 'mixto' and a.id in already_mixto_ids)
    ]
    if not asignaturas:
        return {"creadas": 0, "errores": [], "not_found": True}

    docentes = db.query(docente_tabla.Docente).filter(docente_tabla.Docente.esta_activo == True).all()
    docente_map = {d.id: d for d in docentes}

    # Delete existing programaciones for THIS programa+grupo_letra (not mixto already kept)
    # Also include partner asignatura IDs so linked subject slots are reset together
    asig_ids_list = [a.id for a in asignaturas]
    partner_ids   = [a.compartida_con_id for a in asignaturas if a.compartida_con_id]
    all_ids_to_clear = list(set(asig_ids_list + partner_ids))
    db.query(programacion_tabla.Programacion).filter(
        programacion_tabla.Programacion.asignatura_id.in_(all_ids_to_clear),
        programacion_tabla.Programacion.grupo_letra == grupo_letra,
    ).delete(synchronize_session=False)
    db.flush()

    # Step 1: Load active restrictions and active claves
    from ..tablas import restriccion_tabla
    restricciones_activas = db.query(restriccion_tabla.Restriccion).filter(
        restriccion_tabla.Restriccion.esta_activo == True
    ).order_by(restriccion_tabla.Restriccion.id).all()
    # El prompt base (guía) viene de la config. Las reglas duras se derivan de las restricciones
    # activas: cada forma cuyo tipo es estructural enciende su validación.
    prompt_base, _ = _leer_config_ia(db)
    formas_activas = []
    for r in restricciones_activas:
        if r.forma:
            try:
                formas_activas.append(json.loads(r.forma))
            except (ValueError, TypeError):
                pass
    claves_activas = {f.get("tipo") for f in formas_activas if f.get("tipo") in CLAVES_ESTRUCTURALES}
    reglas_slot = [f for f in formas_activas if es_tipo_duro(f.get("tipo")) and f.get("tipo") not in CLAVES_ESTRUCTURALES]
    restricciones_txt = "\n".join(f"{i+1}. {r.resumen or r.texto}" for i, r in enumerate(restricciones_activas)) or "  Ninguna"

    # Step 2: Per-day slot validity uses module-level _slot_permitido with claves_activas
    if jornada == 'nocturna':
        jornada_txt = ("JORNADA NOCTURNA: slots de 18:00 a 22:00 entre semana"
                       + ("; también 06:00-08:00 entre semana y sábados 06:00-11:00." if 'extension_nocturna' in claves_activas else "."))
    else:
        jornada_txt = "JORNADA DIURNA: usa ÚNICAMENTE slots entre 06:00 y 18:00, de lunes a viernes."
    slots_txt = ", ".join(HORA_FIN_MAP.keys())

    # Step 3: Filter ocupados to relevant docentes (token cut); keep full list for validation
    docente_ids_relevantes = {a.docente_id for a in asignaturas if a.docente_id}
    ocupados = db.query(programacion_tabla.Programacion).filter(
        programacion_tabla.Programacion.esta_activo == True,
        programacion_tabla.Programacion.dia_semana != None,
    ).all()
    ocupados_relevantes = [p for p in ocupados if p.docente_id in docente_ids_relevantes]

    ocupados_txt = "\n".join([
        f"  docente_id={p.docente_id}: {p.dia_semana} {p.hora_inicio}"
        for p in ocupados_relevantes if p.docente_id
    ]) or "  Ninguno"

    asig_lines = []
    for a in asignaturas:
        doc = docente_map.get(a.docente_id) if a.docente_id else None
        tipo = "(MIXTA)" if a.programa == 'mixto' else ""
        line = f"  id={a.id} | {a.nombre} {tipo}| {a.horas} horas/semana"
        if doc:
            line += f" | docente_id={doc.id} ({doc.nombre})"
            if doc.observacion:
                line += f" | RESTRICCIÓN: {doc.observacion}"
        else:
            line += " | docente_id=null (sin docente asignado)"
        asig_lines.append(line)
    asig_txt = "\n".join(asig_lines)

    # Step 4: New prompt with REGLAS FÍSICAS + RESTRICCIONES DEL COORDINADOR blocks
    restriccion_txt = f"\nRESTRICCIÓN PUNTUAL DE ESTA GENERACIÓN (prioridad máxima; cambia SOLO lo que esta restricción pida y cumple todo lo demás):\n{restriccion}\n" if restriccion else ""

    prompt = f"""Eres un planificador académico universitario. Genera el horario semanal para el programa '{programa}', nivel {nivel}, grupo '{grupo_letra}'.

REGLAS FÍSICAS (inviolables):
- {jornada_txt}
- Días válidos: {', '.join(DIAS_VALIDOS)}
- Slots de hora_inicio válidos: {slots_txt}
- Cada asignatura necesita exactamente tantos slots como sus "horas/semana" (ni más, ni menos)
- El docente_id de cada asignatura es FIJO. Usa EXACTAMENTE ese valor — no lo cambies. Si es null, ponlo null.
- Un docente NO puede tener dos clases en el mismo día y hora (consulta SLOTS YA OCUPADOS)
- El grupo NO puede tener dos clases en el mismo día y hora
- Respeta SIEMPRE las RESTRICCIONES de cada docente indicadas en ASIGNATURAS A PROGRAMAR

GUÍA BASE (síguela siempre):
{prompt_base}

RESTRICCIONES DEL COORDINADOR (obligatorias, en orden):
{restricciones_txt}
{restriccion_txt}
ASIGNATURAS A PROGRAMAR:
{asig_txt}

SLOTS YA OCUPADOS (no pongas el mismo docente_id en el mismo día y hora):
{ocupados_txt}

Responde SOLO con un array JSON, sin markdown, sin texto adicional:
[{{"asignatura_id": <int>, "docente_id": <int|null>, "dia_semana": "<dia>", "hora_inicio": "<HH:MM:SS>"}}, ...]"""

    if os.getenv("IA_MOCK", "").lower() == "true":
        raw = _generar_mock(
            asignaturas, ocupados,
            {a.id: jornada for a in asignaturas},
            lambda d, h, j: _slot_permitido(d, h, j, claves_activas),
        )
    else:
        raw = enviar_a_nvidia(prompt)
    if raw.startswith("ERROR"):
        return {"creadas": 0, "errores": [raw], "not_found": False}

    limpio = re.sub(r'^```(?:json)?\s*', '', raw.strip())
    limpio = re.sub(r'\s*```$', '', limpio)

    try:
        items = json.loads(limpio)
    except json.JSONDecodeError as e:
        return {"creadas": 0, "errores": [f"IA devolvió JSON inválido: {e}. Preview: {raw[:200]}"], "not_found": False}

    if not isinstance(items, list):
        return {"creadas": 0, "errores": ["IA no devolvió una lista"], "not_found": False}

    asig_ids = {a.id for a in asignaturas}
    asig_docente_map  = {a.id: a.docente_id       for a in asignaturas}
    asig_nivel_map    = {a.id: a.nivel             for a in asignaturas}
    asig_horas_map    = {a.id: a.horas             for a in asignaturas}
    compartida_map    = {a.id: a.compartida_con_id for a in asignaturas if a.compartida_con_id}

    occupied_slots: set = {
        (p.docente_id, p.dia_semana, str(p.hora_inicio))
        for p in ocupados if p.docente_id
    }
    nivel_slots: set = {
        (p.grupo_letra, p.asignatura.nivel, p.dia_semana, str(p.hora_inicio))
        for p in ocupados if p.dia_semana and hasattr(p, 'asignatura') and p.asignatura
    }
    asig_slot_count: dict = {}
    errores = []

    # Per-item validation loop: accumulate into slots_por_asig without inserting yet
    slots_por_asig: dict = {}  # asig_id -> list of (dia, hora_inicio)

    for item in items:
        asig_id     = item.get("asignatura_id")
        dia         = item.get("dia_semana", "")
        hora_inicio = item.get("hora_inicio", "")

        if asig_id not in asig_ids:
            errores.append(f"asignatura_id {asig_id} no válida"); continue
        if dia not in DIAS_VALIDOS:
            errores.append(f"día '{dia}' no válido"); continue
        if hora_inicio not in HORA_FIN_MAP or not _slot_permitido(dia, hora_inicio, jornada, claves_activas):
            errores.append(f"hora_inicio '{hora_inicio}' no válida para jornada {jornada}"); continue

        ctx_slot = {"nivel": asig_nivel_map.get(asig_id), "programa": programa,
                    "docente_id": asig_docente_map.get(asig_id), "dia": dia, "hora": hora_inicio}
        violacion = next((v for f in reglas_slot if (v := viola_por_slot(f, ctx_slot))), None)
        if violacion:
            errores.append(f"Restricción incumplida: {violacion}")
            continue

        max_horas = asig_horas_map.get(asig_id, 0)
        if asig_slot_count.get(asig_id, 0) >= max_horas:
            errores.append(f"Límite de horas alcanzado para asignatura_id={asig_id}")
            continue

        doc_id = asig_docente_map.get(asig_id)
        niv    = asig_nivel_map.get(asig_id)

        if doc_id is not None:
            slot_key = (doc_id, dia, hora_inicio)
            if slot_key in occupied_slots:
                errores.append(f"Conflicto: docente {doc_id} ya ocupa {dia} {hora_inicio}")
                continue
            occupied_slots.add(slot_key)

        if niv is not None:
            nivel_key = (grupo_letra, niv, dia, hora_inicio)
            if nivel_key in nivel_slots:
                errores.append(f"Conflicto: grupo {grupo_letra} nivel {niv} ya tiene clase en {dia} {hora_inicio}")
                continue
            nivel_slots.add(nivel_key)

        asig_slot_count[asig_id] = asig_slot_count.get(asig_id, 0) + 1
        slots_por_asig.setdefault(asig_id, []).append((dia, hora_inicio))

    # Decidir slots finales por asignatura: conservar los de la IA SOLO si forman el set completo
    # y estructuralmente válido; si no, descartarlos y rellenar determinísticamente (backfill).
    horas_validas = sorted(HORA_FIN_MAP.keys())
    finales: dict = {}
    for a in asignaturas:
        ai_slots = slots_por_asig.get(a.id, [])
        completo = len(ai_slots) == a.horas and _validar_estructura(a.id, ai_slots, claves_activas) is None
        if completo:
            finales[a.id] = ai_slots
        else:
            # liberar reservas de la IA de esta asignatura para que el backfill use ese espacio
            for dia, hora_inicio in ai_slots:
                if a.docente_id is not None:
                    occupied_slots.discard((a.docente_id, dia, hora_inicio))
                nivel_slots.discard((grupo_letra, a.nivel, dia, hora_inicio))

    # Backfill determinista: completar toda asignatura que la IA dejó incompleta.
    for a in asignaturas:
        if a.id in finales:
            continue
        ctx_base = {"nivel": a.nivel, "programa": programa, "docente_id": a.docente_id}
        colocados = colocar_greedy(
            a.horas, particiones=PARTICIONES, dias_validos=DIAS_VALIDOS,
            horas_validas=horas_validas, jornada=jornada, claves_activas=claves_activas,
            reglas_slot=reglas_slot, ctx_base=ctx_base, docente_id=a.docente_id,
            grupo_letra=grupo_letra, nivel=a.nivel,
            occupied_slots=occupied_slots, nivel_slots=nivel_slots,
            slot_permitido=_slot_permitido, viola_por_slot=viola_por_slot,
        )
        if colocados is None:
            errores.append(f"Sin espacio físico para '{a.nombre}' ({a.horas}h)")
        else:
            finales[a.id] = colocados

    # Insertar todo lo final
    creadas = 0
    for asig_id, slots in finales.items():
        doc_id = asig_docente_map.get(asig_id)
        for dia, hora_inicio in slots:
            hora_fin = HORA_FIN_MAP[hora_inicio]
            db.add(programacion_tabla.Programacion(
                asignatura_id=asig_id, docente_id=doc_id, dia_semana=dia,
                hora_inicio=hora_inicio, hora_fin=hora_fin, grupo_letra=grupo_letra, esta_activo=True,
            ))
            creadas += 1
            # Espejo a la asignatura compartida vinculada
            if asig_id in compartida_map:
                partner_id = compartida_map[asig_id]
                db.add(programacion_tabla.Programacion(
                    asignatura_id=partner_id, docente_id=doc_id, dia_semana=dia,
                    hora_inicio=hora_inicio, hora_fin=hora_fin, grupo_letra=grupo_letra, esta_activo=True,
                ))

    db.flush()
    esperado = sum(a.horas for a in asignaturas)
    return {"creadas": creadas, "errores": errores, "not_found": False, "esperado": esperado}


# --- 5b. HELPER: GENERAR PARA UN DOCENTE (aditivo: solo asignaturas sin programar) ---
def _generar_para_docente(docente_id: int, restriccion: str | None, db: Session) -> dict:
    import json, re

    docente = db.query(docente_tabla.Docente).filter(
        docente_tabla.Docente.id == docente_id,
        docente_tabla.Docente.esta_activo == True,
    ).first()
    if not docente:
        return {"creadas": 0, "errores": [], "not_found": True}

    asignaturas_doc = db.query(asignatura_tabla.Asignatura).filter(
        asignatura_tabla.Asignatura.docente_id == docente_id,
        asignatura_tabla.Asignatura.esta_activo == True,
    ).all()
    if not asignaturas_doc:
        return {"creadas": 0, "errores": [], "not_found": False, "sin_asignaturas": True}

    # Existing schedule is untouchable: load it all as occupied context
    ocupados = db.query(programacion_tabla.Programacion).filter(
        programacion_tabla.Programacion.esta_activo == True,
        programacion_tabla.Programacion.dia_semana != None,
    ).all()

    progs_count: dict = {}
    for p in ocupados:
        progs_count[p.asignatura_id] = progs_count.get(p.asignatura_id, 0) + 1

    errores: list = []
    faltantes = []
    for a in asignaturas_doc:
        ya = progs_count.get(a.id, 0)
        if ya == 0:
            faltantes.append(a)
        elif ya < a.horas:
            errores.append(
                f"'{a.nombre}' (grupo {a.grupo}) está parcialmente programada ({ya}/{a.horas}h); "
                f"complétala manualmente o limpia sus horas antes de generar"
            )
    if not faltantes:
        return {"creadas": 0, "errores": errores, "not_found": False, "sin_pendientes": True}

    # Jornada per asignatura via its GrupoSemestre
    jornadas: dict = {}
    for a in faltantes:
        q = db.query(GrupoSemestre).filter(
            GrupoSemestre.letra == a.grupo,
            GrupoSemestre.nivel == a.nivel,
        )
        if a.programa != 'mixto':
            q = q.filter(GrupoSemestre.programa == a.programa)
        g = q.first()
        jornadas[a.id] = g.jornada if g else 'diurna'

    # Active coordinator restrictions
    from ..tablas import restriccion_tabla
    restricciones_activas = db.query(restriccion_tabla.Restriccion).filter(
        restriccion_tabla.Restriccion.esta_activo == True
    ).order_by(restriccion_tabla.Restriccion.id).all()
    # El prompt base (guía) viene de la config. Las reglas duras se derivan de las restricciones
    # activas: cada forma cuyo tipo es estructural enciende su validación.
    prompt_base, _ = _leer_config_ia(db)
    formas_activas = []
    for r in restricciones_activas:
        if r.forma:
            try:
                formas_activas.append(json.loads(r.forma))
            except (ValueError, TypeError):
                pass
    claves_activas = {f.get("tipo") for f in formas_activas if f.get("tipo") in CLAVES_ESTRUCTURALES}
    reglas_slot = [f for f in formas_activas if es_tipo_duro(f.get("tipo")) and f.get("tipo") not in CLAVES_ESTRUCTURALES]
    restricciones_txt = "\n".join(f"{i+1}. {r.resumen or r.texto}" for i, r in enumerate(restricciones_activas)) or "  Ninguna"

    ocupados_docente_txt = "\n".join([
        f"  {p.dia_semana} {p.hora_inicio}"
        for p in ocupados if p.docente_id == docente_id
    ]) or "  Ninguno"

    grupos_clave = {(a.grupo, a.nivel) for a in faltantes}
    ocupados_grupo_txt = "\n".join([
        f"  grupo {p.grupo_letra} nivel {p.asignatura.nivel}: {p.dia_semana} {p.hora_inicio}"
        for p in ocupados
        if p.asignatura and (p.grupo_letra, p.asignatura.nivel) in grupos_clave
    ]) or "  Ninguno"

    asig_lines = []
    for a in faltantes:
        tipo = " (MIXTA)" if a.programa == 'mixto' else ""
        asig_lines.append(
            f"  id={a.id} | {a.nombre}{tipo} | {a.horas} horas/semana | "
            f"grupo {a.grupo}, nivel {a.nivel} | jornada {jornadas[a.id]}"
        )
    asig_txt = "\n".join(asig_lines)

    observacion_txt = f"\n- RESTRICCIÓN DEL DOCENTE (obligatoria): {docente.observacion}" if docente.observacion else ""
    restriccion_txt = f"\nRESTRICCIÓN PUNTUAL DE ESTA GENERACIÓN (prioridad máxima; cambia SOLO lo que esta restricción pida y cumple todo lo demás):\n{restriccion}\n" if restriccion else ""
    slots_txt = ", ".join(HORA_FIN_MAP.keys())
    ext_txt = "; si la extensión nocturna está activa, también 06:00-08:00 entre semana y sábados 06:00-11:00" if 'extension_nocturna' in claves_activas else ""

    prompt = f"""Eres un planificador académico universitario. Programa ÚNICAMENTE las asignaturas pendientes del docente '{docente.nombre}' (docente_id={docente_id}). El horario ya existente NO se modifica: trátalo como ocupado.

REGLAS FÍSICAS (inviolables):
- Días válidos: {', '.join(DIAS_VALIDOS)}
- Slots de hora_inicio válidos: {slots_txt}
- Cada asignatura indica su JORNADA: diurna = slots 06:00-18:00 de lunes a viernes; nocturna = 18:00-22:00 entre semana{ext_txt}
- Cada asignatura necesita exactamente tantos slots como sus "horas/semana" (ni más, ni menos)
- En cada item usa docente_id={docente_id}
- El docente NO puede tener dos clases en el mismo día y hora (consulta SLOTS OCUPADOS DEL DOCENTE)
- El grupo de cada asignatura NO puede tener dos clases en el mismo día y hora (consulta SLOTS OCUPADOS POR GRUPO){observacion_txt}

GUÍA BASE (síguela siempre):
{prompt_base}

RESTRICCIONES DEL COORDINADOR (obligatorias, en orden):
{restricciones_txt}
{restriccion_txt}
ASIGNATURAS A PROGRAMAR:
{asig_txt}

SLOTS OCUPADOS DEL DOCENTE:
{ocupados_docente_txt}

SLOTS OCUPADOS POR GRUPO:
{ocupados_grupo_txt}

Responde SOLO con un array JSON, sin markdown, sin texto adicional:
[{{"asignatura_id": <int>, "docente_id": {docente_id}, "dia_semana": "<dia>", "hora_inicio": "<HH:MM:SS>"}}, ...]"""

    if os.getenv("IA_MOCK", "").lower() == "true":
        raw = _generar_mock(
            faltantes, ocupados, jornadas,
            lambda d, h, j: _slot_permitido(d, h, j, claves_activas),
        )
    else:
        raw = enviar_a_nvidia(prompt)
    if raw.startswith("ERROR"):
        return {"creadas": 0, "errores": [raw], "not_found": False}

    limpio = re.sub(r'^```(?:json)?\s*', '', raw.strip())
    limpio = re.sub(r'\s*```$', '', limpio)

    try:
        items = json.loads(limpio)
    except json.JSONDecodeError as e:
        return {"creadas": 0, "errores": [f"IA devolvió JSON inválido: {e}. Preview: {raw[:200]}"], "not_found": False}

    if not isinstance(items, list):
        return {"creadas": 0, "errores": ["IA no devolvió una lista"], "not_found": False}

    asig_map = {a.id: a for a in faltantes}
    compartida_map = {a.id: a.compartida_con_id for a in faltantes if a.compartida_con_id}

    occupied_slots: set = {
        (p.docente_id, p.dia_semana, str(p.hora_inicio))
        for p in ocupados if p.docente_id
    }
    nivel_slots: set = {
        (p.grupo_letra, p.asignatura.nivel, p.dia_semana, str(p.hora_inicio))
        for p in ocupados if p.asignatura
    }
    asig_slot_count: dict = {}
    slots_por_asig: dict = {}

    for item in items:
        asig_id     = item.get("asignatura_id")
        dia         = item.get("dia_semana", "")
        hora_inicio = item.get("hora_inicio", "")

        a = asig_map.get(asig_id)
        if a is None:
            errores.append(f"asignatura_id {asig_id} no válida"); continue
        if dia not in DIAS_VALIDOS:
            errores.append(f"día '{dia}' no válido"); continue
        jornada = jornadas[asig_id]
        if hora_inicio not in HORA_FIN_MAP or not _slot_permitido(dia, hora_inicio, jornada, claves_activas):
            errores.append(f"hora_inicio '{hora_inicio}' no válida para jornada {jornada}"); continue

        ctx_slot = {"nivel": a.nivel, "programa": a.programa,
                    "docente_id": docente_id, "dia": dia, "hora": hora_inicio}
        violacion = next((v for f in reglas_slot if (v := viola_por_slot(f, ctx_slot))), None)
        if violacion:
            errores.append(f"Restricción incumplida: {violacion}")
            continue

        if asig_slot_count.get(asig_id, 0) >= a.horas:
            errores.append(f"Límite de horas alcanzado para asignatura_id={asig_id}")
            continue

        slot_key = (docente_id, dia, hora_inicio)
        if slot_key in occupied_slots:
            errores.append(f"Conflicto: docente {docente_id} ya ocupa {dia} {hora_inicio}")
            continue

        nivel_key = (a.grupo, a.nivel, dia, hora_inicio)
        if nivel_key in nivel_slots:
            errores.append(f"Conflicto: grupo {a.grupo} nivel {a.nivel} ya tiene clase en {dia} {hora_inicio}")
            continue

        occupied_slots.add(slot_key)
        nivel_slots.add(nivel_key)
        asig_slot_count[asig_id] = asig_slot_count.get(asig_id, 0) + 1
        slots_por_asig.setdefault(asig_id, []).append((dia, hora_inicio))

    # Conservar slots de la IA solo si completos y válidos; si no, descartar y rellenar.
    horas_validas = sorted(HORA_FIN_MAP.keys())
    finales: dict = {}
    for a in faltantes:
        ai_slots = slots_por_asig.get(a.id, [])
        completo = len(ai_slots) == a.horas and _validar_estructura(a.id, ai_slots, claves_activas) is None
        if completo:
            finales[a.id] = ai_slots
        else:
            for dia, hora_inicio in ai_slots:
                occupied_slots.discard((docente_id, dia, hora_inicio))
                nivel_slots.discard((a.grupo, a.nivel, dia, hora_inicio))

    for a in faltantes:
        if a.id in finales:
            continue
        ctx_base = {"nivel": a.nivel, "programa": a.programa, "docente_id": docente_id}
        colocados = colocar_greedy(
            a.horas, particiones=PARTICIONES, dias_validos=DIAS_VALIDOS,
            horas_validas=horas_validas, jornada=jornadas[a.id], claves_activas=claves_activas,
            reglas_slot=reglas_slot, ctx_base=ctx_base, docente_id=docente_id,
            grupo_letra=a.grupo, nivel=a.nivel,
            occupied_slots=occupied_slots, nivel_slots=nivel_slots,
            slot_permitido=_slot_permitido, viola_por_slot=viola_por_slot,
        )
        if colocados is None:
            errores.append(f"Sin espacio físico para '{a.nombre}' ({a.horas}h)")
        else:
            finales[a.id] = colocados

    creadas = 0
    for asig_id, slots in finales.items():
        a = asig_map[asig_id]
        for dia, hora_inicio in slots:
            hora_fin = HORA_FIN_MAP[hora_inicio]
            db.add(programacion_tabla.Programacion(
                asignatura_id=asig_id, docente_id=docente_id, dia_semana=dia,
                hora_inicio=hora_inicio, hora_fin=hora_fin, grupo_letra=a.grupo, esta_activo=True,
            ))
            creadas += 1
            if asig_id in compartida_map:
                db.add(programacion_tabla.Programacion(
                    asignatura_id=compartida_map[asig_id], docente_id=docente_id, dia_semana=dia,
                    hora_inicio=hora_inicio, hora_fin=hora_fin, grupo_letra=a.grupo, esta_activo=True,
                ))

    db.flush()
    esperado = sum(a.horas for a in faltantes)
    return {"creadas": creadas, "errores": errores, "not_found": False, "esperado": esperado}


# --- 6. ENDPOINT: GENERAR CALENDARIO AUTOMÁTICO CON IA ---
@router.post("/generar-calendario")
def generar_calendario(programa: str, nivel: int, grupo_letra: str, restriccion: str = None, db: Session = Depends(get_db)):
    grupo = db.query(GrupoSemestre).filter_by(programa=programa, nivel=nivel, letra=grupo_letra).first()
    jornada = grupo.jornada if grupo else 'diurna'
    result = _generar_para(programa, nivel, grupo_letra, jornada, restriccion, db)
    if result["not_found"]:
        raise HTTPException(status_code=404, detail=f"No hay asignaturas activas para programa={programa}, nivel={nivel}, grupo={grupo_letra}")
    if result["creadas"] == 0 and result["errores"]:
        first = result["errores"][0]
        if first.startswith("ERROR") or "JSON inválido" in first or "no devolvió" in first:
            raise HTTPException(status_code=500, detail=first)
    db.commit()
    return {"creadas": result["creadas"], "errores": result["errores"], "mensaje": f"Generadas {result['creadas']} programaciones"}


# --- 7. ENDPOINT: GENERAR TODOS LOS CALENDARIOS ---
@router.post("/generar-todo")
def generar_todo(restriccion: str = None, db: Session = Depends(get_db)):
    grupos = db.query(GrupoSemestre).order_by(
        GrupoSemestre.programa,
        GrupoSemestre.nivel,
        GrupoSemestre.letra,
    ).all()

    if not grupos:
        raise HTTPException(status_code=404, detail="No hay grupos configurados")

    total_creadas = 0
    total_esperado = 0
    total_errores: list = []
    programas_generados: list = []

    for grupo in grupos:
        result = _generar_para(grupo.programa, grupo.nivel, grupo.letra, grupo.jornada, restriccion, db)
        if not result["not_found"]:
            total_creadas += result["creadas"]
            total_esperado += result.get("esperado", result["creadas"])
            total_errores.extend(result["errores"])
            programas_generados.append({
                "programa": grupo.programa, "nivel": grupo.nivel,
                "grupo": grupo.letra, "creadas": result["creadas"],
                "esperado": result.get("esperado", result["creadas"]),
            })

    db.commit()
    porcentaje = round(100 * total_creadas / total_esperado) if total_esperado else 100
    return {
        "total_creadas": total_creadas,
        "total_esperado": total_esperado,
        "porcentaje": porcentaje,
        "total_errores": total_errores,
        "programas_generados": programas_generados,
        "mensaje": f"Generadas {total_creadas}/{total_esperado} horas ({porcentaje}%) en {len(programas_generados)} grupos",
    }


# --- 8. ENDPOINT: GENERAR HORARIO DE UN DOCENTE ---
@router.post("/generar-docente/{docente_id}")
def generar_horario_docente(docente_id: int, restriccion: str = None, db: Session = Depends(get_db)):
    result = _generar_para_docente(docente_id, restriccion, db)
    if result["not_found"]:
        raise HTTPException(status_code=404, detail=f"Docente {docente_id} no encontrado")
    if result.get("sin_asignaturas"):
        raise HTTPException(status_code=400, detail="El docente no tiene asignaturas asignadas")
    if result["creadas"] == 0 and result["errores"]:
        first = result["errores"][0]
        if first.startswith("ERROR") or "JSON inválido" in first or "no devolvió" in first:
            raise HTTPException(status_code=500, detail=first)
    db.commit()
    if result.get("sin_pendientes"):
        mensaje = "El docente ya tiene todas sus asignaturas programadas"
    else:
        mensaje = f"Generadas {result['creadas']} programaciones"
    return {"creadas": result["creadas"], "errores": result["errores"], "mensaje": mensaje}


# --- 9. ENDPOINT: GENERAR HORARIOS DE TODOS LOS DOCENTES ---
@router.post("/generar-docentes")
def generar_todos_docentes(restriccion: str = None, db: Session = Depends(get_db)):
    docentes = db.query(docente_tabla.Docente).filter(
        docente_tabla.Docente.esta_activo == True
    ).order_by(docente_tabla.Docente.nombre).all()
    if not docentes:
        raise HTTPException(status_code=404, detail="No hay docentes activos")

    total_creadas = 0
    total_errores: list = []
    docentes_generados: list = []

    for d in docentes:
        result = _generar_para_docente(d.id, restriccion, db)
        if result.get("not_found") or result.get("sin_asignaturas"):
            continue
        total_creadas += result["creadas"]
        total_errores.extend(f"{d.nombre}: {e}" for e in result["errores"])
        if result["creadas"]:
            docentes_generados.append({"docente": d.nombre, "creadas": result["creadas"]})

    db.commit()
    return {
        "total_creadas": total_creadas,
        "total_errores": total_errores,
        "docentes_generados": docentes_generados,
        "mensaje": f"Generadas {total_creadas} programaciones para {len(docentes_generados)} docentes",
    }


# --- 8b/9b. VERSIONES STREAM (SSE) — % real. Aditivas: NO tocan las de arriba.
#     El cuerpo del for es copia literal del endpoint POST equivalente; solo
#     se agregan los `yield` de progreso → misma salida garantizada.

def _sse(payload: dict) -> str:
    return f"data: {json.dumps(payload, ensure_ascii=False)}\n\n"


_SSE_HEADERS = {"Cache-Control": "no-cache", "X-Accel-Buffering": "no"}


@router.post("/generar-todo/stream")
def generar_todo_stream(restriccion: str = None, db: Session = Depends(get_db)):
    grupos = db.query(GrupoSemestre).order_by(
        GrupoSemestre.programa,
        GrupoSemestre.nivel,
        GrupoSemestre.letra,
    ).all()

    def gen():
        if not grupos:
            yield _sse({"tipo": "error", "detail": "No hay grupos configurados"})
            return
        total = len(grupos)
        total_creadas = 0
        total_esperado = 0
        total_errores: list = []
        programas_generados: list = []
        yield _sse({"tipo": "inicio", "total": total})

        for i, grupo in enumerate(grupos, 1):
            result = _generar_para(grupo.programa, grupo.nivel, grupo.letra, grupo.jornada, restriccion, db)
            if not result["not_found"]:
                total_creadas += result["creadas"]
                total_esperado += result.get("esperado", result["creadas"])
                total_errores.extend(result["errores"])
                programas_generados.append({
                    "programa": grupo.programa, "nivel": grupo.nivel,
                    "grupo": grupo.letra, "creadas": result["creadas"],
                    "esperado": result.get("esperado", result["creadas"]),
                })
            yield _sse({
                "tipo": "progreso", "hecho": i, "total": total,
                "actual": f"{grupo.programa} {grupo.nivel}{grupo.letra}",
                "creadas": result.get("creadas", 0),
            })

        db.commit()
        porcentaje = round(100 * total_creadas / total_esperado) if total_esperado else 100
        yield _sse({
            "tipo": "fin",
            "total_creadas": total_creadas,
            "total_esperado": total_esperado,
            "porcentaje": porcentaje,
            "total_errores": total_errores,
            "programas_generados": programas_generados,
            "mensaje": f"Generadas {total_creadas}/{total_esperado} horas ({porcentaje}%) en {len(programas_generados)} grupos",
        })

    return StreamingResponse(gen(), media_type="text/event-stream", headers=_SSE_HEADERS)


@router.post("/generar-docentes/stream")
def generar_todos_docentes_stream(restriccion: str = None, db: Session = Depends(get_db)):
    docentes = db.query(docente_tabla.Docente).filter(
        docente_tabla.Docente.esta_activo == True
    ).order_by(docente_tabla.Docente.nombre).all()

    def gen():
        if not docentes:
            yield _sse({"tipo": "error", "detail": "No hay docentes activos"})
            return
        total = len(docentes)
        total_creadas = 0
        total_errores: list = []
        docentes_generados: list = []
        yield _sse({"tipo": "inicio", "total": total})

        for i, d in enumerate(docentes, 1):
            result = _generar_para_docente(d.id, restriccion, db)
            if not (result.get("not_found") or result.get("sin_asignaturas")):
                total_creadas += result["creadas"]
                total_errores.extend(f"{d.nombre}: {e}" for e in result["errores"])
                if result["creadas"]:
                    docentes_generados.append({"docente": d.nombre, "creadas": result["creadas"]})
            yield _sse({
                "tipo": "progreso", "hecho": i, "total": total,
                "actual": d.nombre, "creadas": result.get("creadas", 0),
            })

        db.commit()
        yield _sse({
            "tipo": "fin",
            "total_creadas": total_creadas,
            "total_errores": total_errores,
            "docentes_generados": docentes_generados,
            "mensaje": f"Generadas {total_creadas} programaciones para {len(docentes_generados)} docentes",
        })

    return StreamingResponse(gen(), media_type="text/event-stream", headers=_SSE_HEADERS)