"""Interface comum das vozes neurais e utilidades de áudio."""

from __future__ import annotations

import hashlib
import json
import subprocess
from dataclasses import dataclass
from pathlib import Path

import numpy as np

from robo.fala import Fala
from robo.roteiro import Voz

TAXA = 48_000  # taxa de trabalho de todo o áudio do robô


@dataclass
class Sintese:
    audio: np.ndarray  # float32 mono, TAXA Hz
    tempos: list[tuple[float, float]]  # (início, fim) de cada palavra falada, em segundos
    provedor: str
    exato: bool  # True quando os tempos vieram do próprio motor (ElevenLabs) ou do Whisper

    @property
    def duracao(self) -> float:
        return len(self.audio) / TAXA


class ErroVoz(RuntimeError):
    pass


class Provedor:
    nome = "base"

    def __init__(self, cfg: Voz):
        self.cfg = cfg

    def identidade(self) -> dict:
        """O que muda o áudio — entra na chave do cache."""
        return {"p": self.nome, **self.cfg.model_dump()}

    def sintetizar(self, fala: Fala, antes: str = "", depois: str = "") -> Sintese:
        raise NotImplementedError

    # --- auxiliar para motores sem tempos por palavra: frase a frase -------
    def _frase(self, texto: str) -> np.ndarray:
        raise NotImplementedError

    def sintetizar_por_frase(self, fala: Fala) -> Sintese:
        pedacos: list[np.ndarray] = []
        tempos: list[tuple[float, float]] = []
        pausa = np.zeros(int(self.cfg.pausa_entre_frases * TAXA), dtype=np.float32)
        t = 0.0
        for i, (a, b) in enumerate(fala.frases):
            bruto = self._frase(fala.texto_frase(i))
            audio, (ini, fim) = aparar_silencio(bruto)
            pedacos.append(audio)
            dur = len(audio) / TAXA
            tempos.extend(distribuir(fala.palavras[a:b], t + ini, t + fim))
            t += dur
            if i < len(fala.frases) - 1:
                pedacos.append(pausa)
                t += len(pausa) / TAXA
        audio = np.concatenate(pedacos) if pedacos else np.zeros(1, dtype=np.float32)
        return Sintese(audio=audio, tempos=tempos, provedor=self.nome, exato=False)


# ------------------------------------------------------------- utilidades ---
def decodificar(dados: bytes, formato: str | None = None, taxa_entrada: int | None = None) -> np.ndarray:
    """Qualquer áudio (mp3, wav, pcm) → float32 mono a 48 kHz via ffmpeg."""
    entrada = ["-f", formato] if formato else []
    if taxa_entrada:
        entrada += ["-ar", str(taxa_entrada), "-ac", "1"]
    proc = subprocess.run(
        ["ffmpeg", "-v", "error", *entrada, "-i", "pipe:0", "-ac", "1", "-ar", str(TAXA), "-f", "f32le", "pipe:1"],
        input=dados,
        capture_output=True,
        check=False,
    )
    if proc.returncode != 0:
        raise ErroVoz(f"ffmpeg não decodificou o áudio: {proc.stderr.decode(errors='ignore')[-400:]}")
    return np.frombuffer(proc.stdout, dtype=np.float32).copy()


def reamostrar(audio: np.ndarray, taxa: int) -> np.ndarray:
    if taxa == TAXA:
        return audio.astype(np.float32)
    return decodificar(audio.astype(np.float32).tobytes(), formato="f32le", taxa_entrada=taxa)


def aparar_silencio(audio: np.ndarray, limiar_db: float = -42.0) -> tuple[np.ndarray, tuple[float, float]]:
    """Mantém o áudio inteiro, mas devolve onde a fala começa e termina."""
    if len(audio) == 0:
        return audio, (0.0, 0.0)
    janela = int(0.01 * TAXA)
    n = len(audio) // janela
    if n == 0:
        return audio, (0.0, len(audio) / TAXA)
    rms = np.sqrt(np.mean(audio[: n * janela].reshape(n, janela) ** 2, axis=1) + 1e-12)
    db = 20 * np.log10(rms)
    ativos = np.where(db > limiar_db)[0]
    if len(ativos) == 0:
        return audio, (0.0, len(audio) / TAXA)
    return audio, (ativos[0] * janela / TAXA, min((ativos[-1] + 1) * janela / TAXA, len(audio) / TAXA))


def _peso(palavra: str) -> float:
    letras = sum(ch.isalnum() for ch in palavra)
    pausa = 2.5 if palavra.endswith((",", ";", ":")) else 0.0
    return max(letras, 1) + 1.2 + pausa


def distribuir(palavras: list[str], ini: float, fim: float) -> list[tuple[float, float]]:
    """Estimativa de tempo por palavra proporcional ao tamanho (com pausas na pontuação)."""
    if not palavras:
        return []
    pesos = [_peso(p) for p in palavras]
    total = sum(pesos)
    t = ini
    saida = []
    for p, w in zip(palavras, pesos):
        d = (fim - ini) * w / total
        pausa = 2.5 * (fim - ini) / total if p.endswith((",", ";", ":")) else 0.0
        saida.append((t, t + d - pausa))
        t += d
    return saida


def chave_cache(identidade: dict, texto: str, extra: str = "") -> str:
    bruto = json.dumps(identidade, sort_keys=True, ensure_ascii=False) + "\n" + texto + "\n" + extra
    return hashlib.sha256(bruto.encode()).hexdigest()[:20]


def salvar_wav(caminho: Path, audio: np.ndarray) -> None:
    caminho.parent.mkdir(parents=True, exist_ok=True)
    pcm = np.clip(audio, -1, 1)
    subprocess.run(
        ["ffmpeg", "-v", "error", "-y", "-f", "f32le", "-ar", str(TAXA), "-ac", "1", "-i", "pipe:0", str(caminho)],
        input=pcm.astype(np.float32).tobytes(),
        check=True,
    )
