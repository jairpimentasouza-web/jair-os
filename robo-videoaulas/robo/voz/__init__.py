"""Narração: escolhe o provedor, sintetiza cena a cena, guarda em cache."""

from __future__ import annotations

import json
import os
from dataclasses import asdict, dataclass, field
from pathlib import Path

import numpy as np

from robo.fala import Fala, preparar
from robo.roteiro import Roteiro, Voz
from robo.voz.base import TAXA, ErroVoz, Provedor, Sintese, chave_cache, decodificar, salvar_wav


def provedor(cfg: Voz) -> Provedor:
    if cfg.provedor == "kokoro":
        from robo.voz.kokoro import Kokoro

        return Kokoro(cfg)
    if cfg.provedor == "elevenlabs":
        from robo.voz.elevenlabs import ElevenLabs

        return ElevenLabs(cfg)
    if cfg.provedor == "openai":
        from robo.voz.openai_tts import OpenAITTS

        return OpenAITTS(cfg)
    if cfg.provedor == "gemini":
        from robo.voz.gemini_tts import GeminiTTS

        return GeminiTTS(cfg)
    raise ErroVoz(f"provedor de voz desconhecido: {cfg.provedor}")


@dataclass
class NarracaoCena:
    cena: str
    wav: str
    duracao: float
    tempos: list[tuple[float, float]]
    palavras: list[str]
    exibicao: list[str]
    mapa: list[int]
    marcas: dict[str, int]
    exato: bool
    pausas: list[tuple[float, float, str]] = field(default_factory=list)

    def tempo_marca(self, nome: str) -> float:
        i = self.marcas[nome]
        if i >= len(self.tempos):
            return self.tempos[-1][1] if self.tempos else 0.0
        return self.tempos[i][0]

    def legenda(self) -> list[dict]:
        """Tokens exibidos com seus tempos (agrupando as palavras faladas de cada token)."""
        saida: dict[int, list[float]] = {}
        for w, idx in enumerate(self.mapa):
            a, b = self.tempos[w]
            if idx in saida:
                saida[idx][1] = max(saida[idx][1], b)
            else:
                saida[idx] = [a, b]
        return [{"t": self.exibicao[i], "a": round(a, 3), "b": round(b, 3)} for i, (a, b) in sorted(saida.items())]


def narrar(roteiro: Roteiro, pasta: Path, cenas: list[str] | None = None, refinar: bool | None = None) -> dict[str, NarracaoCena]:
    """refinar=None: alinha com faster-whisper automaticamente se ele estiver instalado."""
    prov = provedor(roteiro.voz)
    if refinar is None:
        import importlib.util

        refinar = prov.nome != "elevenlabs" and importlib.util.find_spec("faster_whisper") is not None
    pasta_audio = pasta / "audio"
    pasta_audio.mkdir(parents=True, exist_ok=True)
    falas = {c.id: preparar(c.narracao, roteiro.pronuncia) for c in roteiro.cenas}
    resultado: dict[str, NarracaoCena] = {}
    ids = [c.id for c in roteiro.cenas]
    for i, cena in enumerate(roteiro.cenas):
        if cenas and cena.id not in cenas:
            # ainda assim carrega do cache, se existir, para montar a aula inteira
            pass
        fala = falas[cena.id]
        antes = falas[ids[i - 1]].texto if i > 0 else ""
        depois = falas[ids[i + 1]].texto if i + 1 < len(ids) else ""
        chave = chave_cache(prov.identidade(), fala.com_tags() if prov.aceita_tags else fala.texto, extra=f"refinar={refinar}")
        meta = pasta_audio / f"{cena.id}.{chave}.json"
        wav = pasta_audio / f"{cena.id}.{chave}.wav"
        if meta.exists() and wav.exists():
            dados = json.loads(meta.read_text())
            dados["tempos"] = [tuple(t) for t in dados["tempos"]]
            resultado[cena.id] = NarracaoCena(**dados)
            continue
        if cenas and cena.id not in cenas:
            raise ErroVoz(f"cena {cena.id} ainda não tem áudio; rode sem --cenas primeiro")
        print(f"  🎙️  {cena.id}: sintetizando com {prov.nome} ({len(fala.palavras)} palavras)")
        sint = prov.sintetizar(fala, antes=antes, depois=depois)
        if refinar and not sint.exato:
            sint = refinar_com_whisper(sint, fala)
        _checar(sint, fala, cena.id)
        salvar_wav(wav, sint.audio)
        n = NarracaoCena(
            cena=cena.id,
            wav=str(wav),
            duracao=sint.duracao,
            tempos=[(round(a, 3), round(b, 3)) for a, b in sint.tempos],
            palavras=fala.palavras,
            exibicao=fala.exibicao,
            mapa=fala.mapa,
            marcas=fala.marcas,
            exato=sint.exato,
            pausas=sint.pausas,
        )
        meta.write_text(json.dumps(asdict(n), ensure_ascii=False, indent=1))
        resultado[cena.id] = n
    return resultado


def _checar(s: Sintese, fala: Fala, cena: str) -> None:
    if len(s.tempos) != len(fala.palavras):
        raise ErroVoz(f"cena {cena}: {len(s.tempos)} tempos para {len(fala.palavras)} palavras")
    if s.duracao < 0.3 and fala.palavras:
        raise ErroVoz(f"cena {cena}: áudio vazio")
    pico = float(np.max(np.abs(s.audio))) if len(s.audio) else 0
    if pico < 1e-3:
        raise ErroVoz(f"cena {cena}: áudio em silêncio")


_WHISPER = None


def refinar_com_whisper(s: Sintese, fala: Fala) -> Sintese:
    """Ajusta os tempos estimados usando faster-whisper (se instalado)."""
    try:
        from faster_whisper import WhisperModel
    except ImportError:
        print("  (faster-whisper não instalado; mantendo tempos estimados)")
        return s
    import difflib
    import re
    import subprocess

    global _WHISPER
    if _WHISPER is None:
        _WHISPER = WhisperModel(os.environ.get("ROBO_WHISPER", "small"), compute_type="int8")
    # entrega o áudio já em 16 kHz (evita depender do decodificador interno do faster-whisper)
    a16 = np.frombuffer(
        subprocess.run(
            ["ffmpeg", "-v", "error", "-f", "f32le", "-ar", str(TAXA), "-ac", "1", "-i", "pipe:0", "-ar", "16000", "-f", "f32le", "pipe:1"],
            input=s.audio.astype(np.float32).tobytes(), capture_output=True, check=True,
        ).stdout,
        dtype=np.float32,
    )
    segs, _ = _WHISPER.transcribe(a16, language="pt", word_timestamps=True, initial_prompt=" ".join(fala.palavras)[:400])
    ouvidas = [(w.word, w.start, w.end) for seg in segs for w in (seg.words or [])]

    def norm(x: str) -> str:
        return re.sub(r"[^\wà-ú]", "", x.lower())

    a = [norm(p) for p in fala.palavras]
    b = [norm(w) for w, _, _ in ouvidas]
    tempos = list(s.tempos)
    casados = 0
    for bloco in difflib.SequenceMatcher(a=a, b=b, autojunk=False).get_matching_blocks():
        for k in range(bloco.size):
            _, ini, fim = ouvidas[bloco.b + k]
            tempos[bloco.a + k] = (ini, fim)
            casados += 1
    # garante ordem crescente (palavras não casadas mantêm a estimativa, presas entre vizinhas)
    for i in range(1, len(tempos)):
        if tempos[i][0] < tempos[i - 1][0]:
            tempos[i] = (tempos[i - 1][1], max(tempos[i - 1][1], tempos[i][1]))
    taxa = casados / max(len(a), 1)
    print(f"     alinhamento whisper: {taxa:.0%} das palavras casadas")
    return Sintese(audio=s.audio, tempos=tempos, provedor=s.provedor, exato=taxa >= 0.8, pausas=s.pausas)


__all__ = ["NarracaoCena", "narrar", "provedor", "TAXA", "decodificar", "ErroVoz"]
