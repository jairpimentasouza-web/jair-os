"""Interface comum das vozes neurais e utilidades de áudio."""

from __future__ import annotations

import hashlib
import json
import subprocess
from dataclasses import dataclass, field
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
    pausas: list[tuple[float, float, str]] = field(default_factory=list)  # (início, duração, tipo)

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

    # Motores frase a frase implementam _frase(); motores com tempos nativos
    # (ElevenLabs) implementam _bloco() e recebem trechos maiores, cortados
    # só nas pausas explícitas, para manter a entonação contínua.
    por_bloco = False
    aceita_tags = False  # entende [laughs], [sarcastic]…

    def _frase(self, texto: str) -> np.ndarray:
        raise NotImplementedError

    def _bloco(self, texto: str, palavras: list[str], antes: str, depois: str) -> tuple[np.ndarray, list[tuple[float, float]]]:
        raise NotImplementedError

    def _respiro(self, palavra_anterior: str, i: int) -> float:
        """Pausa natural entre frases, maior depois de pergunta e de dois-pontos, com leve variação."""
        if palavra_anterior.endswith(("?", '?"')):
            base = self.cfg.pausa_pergunta
        elif palavra_anterior.endswith(":"):
            base = self.cfg.pausa_dois_pontos
        else:
            base = self.cfg.pausa_entre_frases
        variacao = ((i * 7919) % 13 - 6) / 60  # ±10%, determinística
        return max(0.0, base * (1 + variacao))

    def sintetizar(self, fala: Fala, antes: str = "", depois: str = "") -> Sintese:
        partes: list[np.ndarray] = []
        tempos: list[tuple[float, float]] = []
        pausas: list[tuple[float, float, str]] = []
        t = 0.0

        def silencio(seg: float) -> None:
            nonlocal t
            if seg > 0:
                partes.append(np.zeros(int(round(seg * TAXA)), dtype=np.float32))
                t += round(seg * TAXA) / TAXA

        # agrupa frases: no modo bloco, só as pausas explícitas cortam o trecho
        grupos: list[list[tuple[int, int]]] = []
        for a, b in fala.frases:
            if grupos and (not self.por_bloco or a in fala.pausas):
                grupos.append([(a, b)])
            elif grupos:
                grupos[-1].append((a, b))
            else:
                grupos.append([(a, b)])

        for gi, grupo in enumerate(grupos):
            a, b = grupo[0][0], grupo[-1][1]
            if a in fala.pausas:
                dur, tipo = fala.pausas[a]
                if a > 0:  # respiro natural + a pausa pedida
                    silencio(self._respiro(fala.palavras[a - 1], gi) * 0.5)
                pausas.append((round(t, 3), dur, tipo))
                silencio(dur)
            elif gi > 0:
                silencio(self._respiro(fala.palavras[a - 1], gi))
            if self.por_bloco:
                texto = fala.com_tags(a, b) if self.aceita_tags else " ".join(fala.palavras[a:b])
                ant = " ".join(fala.palavras[max(0, a - 60):a]) or antes
                dep = " ".join(fala.palavras[b:b + 60]) or depois
                audio, rel = self._bloco(texto, fala.palavras[a:b], ant, dep)
                _, (ini, fim) = aparar_silencio(audio)
                corte = max(0, int((ini - 0.05) * TAXA))  # tira silêncio inicial que o motor coloca
                audio = audio[corte: int((fim + 0.12) * TAXA)]
                desloc = corte / TAXA
                tempos.extend((t + x - desloc, t + y - desloc) for x, y in rel)
            else:
                audio = self._frase(fala.texto_frase(fala.frases.index((a, b))))
                audio, (ini, fim) = aparar_silencio(audio)
                corte = max(0, int((ini - 0.04) * TAXA))
                audio = audio[corte: int((fim + 0.10) * TAXA)]
                tempos.extend(distribuir(fala.palavras[a:b], t + ini - corte / TAXA, t + fim - corte / TAXA))
            partes.append(audio.astype(np.float32))
            t += len(audio) / TAXA
        fim_pausa = fala.pausas.get(len(fala.palavras))
        if fim_pausa:
            pausas.append((round(t + 0.3, 3), fim_pausa[0], fim_pausa[1]))
            silencio(0.3 + fim_pausa[0])
        audio = np.concatenate(partes) if partes else np.zeros(1, dtype=np.float32)
        return Sintese(audio=audio, tempos=tempos, provedor=self.nome, exato=self.por_bloco, pausas=pausas)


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
