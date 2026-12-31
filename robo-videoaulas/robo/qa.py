"""Controle de qualidade automático do vídeo final.

Bloqueia a entrega quando algo objetivo falha (padrão Jair OS:
'block_delivery_on_failed_scientific_or_editorial_gate'). O que é
subjetivo (beleza, clareza) vai para a folha de contato, para revisão
humana ou por um modelo com visão.
"""

from __future__ import annotations

import json
import re
import subprocess
from dataclasses import dataclass, field
from pathlib import Path

from robo.roteiro import Roteiro
from robo.voz import NarracaoCena


@dataclass
class Relatorio:
    aprovado: bool = True
    erros: list[str] = field(default_factory=list)
    avisos: list[str] = field(default_factory=list)
    medidas: dict = field(default_factory=dict)

    def erro(self, msg: str) -> None:
        self.aprovado = False
        self.erros.append(msg)

    def markdown(self) -> str:
        sinal = "✅ APROVADO" if self.aprovado else "❌ BLOQUEADO"
        partes = [f"# QA da videoaula — {sinal}", ""]
        if self.erros:
            partes += ["## Erros (bloqueiam a entrega)", *[f"- {e}" for e in self.erros], ""]
        if self.avisos:
            partes += ["## Avisos", *[f"- {a}" for a in self.avisos], ""]
        partes += ["## Medidas", "```json", json.dumps(self.medidas, indent=2, ensure_ascii=False), "```"]
        return "\n".join(partes)


def _sonda(video: Path) -> dict:
    r = subprocess.run(["ffprobe", "-v", "error", "-show_streams", "-show_format", "-of", "json", str(video)], capture_output=True, text=True)
    return json.loads(r.stdout)


def _loudness(video: Path) -> dict:
    r = subprocess.run(["ffmpeg", "-hide_banner", "-i", str(video), "-af", "ebur128=peak=true", "-f", "null", "-"], capture_output=True, text=True)
    txt = r.stderr[r.stderr.rfind("Summary:"):]
    i = re.search(r"I:\s+(-?[\d.]+) LUFS", txt)
    tp = re.search(r"Peak:\s+(-?[\d.]+) dBFS", txt)
    return {"lufs": float(i.group(1)) if i else None, "pico_dbtp": float(tp.group(1)) if tp else None}


def _quadros_pretos(video: Path) -> list[float]:
    r = subprocess.run(["ffmpeg", "-hide_banner", "-i", str(video), "-vf", "blackdetect=d=0.6:pix_th=0.08", "-an", "-f", "null", "-"], capture_output=True, text=True)
    return [float(x) for x in re.findall(r"black_start:([\d.]+)", r.stderr)]


def folha_de_contato(video: Path, destino: Path, colunas: int = 5, linhas: int = 4) -> Path:
    dur = float(_sonda(video)["format"]["duration"])
    n = colunas * linhas
    fps = n / max(dur, 1)
    subprocess.run(
        ["ffmpeg", "-v", "error", "-y", "-i", str(video), "-vf", f"fps={fps:.5f},scale=480:-1,tile={colunas}x{linhas}:padding=6:color=black", "-frames:v", "1", str(destino)],
        check=True,
    )
    return destino


def avaliar(video: Path, roteiro: Roteiro, narr: dict[str, NarracaoCena], duracoes: dict[str, float], pasta: Path) -> Relatorio:
    rel = Relatorio()
    info = _sonda(video)
    v = next(s for s in info["streams"] if s["codec_type"] == "video")
    a = next((s for s in info["streams"] if s["codec_type"] == "audio"), None)
    dur_v = float(v.get("duration") or info["format"]["duration"])
    dur_a = float(a["duration"]) if a else 0.0
    esperado = sum(duracoes.values())
    rel.medidas.update({"duracao_video_s": round(dur_v, 2), "duracao_audio_s": round(dur_a, 2), "duracao_prevista_s": round(esperado, 2),
                        "resolucao": f"{v['width']}x{v['height']}", "fps": v.get("r_frame_rate")})
    if a is None:
        rel.erro("vídeo sem trilha de áudio")
    if abs(dur_v - esperado) > 0.25:
        rel.erro(f"duração do vídeo ({dur_v:.2f}s) diferente da prevista ({esperado:.2f}s): cenas dessincronizadas")
    if a and abs(dur_v - dur_a) > 0.2:
        rel.erro(f"áudio ({dur_a:.2f}s) e vídeo ({dur_v:.2f}s) com durações diferentes")
    if (v["width"], v["height"]) != (roteiro.visual.largura, roteiro.visual.altura):
        rel.erro("resolução final diferente da pedida no roteiro")

    lou = _loudness(video)
    rel.medidas.update(lou)
    alvo = roteiro.audio.alvo_lufs
    if lou["lufs"] is None or abs(lou["lufs"] - alvo) > 1.5:
        rel.erro(f"loudness {lou['lufs']} LUFS fora do alvo {alvo} ±1,5")
    if lou["pico_dbtp"] is not None and lou["pico_dbtp"] > -0.5:
        rel.erro(f"pico de áudio {lou['pico_dbtp']} dBTP (risco de distorção)")

    pretos = _quadros_pretos(video)
    secoes = {c.id for c in roteiro.cenas if c.layout == "secao"}
    if pretos and not secoes:
        rel.avisos.append(f"trechos escuros longos em {', '.join(f'{x:.1f}s' for x in pretos)}")

    # ritmo da fala por cena, sem contar as pausas pedidas no roteiro
    # (aula calma em pt-BR: ~115–160 palavras/min)
    total_palavras, total_fala = 0, 0.0
    for c in roteiro.cenas:
        n = narr[c.id]
        if not n.tempos:
            continue
        fala = n.tempos[-1][1] - n.tempos[0][0]
        fala -= sum(d for a, d, _ in getattr(n, "pausas", []) if n.tempos[0][0] <= a < n.tempos[-1][1])
        ppm = len(n.palavras) / max(fala, 0.1) * 60
        total_palavras += len(n.palavras)
        total_fala += fala
        if ppm > 175:
            rel.avisos.append(f"cena {c.id}: fala rápida ({ppm:.0f} palavras/min) — reduza voz.velocidade, encurte o texto ou ponha [[pausa]]")
        if ppm < 95 and len(n.palavras) > 12:
            rel.avisos.append(f"cena {c.id}: fala lenta ({ppm:.0f} palavras/min)")
        if not n.exato:
            rel.medidas.setdefault("cenas_com_tempo_estimado", []).append(c.id)
        if duracoes[c.id] > 75:
            rel.avisos.append(f"cena {c.id} longa ({duracoes[c.id]:.0f}s): quebre em cenas menores para manter a atenção")
        if not c.elementos and c.layout not in ("titulo", "secao", "manim"):
            rel.avisos.append(f"cena {c.id} sem nenhum elemento visual")
    if total_fala:
        rel.medidas["palavras_por_minuto"] = round(total_palavras / total_fala * 60)
    pensar = [(c.id, d) for c in roteiro.cenas for _, d, tp in narr[c.id].pausas if tp == "pensar"]
    rel.medidas["tempos_para_pensar"] = len(pensar)
    if any(e.tipo == "quiz" for c in roteiro.cenas for e in c.elementos) and not pensar:
        rel.avisos.append("há quiz sem [[pensar]]: dê ao aluno alguns segundos para responder")
    if "cenas_com_tempo_estimado" in rel.medidas:
        rel.avisos.append("tempos por palavra estimados (voz sem alinhamento nativo); instale faster-whisper (refinamento automático) ou use ElevenLabs para sincronia exata")

    contato = folha_de_contato(video, pasta / "folha_de_contato.jpg")
    rel.medidas["folha_de_contato"] = str(contato)
    (pasta / "qa.md").write_text(rel.markdown(), encoding="utf-8")
    (pasta / "qa.json").write_text(json.dumps(rel.__dict__, indent=2, ensure_ascii=False), encoding="utf-8")
    return rel
