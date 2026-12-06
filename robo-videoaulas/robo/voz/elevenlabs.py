"""ElevenLabs — a voz premium, com tempos exatos por caractere.

Use a voz clonada do próprio Jair (Professional Voice Clone), com consentimento
registrado e rótulo de "narração gerada por IA" no material. Nunca clonar
voz de aluno.

Variáveis: ELEVENLABS_API_KEY (obrigatória), ROBO_ELEVENLABS_VOZ, ROBO_ELEVENLABS_MODELO.
"""

from __future__ import annotations

import base64
import os

import requests

from robo.fala import Fala
from robo.voz.base import ErroVoz, Provedor, Sintese, decodificar

API = "https://api.elevenlabs.io/v1/text-to-speech/{voz}/with-timestamps"
MODELO_PADRAO = os.environ.get("ROBO_ELEVENLABS_MODELO", "eleven_multilingual_v2")


class ElevenLabs(Provedor):
    nome = "elevenlabs"

    def sintetizar(self, fala: Fala, antes: str = "", depois: str = "") -> Sintese:
        chave = os.environ.get("ELEVENLABS_API_KEY")
        if not chave:
            raise ErroVoz("defina ELEVENLABS_API_KEY para usar a ElevenLabs")
        voz = self.cfg.voz or os.environ.get("ROBO_ELEVENLABS_VOZ")
        if not voz:
            raise ErroVoz("informe voz.voz (voice_id) no roteiro ou ROBO_ELEVENLABS_VOZ")

        texto = fala.texto
        if self.cfg.estilo and (self.cfg.modelo or MODELO_PADRAO).startswith(("eleven_v3", "eleven_v4")):
            texto = f"[{self.cfg.estilo}] {texto}"  # audio tags dos modelos v3+
        corpo = {
            "text": texto,
            "model_id": self.cfg.modelo or MODELO_PADRAO,
            "language_code": "pt",
            "voice_settings": {
                "stability": self.cfg.estabilidade if self.cfg.estabilidade is not None else 0.45,
                "similarity_boost": self.cfg.similaridade if self.cfg.similaridade is not None else 0.8,
                "style": self.cfg.exagero if self.cfg.exagero is not None else 0.25,
                "use_speaker_boost": True,
                "speed": self.cfg.velocidade,
            },
        }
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
        tempos = _tempos_por_palavra(texto, fala, alin)
        return Sintese(audio=audio, tempos=tempos, provedor=self.nome, exato=True)


def _tempos_por_palavra(texto: str, fala: Fala, alin: dict) -> list[tuple[float, float]]:
    chars = alin["characters"]
    ini = alin["character_start_times_seconds"]
    fim = alin["character_end_times_seconds"]
    recon = "".join(chars)
    # localizar cada palavra falada no texto alinhado, em ordem
    tempos = []
    pos = 0
    for p in fala.palavras:
        k = recon.find(p, pos)
        if k < 0:  # a API normalizou algo; recua para a estimativa a partir do último ponto
            k = pos
            tempos.append((ini[min(k, len(ini) - 1)], fim[min(k, len(fim) - 1)]))
            continue
        j = k + len(p) - 1
        tempos.append((ini[k], fim[min(j, len(fim) - 1)]))
        pos = j + 1
    return tempos
