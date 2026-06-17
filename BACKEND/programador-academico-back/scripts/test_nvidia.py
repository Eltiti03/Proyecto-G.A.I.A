"""Diagnóstico aislado del endpoint NVIDIA. Corre fuera de la app:
    cd programador-academico-back ; python scripts/test_nvidia.py
Lee NVIDIA_API_KEY del .env. Prueba 2 escenarios: thinking OFF (rápido) y thinking ON.
"""
import json
import os
import time

import requests
from dotenv import load_dotenv

load_dotenv()

API_KEY = os.getenv("NVIDIA_API_KEY")
BASE_URL = os.getenv("NVIDIA_BASE_URL", "https://integrate.api.nvidia.com/v1")
MODEL = os.getenv("NVIDIA_MODEL", "deepseek-ai/deepseek-v4-flash")

PROMPT = 'Responde solo con este JSON, sin nada mas: {"ok": 1}'


def probar(thinking: bool, effort: str, max_tokens: int):
    etiqueta = f"thinking={thinking} effort={effort} max_tokens={max_tokens}"
    print(f"\n=== {etiqueta} ===")
    if not API_KEY:
        print("  NVIDIA_API_KEY no está en el .env — abortando.")
        return
    body = {
        "model": MODEL,
        "messages": [
            {"role": "system", "content": "Responde ÚNICAMENTE con JSON válido."},
            {"role": "user", "content": PROMPT},
        ],
        "temperature": 1,
        "top_p": 0.95,
        "max_tokens": max_tokens,
        "stream": True,
    }
    if thinking:
        body["chat_template_kwargs"] = {"thinking": True, "reasoning_effort": effort}

    t0 = time.time()
    try:
        resp = requests.post(
            f"{BASE_URL}/chat/completions",
            headers={"Authorization": f"Bearer {API_KEY}", "Content-Type": "application/json"},
            json=body,
            timeout=(15, 120),
            stream=True,
        )
    except Exception as e:
        print(f"  Falló al conectar/enviar tras {time.time()-t0:.1f}s: {e}")
        return

    t_headers = time.time() - t0
    print(f"  status={resp.status_code}  headers en {t_headers:.1f}s")
    if resp.status_code != 200:
        print(f"  cuerpo: {resp.text[:400]}")
        return

    primer_chunk = None
    n_reasoning = 0
    n_content = 0
    contenido = []
    try:
        for linea in resp.iter_lines(decode_unicode=True):
            if not linea or not linea.startswith("data:"):
                continue
            payload = linea[len("data:"):].strip()
            if payload == "[DONE]":
                break
            if primer_chunk is None:
                primer_chunk = time.time() - t0
                print(f"  primer chunk en {primer_chunk:.1f}s")
            try:
                obj = json.loads(payload)
            except ValueError:
                continue
            ch = (obj.get("choices") or [{}])[0]
            delta = ch.get("delta") or {}
            if delta.get("reasoning") or delta.get("reasoning_content"):
                n_reasoning += 1
            if delta.get("content"):
                n_content += 1
                contenido.append(delta["content"])
    except Exception as e:
        print(f"  ERROR durante el stream tras {time.time()-t0:.1f}s: {e}")
        return

    total = time.time() - t0
    print(f"  total={total:.1f}s  chunks_reasoning={n_reasoning}  chunks_content={n_content}")
    print(f"  content final: {''.join(contenido)[:200]!r}")


if __name__ == "__main__":
    print(f"BASE_URL={BASE_URL}")
    print(f"MODEL={MODEL}")
    print(f"API_KEY {'presente' if API_KEY else 'AUSENTE'}")
    probar(thinking=False, effort="low", max_tokens=200)
    probar(thinking=True, effort="low", max_tokens=2000)
    probar(thinking=True, effort="high", max_tokens=16384)
