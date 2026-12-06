"""Kokoro (local, gratuito, offline). Vozes pt-BR: pm_alex, pm_santa, pf_dora."""

from __future__ import annotations

import os
from functools import lru_cache
from pathlib import Path

import numpy as np

from robo.fala import Fala
from robo.voz.base import ErroVoz, Provedor, Sintese, reamostrar

PASTA_PADRAO = Path(os.environ.get("ROBO_MODELOS", Path.home() / ".cache" / "robo-videoaulas" / "modelos"))
URL_MODELO = "https://huggingface.co/fastrtc/kokoro-onnx/resolve/main/kokoro-v1.0.onnx"
URL_VOZES = "https://huggingface.co/fastrtc/kokoro-onnx/resolve/main/voices-v1.0.bin"


@lru_cache(maxsize=1)
def _motor():
    try:
        from kokoro_onnx import Kokoro
    except ImportError as e:  # pragma: no cover
        raise ErroVoz("instale: pip install kokoro-onnx soundfile") from e
    modelo = PASTA_PADRAO / "kokoro-v1.0.onnx"
    vozes = PASTA_PADRAO / "voices-v1.0.bin"
    if not modelo.exists() or not vozes.exists():
        raise ErroVoz(
            f"modelo Kokoro ausente em {PASTA_PADRAO}. Rode: python -m robo baixar-modelos "
            f"(ou defina ROBO_MODELOS apontando para a pasta com kokoro-v1.0.onnx e voices-v1.0.bin)"
        )
    return Kokoro(str(modelo), str(vozes))


class Kokoro(Provedor):
    nome = "kokoro"

    def _frase(self, texto: str) -> np.ndarray:
        amostras, taxa = _motor().create(
            texto, voice=self.cfg.voz or "pm_alex", speed=self.cfg.velocidade, lang="pt-br"
        )
        return reamostrar(np.asarray(amostras, dtype=np.float32), taxa)

    def sintetizar(self, fala: Fala, antes: str = "", depois: str = "") -> Sintese:
        return self.sintetizar_por_frase(fala)


def baixar_modelos() -> Path:
    import urllib.request

    PASTA_PADRAO.mkdir(parents=True, exist_ok=True)
    for url in (URL_MODELO, URL_VOZES):
        destino = PASTA_PADRAO / url.rsplit("/", 1)[1]
        if destino.exists() and destino.stat().st_size > 1_000_000:
            continue
        print(f"baixando {url} …")
        urllib.request.urlretrieve(url, destino)
    return PASTA_PADRAO
