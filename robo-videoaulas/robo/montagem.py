"""Montagem final: trilha de narração, música com ducking, masterização,
junção das cenas, legendas SRT, capítulos e miniatura."""

from __future__ import annotations

import json
import re
import subprocess
from pathlib import Path

import numpy as np

from robo.voz import TAXA, NarracaoCena, decodificar
from robo.voz.base import salvar_wav


def _ff(*args: str) -> subprocess.CompletedProcess:
    r = subprocess.run(["ffmpeg", "-v", "error", "-y", *args], capture_output=True, text=True)
    if r.returncode != 0:
        raise RuntimeError(f"ffmpeg falhou: {r.stderr[-800:]}")
    return r


def trilha_narracao(cenas: list[tuple[str, float, float]], narr: dict[str, NarracaoCena], cabeca: float, destino: Path) -> Path:
    """cenas = [(id, t0, duracao)] → um único WAV com cada fala no seu lugar."""
    total = sum(d for _, _, d in cenas)
    trilha = np.zeros(int(total * TAXA) + TAXA, dtype=np.float32)
    for cid, t0, dur in cenas:
        audio = decodificar(Path(narr[cid].wav).read_bytes())
        ini = int(round((t0 + cabeca) * TAXA))
        fim = min(ini + len(audio), int(round((t0 + dur) * TAXA)))
        trilha[ini:fim] += audio[: fim - ini]
    trilha = trilha[: int(round(total * TAXA))]
    salvar_wav(destino, trilha)
    return destino


def mixar_e_masterizar(narracao: Path, musica: str | None, volume_musica: float, alvo_lufs: float, destino: Path) -> dict:
    """Mistura música (com ducking pela voz) e normaliza a loudness em duas passadas (EBU R128)."""
    mix = destino.with_name("mix.wav")
    if musica:
        filtro = (
            f"[1:a]aloop=loop=-1:size=2e9,volume={volume_musica},aformat=channel_layouts=stereo[mus];"
            "[0:a]aformat=channel_layouts=stereo,asplit=2[voz][chave];"
            "[mus][chave]sidechaincompress=threshold=0.03:ratio=8:attack=20:release=400[duck];"
            "[voz][duck]amix=inputs=2:duration=first:normalize=0[m]"
        )
        _ff("-i", str(narracao), "-i", musica, "-filter_complex", filtro, "-map", "[m]", "-ar", str(TAXA), str(mix))
    else:
        _ff("-i", str(narracao), "-af", "aformat=channel_layouts=stereo", "-ar", str(TAXA), str(mix))
    # leve tratamento de voz: tira grave inútil, dá presença, segura picos
    cadeia = "highpass=f=70,equalizer=f=3500:t=q:w=1.2:g=2,acompressor=threshold=-20dB:ratio=2.5:attack=8:release=120"
    medida = subprocess.run(
        ["ffmpeg", "-hide_banner", "-i", str(mix), "-af", f"{cadeia},loudnorm=I={alvo_lufs}:TP=-1.5:LRA=11:print_format=json", "-f", "null", "-"],
        capture_output=True, text=True,
    )
    m = json.loads(re.findall(r"\{[^{}]+\}", medida.stderr)[-1])
    ln = (
        f"loudnorm=I={alvo_lufs}:TP=-1.5:LRA=11:measured_I={m['input_i']}:measured_TP={m['input_tp']}:"
        f"measured_LRA={m['input_lra']}:measured_thresh={m['input_thresh']}:offset={m['target_offset']}:linear=true"
    )
    _ff("-i", str(mix), "-af", f"{cadeia},{ln}", "-ar", str(TAXA), str(destino))
    mix.unlink(missing_ok=True)
    return m


def juntar_cenas(clipes: list[Path], audio: Path, destino: Path) -> Path:
    lista = destino.with_name("cenas.txt")
    lista.write_text("".join(f"file '{c.resolve()}'\n" for c in clipes))
    mudo = destino.with_name("video_mudo.mp4")
    _ff("-f", "concat", "-safe", "0", "-i", str(lista), "-c", "copy", str(mudo))
    _ff("-i", str(mudo), "-i", str(audio), "-map", "0:v", "-map", "1:a", "-c:v", "copy", "-c:a", "aac", "-b:a", "192k",
        "-shortest", "-movflags", "+faststart", str(destino))
    mudo.unlink(missing_ok=True)
    return destino


def _hms(t: float, srt: bool = True) -> str:
    h, r = divmod(t, 3600)
    m, s = divmod(r, 60)
    if srt:
        return f"{int(h):02d}:{int(m):02d}:{int(s):02d},{int(round((s - int(s)) * 1000)) % 1000:03d}"
    return f"{int(h)}:{int(m):02d}:{int(s):02d}" if h else f"{int(m):02d}:{int(s):02d}"


def blocos_legenda(tokens: list[dict], maximo: int = 62) -> list[list[dict]]:
    blocos, atual, chars = [], [], 0
    for i, tk in enumerate(tokens):
        atual.append(tk)
        chars += len(tk["t"]) + 1
        if re.search(r"[.!?…:]$", tk["t"]) or (re.search(r"[,;]$", tk["t"]) and chars > 30) or chars > maximo or i == len(tokens) - 1:
            blocos.append(atual)
            atual, chars = [], 0
    return blocos


def escrever_srt(cenas: list[tuple[str, float, float]], narr: dict[str, NarracaoCena], cabeca: float, destino: Path) -> Path:
    linhas, n = [], 1
    for cid, t0, _ in cenas:
        for b in blocos_legenda(narr[cid].legenda()):
            a = t0 + cabeca + b[0]["a"]
            z = t0 + cabeca + b[-1]["b"] + 0.15
            texto = " ".join(w["t"] for w in b)
            if len(texto) > 42:  # quebra em duas linhas equilibradas
                palavras = texto.split()
                meio = min(range(1, len(palavras)), key=lambda k: abs(len(" ".join(palavras[:k])) - len(texto) / 2))
                texto = " ".join(palavras[:meio]) + "\n" + " ".join(palavras[meio:])
            linhas.append(f"{n}\n{_hms(a)} --> {_hms(z)}\n{texto}\n")
            n += 1
    destino.write_text("\n".join(linhas), encoding="utf-8")
    return destino


def escrever_capitulos(cenas: list[tuple[str, float, float]], titulos: dict[str, str | None], destino: Path) -> Path:
    """Capítulos no formato da descrição do YouTube (o primeiro precisa ser 00:00)."""
    linhas = []
    for cid, t0, _ in cenas:
        tit = titulos.get(cid)
        if tit and (not linhas or t0 >= 10):
            linhas.append(f"{_hms(t0 if linhas else 0, srt=False)} {re.sub(r'[*=$]', '', tit)}")
    destino.write_text("\n".join(linhas) + "\n", encoding="utf-8")
    return destino


def miniatura(video: Path, t: float, destino: Path) -> Path:
    _ff("-ss", f"{t:.2f}", "-i", str(video), "-frames:v", "1", "-q:v", "2", str(destino))
    return destino
