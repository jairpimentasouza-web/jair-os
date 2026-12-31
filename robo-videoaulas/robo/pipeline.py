"""Orquestra a produção completa de uma videoaula."""

from __future__ import annotations

import json
import re
import shutil
import time
import unicodedata
from pathlib import Path

from robo import avatar, montagem, qa, render
from robo.roteiro import Roteiro, carregar
from robo.voz import NarracaoCena, narrar


def slug(txt: str) -> str:
    s = unicodedata.normalize("NFKD", txt).encode("ascii", "ignore").decode()
    return re.sub(r"[^a-z0-9]+", "-", s.lower()).strip("-")[:60] or "aula"


def _linha_do_tempo(r: Roteiro, narr: dict[str, NarracaoCena]) -> list[tuple[str, float, float]]:
    cenas, t = [], 0.0
    for c in r.cenas:
        # número inteiro de quadros: sem isso o arredondamento acumula e o áudio descola do vídeo
        d = round(render.duracao_cena(c, narr[c.id], r) * r.visual.fps) / r.visual.fps
        cenas.append((c.id, round(t, 3), d))
        t += d
    return cenas


def produzir(
    caminho: str | Path,
    saida: str | Path | None = None,
    rascunho: bool = False,
    so_cenas: list[str] | None = None,
    refinar: bool | None = None,
    workers: int | None = None,
) -> dict:
    inicio = time.time()
    roteiro, valores = carregar(caminho)
    if rascunho:  # prévia rápida: meia resolução, 15 fps
        roteiro.visual.largura, roteiro.visual.altura, roteiro.visual.fps = roteiro.visual.largura // 2, roteiro.visual.altura // 2, 15
    pasta = Path(saida or Path("saida") / slug(roteiro.titulo))
    pasta.mkdir(parents=True, exist_ok=True)
    com_avatar = [] if rascunho else [c.id for c in roteiro.cenas if c.avatar]
    if com_avatar:
        avatar.verificar_config()
        marca = roteiro.visual.marca or roteiro.autor
        roteiro.visual.marca = f"{marca} · {avatar.ROTULO}" if marca else avatar.ROTULO.capitalize()
        if roteiro.voz.provedor != "elevenlabs":
            print("  ⚠️  avatar com voz genérica; para sair com a sua voz use voz.provedor: elevenlabs")
    print(f"🤖 Robô de Videoaulas — {roteiro.titulo}")
    print(f"   saída: {pasta.resolve()}")

    print("1/4 narração neural")
    narr = narrar(roteiro, pasta, cenas=so_cenas, refinar=refinar)

    print("2/4 cenas animadas")
    linha = _linha_do_tempo(roteiro, narr)
    total = sum(d for _, _, d in linha)
    qualidade = 23 if rascunho else 17
    trabalhos, clipes = [], []
    pasta_cenas = pasta / "cenas"
    for (cid, t0, dur), cena in zip(linha, roteiro.cenas):
        dados = render.preparar_cena(roteiro, cena, narr[cid], valores, t0, total, pasta)
        chave = render.chave_cena(dados, qualidade)
        mp4 = pasta_cenas / f"{cid}.{chave}.mp4"
        html = render.escrever_html(dados, pasta_cenas / f"{cid}.html")
        clipes.append(mp4)
        if mp4.exists():
            continue
        if so_cenas and cid not in so_cenas:
            print(f"  (cena {cid} desatualizada, mas fora de --cenas)")
        trabalhos.append({"nome": cid, "html": str(html), "saida": str(mp4), "duracao": dur, "fps": roteiro.visual.fps,
                          "largura": roteiro.visual.largura, "altura": roteiro.visual.altura, "qualidade": qualidade})
    if so_cenas:
        trabalhos = [t for t in trabalhos if t["nome"] in so_cenas]
    print(f"  {len(trabalhos)} cena(s) para renderizar, {len(clipes) - len(trabalhos)} em cache")
    render.rodar_node(trabalhos, pasta, workers)
    faltando = [c for c in clipes if not c.exists()]
    if faltando:
        print(f"  ⚠️  {len(faltando)} cena(s) ainda sem vídeo; montagem final adiada")
        return {"pasta": str(pasta), "parcial": True}

    print("3/4 montagem e masterização de áudio")
    nome = slug(roteiro.titulo) + ("-rascunho" if rascunho else "")
    trilha = montagem.trilha_narracao(linha, narr, roteiro.audio.folga_inicio, pasta / "narracao.wav")
    mestre = pasta / "audio_master.wav"
    montagem.mixar_e_masterizar(trilha, roteiro.audio.musica, roteiro.audio.volume_musica, roteiro.audio.alvo_lufs, mestre)
    video = montagem.juntar_cenas(clipes, mestre, pasta / f"{nome}.mp4")
    if com_avatar:
        print(f"  🧑‍🏫 avatar em {len(com_avatar)} cena(s)")
        trechos = [(avatar.gerar_clipe(narr[cid].wav, pasta / "avatar"), t0, dur) for cid, t0, dur in linha if cid in com_avatar]
        v = roteiro.visual
        avatar.sobrepor(video, trechos, v.largura, v.altura, v.fps, roteiro.audio.folga_inicio, qualidade)
    montagem.escrever_srt(linha, narr, roteiro.audio.folga_inicio, pasta / f"{nome}.srt")
    montagem.escrever_capitulos(linha, {c.id: c.titulo for c in roteiro.cenas}, pasta / "capitulos.txt")
    montagem.miniatura(video, min(1.6, linha[0][2] - 0.2), pasta / "miniatura.jpg")
    _limpar_cache_antigo(pasta_cenas, clipes)

    print("4/4 controle de qualidade")
    rel = qa.avaliar(video, roteiro, narr, {cid: d for cid, _, d in linha}, pasta)
    for e in rel.erros:
        print(f"  ❌ {e}")
    for a in rel.avisos:
        print(f"  ⚠️  {a}")
    print(f"{'✅' if rel.aprovado else '❌'} {video}  ({total:.1f}s de aula, produzida em {time.time() - inicio:.0f}s)")
    resumo = {"video": str(video), "srt": str(pasta / f"{nome}.srt"), "qa": str(pasta / "qa.md"), "aprovado": rel.aprovado,
              "duracao_s": round(total, 2), "cenas": [{"id": c, "inicio": t0, "duracao": d} for c, t0, d in linha]}
    (pasta / "resumo.json").write_text(json.dumps(resumo, indent=2, ensure_ascii=False))
    return resumo


def previa(caminho: str | Path, cena_id: str, tempos: list[float] | None, saida: str | Path | None = None) -> list[Path]:
    """Gera PNGs de quadros específicos de uma cena (rápido, para conferir o visual)."""
    roteiro, valores = carregar(caminho)
    pasta = Path(saida or Path("saida") / slug(roteiro.titulo))
    narr = narrar(roteiro, pasta)
    linha = _linha_do_tempo(roteiro, narr)
    total = sum(d for _, _, d in linha)
    for (cid, t0, dur), cena in zip(linha, roteiro.cenas):
        if cid != cena_id:
            continue
        dados = render.preparar_cena(roteiro, cena, narr[cid], valores, t0, total, pasta)
        html = render.escrever_html(dados, pasta / "previas" / f"{cid}.html")
        ts = tempos or [round(dur * k / 5, 2) for k in range(1, 5)]
        base = pasta / "previas" / cid
        render.rodar_node([{"nome": cid, "html": str(html), "saida": str(base), "quadros": ts,
                            "largura": roteiro.visual.largura, "altura": roteiro.visual.altura, "duracao": dur, "fps": 1}], pasta, 1)
        return [Path(f"{base}_{i:02d}.png") for i in range(len(ts))]
    raise SystemExit(f"cena {cena_id!r} não existe")


def _limpar_cache_antigo(pasta: Path, atuais: list[Path]) -> None:
    manter = {p.name for p in atuais}
    for f in pasta.glob("*.mp4"):
        if f.name not in manter:
            f.unlink(missing_ok=True)


def limpar(pasta: Path) -> None:
    shutil.rmtree(pasta, ignore_errors=True)
