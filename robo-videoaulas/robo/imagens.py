"""Ilustrações geradas por outras IAs (decorativas: aberturas, cenários, miniaturas).

Regra do Jair OS: imagem gerada por IA NUNCA carrega informação quantitativa
de física (vetores, gráficos, medidas). Para isso use diagrama/experimento/gráfico.

No roteiro:
  - tipo: imagem
    gerar: { prompt: "laboratório escolar com bancada e luz de fim de tarde", provedor: openai }

Provedores: openai (OPENAI_API_KEY, ROBO_OPENAI_IMAGEM_MODELO, padrão gpt-image-1)
            gemini (GEMINI_API_KEY, ROBO_GEMINI_IMAGEM_MODELO)
"""

from __future__ import annotations

import base64
import hashlib
import os
from pathlib import Path

import requests

ESTILO = (
    "Ilustração vetorial flat, estilo animação educativa moderna, cores vivas e harmoniosas, "
    "formas simples, iluminação suave, sem texto, sem letras, sem números, sem marcas d'água, 16:9."
)


def gerar_imagem(pedido: dict | str, pasta: Path) -> Path:
    if isinstance(pedido, str):
        pedido = {"prompt": pedido}
    prompt = f"{pedido['prompt']}. {pedido.get('estilo', ESTILO)}"
    provedor = pedido.get("provedor", os.environ.get("ROBO_IMAGEM_PROVEDOR", "openai"))
    chave = hashlib.sha256(f"{provedor}|{prompt}".encode()).hexdigest()[:16]
    destino = pasta / f"{chave}.png"
    if destino.exists():
        return destino
    pasta.mkdir(parents=True, exist_ok=True)
    print(f"  🎨 gerando ilustração com {provedor}: {pedido['prompt'][:60]}…")
    dados = _openai(prompt) if provedor == "openai" else _gemini(prompt)
    destino.write_bytes(dados)
    return destino


def _openai(prompt: str) -> bytes:
    chave = os.environ.get("OPENAI_API_KEY")
    if not chave:
        raise RuntimeError("defina OPENAI_API_KEY para gerar imagens com a OpenAI")
    r = requests.post(
        "https://api.openai.com/v1/images/generations",
        headers={"Authorization": f"Bearer {chave}"},
        json={"model": os.environ.get("ROBO_OPENAI_IMAGEM_MODELO", "gpt-image-1"), "prompt": prompt, "size": "1536x1024", "n": 1},
        timeout=300,
    )
    if r.status_code != 200:
        raise RuntimeError(f"OpenAI imagens {r.status_code}: {r.text[:300]}")
    return base64.b64decode(r.json()["data"][0]["b64_json"])


def _gemini(prompt: str) -> bytes:
    chave = os.environ.get("GEMINI_API_KEY")
    if not chave:
        raise RuntimeError("defina GEMINI_API_KEY para gerar imagens com o Gemini")
    modelo = os.environ.get("ROBO_GEMINI_IMAGEM_MODELO", "gemini-2.5-flash-image")
    r = requests.post(
        f"https://generativelanguage.googleapis.com/v1beta/models/{modelo}:generateContent",
        headers={"x-goog-api-key": chave},
        json={"contents": [{"parts": [{"text": prompt}]}], "generationConfig": {"responseModalities": ["IMAGE"]}},
        timeout=300,
    )
    if r.status_code != 200:
        raise RuntimeError(f"Gemini imagens {r.status_code}: {r.text[:300]}")
    for parte in r.json()["candidates"][0]["content"]["parts"]:
        if "inlineData" in parte:
            return base64.b64decode(parte["inlineData"]["data"])
    raise RuntimeError("Gemini não devolveu imagem")
