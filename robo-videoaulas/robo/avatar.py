"""Avatar do próprio professor (HeyGen), falando com o mesmo áudio do robô.

As cenas marcadas com ``avatar: true`` ganham, no canto inferior direito, o
rosto do professor com a boca sincronizada à narração daquela cena. O áudio do
vídeo não muda: o HeyGen recebe o WAV da cena só para mover o rosto.

Usar apenas o avatar do próprio professor (o HeyGen exige vídeo de
consentimento) e sempre rotular o material como gerado por IA.

Variáveis:
  HEYGEN_API_KEY       obrigatória
  ROBO_HEYGEN_AVATAR   obrigatória: id do "look" do seu digital twin
  ROBO_HEYGEN_MOTOR    opcional, padrão "avatar_iii" (confira o preço do motor antes de trocar)

Cada cena gerada é paga. O resultado fica em cache em ``saida/<aula>/avatar/`` e
só é refeito se o áudio, o avatar ou o motor mudarem.
"""

from __future__ import annotations

import hashlib
import os
import subprocess
import time
from pathlib import Path

import requests

API = "https://api.heygen.com"
MOTOR_PADRAO = "avatar_iii"
ROTULO = "rosto e voz por IA"
INTERVALO_S = 10
ESPERA_MAXIMA_S = 30 * 60


class ErroAvatar(RuntimeError):
    pass


def _config() -> tuple[str, str, str]:
    chave = os.environ.get("HEYGEN_API_KEY")
    avatar = os.environ.get("ROBO_HEYGEN_AVATAR")
    if not chave or not avatar:
        raise ErroAvatar("há cena com 'avatar: true': defina HEYGEN_API_KEY e ROBO_HEYGEN_AVATAR no .env "
                         "(ou use --rascunho, que não gera avatar)")
    return chave, avatar, os.environ.get("ROBO_HEYGEN_MOTOR") or MOTOR_PADRAO


def verificar_config() -> None:
    """Falha antes de gastar tempo de produção se faltar chave ou avatar."""
    _config()


def _dados(r: requests.Response, etapa: str) -> dict:
    if r.status_code >= 300:
        raise ErroAvatar(f"HeyGen {etapa}: {r.status_code} {r.text[:400]}")
    corpo = r.json()
    return corpo.get("data") or corpo


def gerar_clipe(wav: str | Path, pasta: Path) -> Path:
    """Áudio da cena → MP4 quadrado do avatar falando esse áudio."""
    chave, avatar, motor = _config()
    wav = Path(wav)
    ident = hashlib.sha256(wav.read_bytes() + f"|{avatar}|{motor}".encode()).hexdigest()[:20]
    pasta.mkdir(parents=True, exist_ok=True)
    clipe = pasta / f"{ident}.mp4"
    if clipe.exists():
        return clipe

    cabecalho = {"X-Api-Key": chave}
    pendente = pasta / f"{ident}.pendente"  # id de um pedido já pago: não pedir de novo
    if pendente.exists():
        video_id = pendente.read_text().strip()
    else:
        mp3 = pasta / f"{ident}.mp3"
        subprocess.run(["ffmpeg", "-v", "error", "-y", "-i", str(wav), "-b:a", "192k", str(mp3)], check=True)
        with mp3.open("rb") as f:
            asset = _dados(requests.post(f"{API}/v3/assets", headers=cabecalho,
                                         files={"file": (mp3.name, f, "audio/mpeg")}, timeout=300), "envio do áudio")
        mp3.unlink(missing_ok=True)
        pedido = _dados(requests.post(f"{API}/v3/videos", headers=cabecalho, timeout=120, json={
            "type": "avatar",
            "avatar_id": avatar,
            "audio_asset_id": asset["asset_id"],
            "engine": {"type": motor},
            "aspect_ratio": "1:1",
            "resolution": "720p",
            "fit": "cover",
        }), "pedido do vídeo")
        video_id = pedido["video_id"]
        pendente.write_text(video_id)

    limite = time.monotonic() + ESPERA_MAXIMA_S
    while True:
        v = _dados(requests.get(f"{API}/v3/videos/{video_id}", headers=cabecalho, timeout=60), "consulta")
        if v.get("status") == "completed":
            break
        if v.get("status") == "failed":
            pendente.unlink(missing_ok=True)
            raise ErroAvatar(f"HeyGen não gerou o vídeo: {v.get('failure_code')} {v.get('failure_message')}")
        if time.monotonic() > limite:
            raise ErroAvatar(f"HeyGen demorou demais (vídeo {video_id}); rode de novo para retomar sem pagar outra vez")
        time.sleep(INTERVALO_S)

    r = requests.get(v["video_url"], timeout=600)
    if r.status_code != 200:
        raise ErroAvatar(f"download do avatar: {r.status_code}")
    parcial = clipe.with_suffix(".parcial")
    parcial.write_bytes(r.content)
    parcial.replace(clipe)
    pendente.unlink(missing_ok=True)
    return clipe


def sobrepor(video: Path, trechos: list[tuple[Path, float, float]], largura: int, altura: int, fps: int,
             folga_inicio: float, qualidade: int = 17) -> Path:
    """Cola cada clipe no canto do vídeo. ``trechos`` = [(clipe, inicio_da_cena, duracao_da_cena)].

    O clipe começa a falar ``folga_inicio`` segundos depois do início da cena, junto com o áudio.
    """
    if not trechos:
        return video
    lado = int(altura * 0.28) // 2 * 2
    borda = max(2, round(altura / 270)) // 2 * 2 or 2
    x = largura - lado - 2 * borda - round(largura * 0.028)
    y = altura - lado - 2 * borda - round(altura * 0.19)  # acima da legenda
    entradas, filtros, base = [], [], "0:v"
    for i, (clipe, t0, dur) in enumerate(trechos, start=1):
        entradas += ["-i", str(clipe)]
        filtros.append(
            f"[{i}:v]crop='min(iw,ih)':'min(iw,ih)',scale={lado}:{lado},fps={fps},"
            f"pad={lado + 2 * borda}:{lado + 2 * borda}:{borda}:{borda}:color=0xFFB020,"
            f"tpad=start_mode=clone:start_duration={folga_inicio}:stop_mode=clone:stop_duration={dur:.3f},"
            f"trim=duration={dur:.3f},setpts=PTS-STARTPTS+{t0:.3f}/TB[a{i}]"
        )
        filtros.append(f"[{base}][a{i}]overlay={x}:{y}:eof_action=pass:"
                       f"enable='gte(t,{t0:.3f})*lt(t,{t0 + dur:.3f})'[v{i}]")
        base = f"v{i}"
    saida = video.with_name(video.stem + ".avatar.mp4")
    r = subprocess.run(
        ["ffmpeg", "-v", "error", "-y", "-i", str(video), *entradas, "-filter_complex", ";".join(filtros),
         "-map", f"[{base}]", "-map", "0:a?", "-c:v", "libx264", "-preset", os.environ.get("ROBO_PRESET", "medium"),
         "-crf", str(qualidade), "-pix_fmt", "yuv420p", "-c:a", "copy", "-movflags", "+faststart", str(saida)],
        capture_output=True, text=True,
    )
    if r.returncode != 0:
        raise ErroAvatar(f"ffmpeg falhou ao colar o avatar: {r.stderr[-800:]}")
    saida.replace(video)
    return video
