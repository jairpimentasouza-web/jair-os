"""OpenAI TTS (gpt-4o-mini-tts e sucessores) — aceita instruções de interpretação.

Variáveis: OPENAI_API_KEY, ROBO_OPENAI_TTS_MODELO (padrão gpt-4o-mini-tts).
"""

from __future__ import annotations

import os

import numpy as np
import requests

from robo.fala import Fala
from robo.voz.base import ErroVoz, Provedor, Sintese, decodificar

ESTILO_PADRAO = (
    "Professor brasileiro de física, carismático e claro, sotaque neutro do Brasil. "
    "Ritmo de aula gravada: enfatize termos-chave, faça micro-pausas antes de resultados."
)


class OpenAITTS(Provedor):
    nome = "openai"

    def _frase(self, texto: str) -> np.ndarray:
        chave = os.environ.get("OPENAI_API_KEY")
        if not chave:
            raise ErroVoz("defina OPENAI_API_KEY para usar a voz da OpenAI")
        r = requests.post(
            "https://api.openai.com/v1/audio/speech",
            headers={"Authorization": f"Bearer {chave}"},
            json={
                "model": self.cfg.modelo or os.environ.get("ROBO_OPENAI_TTS_MODELO", "gpt-4o-mini-tts"),
                "voice": self.cfg.voz or "onyx",
                "input": texto,
                "instructions": self.cfg.estilo or ESTILO_PADRAO,
                "response_format": "wav",
                "speed": self.cfg.velocidade,
            },
            timeout=120,
        )
        if r.status_code != 200:
            raise ErroVoz(f"OpenAI TTS {r.status_code}: {r.text[:400]}")
        return decodificar(r.content)

    def sintetizar(self, fala: Fala, antes: str = "", depois: str = "") -> Sintese:
        return self.sintetizar_por_frase(fala)
