"""ElevenLabs — a voz premium, com tempos exatos por caractere.

Use a voz clonada do próprio Jair (Professional Voice Clone), com consentimento
registrado e rótulo de "narração gerada por IA" no material. Nunca clonar
voz de aluno.

Variáveis: ELEVENLABS_API_KEY (obrigatória), ROBO_ELEVENLABS_VOZ, ROBO_ELEVENLABS_MODELO.
"""

from __future__ import annotations

import base64
import os
import re

import numpy as np
import requests

from robo.voz.base import ErroVoz, Provedor, decodificar

API = "https://api.elevenlabs.io/v1/text-to-speech/{voz}/with-timestamps"
MODELO_PADRAO = os.environ.get("ROBO_ELEVENLABS_MODELO", "eleven_multilingual_v2")


class ElevenLabs(Provedor):
    nome = "elevenlabs"
    por_bloco = True

    @property
    def aceita_tags(self) -> bool:
        return (self.cfg.modelo or MODELO_PADRAO).startswith(("eleven_v3", "eleven_v4"))

    def _bloco(self, texto: str, palavras: list[str], antes: str, depois: str) -> tuple[np.ndarray, list[tuple[float, float]]]:
        chave = os.environ.get("ELEVENLABS_API_KEY")
        if not chave:
            raise ErroVoz("defina ELEVENLABS_API_KEY para usar a ElevenLabs")
        voz = self.cfg.voz or os.environ.get("ROBO_ELEVENLABS_VOZ")
        if not voz:
            raise ErroVoz("informe voz.voz (voice_id) no roteiro ou ROBO_ELEVENLABS_VOZ")
        modelo = self.cfg.modelo or MODELO_PADRAO
        prefixo = ""
        if self.cfg.estilo and modelo.startswith(("eleven_v3", "eleven_v4")):
            prefixo = f"[{self.cfg.estilo}] "  # audio tags dos modelos v3+
        # mais estabilidade e menos exagero = fala calma e natural de professor
        ajustes = {
            "stability": self.cfg.estabilidade if self.cfg.estabilidade is not None else 0.6,
            "similarity_boost": self.cfg.similaridade if self.cfg.similaridade is not None else 0.8,
        }
        if not self.aceita_tags:  # v3/v4 não têm velocidade nem exagero: o tom vem das tags
            ajustes |= {
                "style": self.cfg.exagero if self.cfg.exagero is not None else 0.15,
                "use_speaker_boost": True,
                "speed": self.cfg.velocidade,
            }
        corpo = {"text": prefixo + texto, "model_id": modelo, "language_code": "pt", "voice_settings": ajustes}
        if antes:
            corpo["previous_text"] = antes[-600:]
        if depois:
            corpo["next_text"] = depois[:600]
        r = requests.post(
            API.format(voz=voz),
            params={"output_format": os.environ.get("ROBO_ELEVENLABS_FORMATO", "mp3_44100_192")},
            headers={"xi-api-key": chave, "Content-Type": "application/json"},
            json=corpo,
            timeout=180,
        )
        if r.status_code != 200:
            raise ErroVoz(f"ElevenLabs {r.status_code}: {r.text[:400]}")
        dados = r.json()
        audio = decodificar(base64.b64decode(dados["audio_base64"]))
        alin = dados.get("alignment") or dados.get("normalized_alignment")
        return audio, _tempos_por_palavra(palavras, alin, len(prefixo))


def _tempos_por_palavra(palavras: list[str], alin: dict, pular: int = 0) -> list[tuple[float, float]]:
    chars = alin["characters"]
    ini = alin["character_start_times_seconds"]
    fim = alin["character_end_times_seconds"]
    # apaga as indicações [laughs] para não casar palavra dentro delas
    recon = re.sub(r"\[[^\]]*\]", lambda m: " " * len(m.group()), "".join(chars))
    tempos = []
    pos = pular
    for p in palavras:
        k = recon.find(p, pos)
        if k < 0:  # a API normalizou algo: usa a posição corrente
            k = min(pos, len(ini) - 1)
            tempos.append((ini[k], fim[k]))
            continue
        j = k + len(p) - 1
        tempos.append((ini[k], fim[min(j, len(fim) - 1)]))
        pos = j + 1
    return tempos
