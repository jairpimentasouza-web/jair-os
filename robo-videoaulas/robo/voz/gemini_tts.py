"""Gemini TTS — barato para volume; aceita direção de estilo em linguagem natural.

Variáveis: GEMINI_API_KEY, ROBO_GEMINI_TTS_MODELO.
Atenção: o preço do Gemini TTS dobra em 01/01/2027 (notas de pesquisa do Jair OS).
"""

from __future__ import annotations

import base64
import os

import numpy as np
import requests

from robo.fala import Fala
from robo.voz.base import ErroVoz, Provedor, Sintese, decodificar

MODELO_PADRAO = os.environ.get("ROBO_GEMINI_TTS_MODELO", "gemini-3.8-flash-tts")


class GeminiTTS(Provedor):
    nome = "gemini"

    def _frase(self, texto: str) -> np.ndarray:
        chave = os.environ.get("GEMINI_API_KEY")
        if not chave:
            raise ErroVoz("defina GEMINI_API_KEY para usar a voz do Gemini")
        estilo = self.cfg.estilo or "Fale como um professor brasileiro animado e didático"
        modelo = self.cfg.modelo or MODELO_PADRAO
        r = requests.post(
            f"https://generativelanguage.googleapis.com/v1beta/models/{modelo}:generateContent",
            headers={"x-goog-api-key": chave},
            json={
                "contents": [{"parts": [{"text": f"{estilo}: {texto}"}]}],
                "generationConfig": {
                    "responseModalities": ["AUDIO"],
                    "speechConfig": {"voiceConfig": {"prebuiltVoiceConfig": {"voiceName": self.cfg.voz or "Charon"}}},
                },
            },
            timeout=120,
        )
        if r.status_code != 200:
            raise ErroVoz(f"Gemini TTS {r.status_code}: {r.text[:400]}")
        parte = r.json()["candidates"][0]["content"]["parts"][0]["inlineData"]
        return decodificar(base64.b64decode(parte["data"]), formato="s16le", taxa_entrada=24_000)

    def sintetizar(self, fala: Fala, antes: str = "", depois: str = "") -> Sintese:
        return self.sintetizar_por_frase(fala)
