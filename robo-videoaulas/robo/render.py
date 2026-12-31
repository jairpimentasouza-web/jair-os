"""Transforma cada cena do roteiro em HTML animado e renderiza em MP4."""

from __future__ import annotations

import hashlib
import json
import os
import shutil
import subprocess
from pathlib import Path
from typing import Any

from robo.calculo import amostrar
from robo.roteiro import Cena, Roteiro
from robo.voz import NarracaoCena

RAIZ = Path(__file__).resolve().parent.parent
VISUAL = Path(__file__).resolve().parent / "visual"
MOTOR = ["ilustracoes.js", "experimentos.js", "motor.js"]


class ErroRender(RuntimeError):
    pass


def _url(caminho: str | None) -> str | None:
    if not caminho:
        return None
    if caminho.startswith(("http://", "https://", "data:", "file://")):
        return caminho
    return Path(caminho).resolve().as_uri()


def duracao_cena(cena: Cena, narr: NarracaoCena, roteiro: Roteiro) -> float:
    d = roteiro.audio.folga_inicio + narr.duracao + roteiro.audio.folga_fim
    if cena.duracao_minima:
        d = max(d, cena.duracao_minima)
    return round(d, 3)


def preparar_cena(
    roteiro: Roteiro, cena: Cena, narr: NarracaoCena, valores: dict[str, float], t0: float, total: float, pasta: Path
) -> dict[str, Any]:
    cab = roteiro.audio.folga_inicio
    dur = duracao_cena(cena, narr, roteiro)

    def tempo(ref: Any, padrao: float | None = None) -> float | None:
        if ref is None:
            return padrao
        if isinstance(ref, (int, float)):
            return float(ref)
        if ref not in narr.marcas:
            raise ErroRender(f"cena {cena.id}: marca [[{ref}]] não encontrada")
        return round(cab + narr.tempo_marca(ref), 3)

    elementos = []
    for i, el in enumerate(cena.elementos):
        d = {**el.model_dump(exclude={"em", "ate"}), **(el.model_extra or {})}
        d.pop("em", None)
        d.pop("ate", None)
        d["tIn"] = tempo(el.em, 0.25 + 0.15 * i)
        d["tOut"] = tempo(el.ate)
        for chave in ("itens", "linhas", "destacar", "formas", "pontos", "funcoes", "poses", "baloes", "dados"):
            itens = d.get(chave)
            if not isinstance(itens, list):
                continue
            novos = []
            for it in itens:
                if isinstance(it, dict):
                    it = dict(it)
                    if "em" in it:
                        it["tIn"] = tempo(it.pop("em"))
                    if "ate" in it:
                        it["tOut"] = tempo(it.pop("ate"))
                    if "movimento" in it and isinstance(it["movimento"], dict) and "em" in it["movimento"]:
                        it["movimento"] = {**it["movimento"], "tIn": tempo(it["movimento"].pop("em"))}
                novos.append(it)
            d[chave] = novos
        if "revelar_em" in d:
            d["revelar_tIn"] = tempo(d.pop("revelar_em"))
        if "iniciar_em" in d:
            d["iniciar_tIn"] = tempo(d.pop("iniciar_em"))
        if "pergunta_em" in d:
            d["pergunta_tIn"] = tempo(d.pop("pergunta_em"))
        if isinstance(d.get("ponto_movel"), dict) and "em" in d["ponto_movel"]:
            pm = dict(d["ponto_movel"])
            pm["tIn"] = tempo(pm.pop("em"))
            d["ponto_movel"] = pm
        if isinstance(d.get("rolar"), dict) and "em" in d["rolar"]:
            ro = dict(d["rolar"])
            ro["tIn"] = tempo(ro.pop("em"))
            d["rolar"] = ro
        if el.tipo == "grafico":
            x0, x1 = d["x"]
            for f in d["funcoes"]:
                if "expr" in f:
                    f["pontos"] = amostrar(str(f["expr"]), f.get("var", "x"), f.get("de", x0), f.get("ate_x", x1), valores, int(f.get("amostras", 240)))
        if el.tipo == "experimento" and isinstance(d.get("parametros"), dict):
            from robo.calculo import avaliar

            texto = ("cor", "objeto", "rotulo")

            def calc(k, v):
                if isinstance(v, str) and k not in texto:
                    return avaliar(v, valores)
                if isinstance(v, list):
                    return [{kk: calc(kk, vv) for kk, vv in it.items()} if isinstance(it, dict) else calc(k, it) for it in v]
                return v

            d["parametros"] = {k: calc(k, v) for k, v in d["parametros"].items()}
        if el.tipo in ("imagem", "video"):
            if d.get("gerar") and not d.get("arquivo"):
                from robo.imagens import gerar_imagem

                d["arquivo"] = str(gerar_imagem(d["gerar"], pasta / "imagens"))
            if not d.get("arquivo") or not (d["arquivo"].startswith("http") or Path(d["arquivo"]).exists()):
                raise ErroRender(f"cena {cena.id}: arquivo não encontrado: {d.get('arquivo')}")
            d["src"] = _url(d["arquivo"])
        elementos.append(d)

    if cena.layout == "manim":
        from robo.manim_render import renderizar_manim

        clipe = renderizar_manim(cena, narr, dur, cab, pasta / "manim", roteiro)
        elementos.insert(0, {"tipo": "video", "src": _url(str(clipe)), "tIn": 0, "tOut": None, "area": "cheio", "anim": "nenhuma", "kenburns": False})

    fala = [[round(cab + a, 3), round(cab + b, 3)] for a, b in narr.tempos]
    legenda = [{**w, "a": round(cab + w["a"], 3), "b": round(cab + w["b"], 3)} for w in narr.legenda()]
    v = roteiro.visual
    return {
        "id": cena.id,
        "largura": v.largura,
        "altura": v.altura,
        "fps": v.fps,
        "duracao": dur,
        "duracao_total": total,
        "t0": round(t0, 3),
        "tema": v.tema,
        "cor_destaque": v.cor_destaque,
        "cor_secundaria": v.cor_secundaria,
        "marca": v.marca,
        "avatar": cena.avatar,
        "logo": _url(v.logo),
        "layout": "cheio" if cena.layout == "manim" else cena.layout,
        "titulo": cena.titulo,
        "selo": cena.selo,
        "subtitulo": cena.subtitulo,
        "chips": [],
        "fundo_img": _url(cena.fundo) if cena.fundo and not cena.fundo.startswith("#") else None,
        "legendas": v.legendas,
        "legenda": legenda,
        "fala": fala,
        "pausas": [{"a": round(cab + a, 3), "d": d, "tipo": tp} for a, d, tp in narr.pausas],
        "elementos": elementos,
        "barra_progresso": True,
    }


def _assinatura_motor() -> str:
    h = hashlib.sha256()
    for nome in MOTOR + ["tema.css", "render.mjs"]:
        h.update((VISUAL / nome).read_bytes())
    return h.hexdigest()[:12]


def escrever_html(dados: dict[str, Any], destino: Path) -> Path:
    nm = RAIZ / "node_modules"
    katex = nm / "katex" / "dist"
    inter = nm / "@fontsource" / "inter" / "files"
    if not katex.exists():
        raise ErroRender(f"dependências do motor ausentes: rode `npm install` em {RAIZ}")
    fontes = "\n".join(
        f'@font-face {{ font-family: "Inter"; font-weight: {p}; src: url("{(inter / f"inter-latin-{p}-normal.woff2").as_uri()}") format("woff2"); }}'
        f'@font-face {{ font-family: "Inter"; font-weight: {p}; unicode-range: U+0100-024F; src: url("{(inter / f"inter-latin-ext-{p}-normal.woff2").as_uri()}") format("woff2"); }}'
        for p in (400, 500, 600, 700, 800)
    )
    scripts = "\n".join(f'<script src="{(VISUAL / n).as_uri()}"></script>' for n in MOTOR)
    html = f"""<!doctype html>
<html lang="pt-BR"><head><meta charset="utf-8">
<link rel="stylesheet" href="{(katex / 'katex.min.css').as_uri()}">
<link rel="stylesheet" href="{(VISUAL / 'tema.css').as_uri()}">
<style>{fontes}</style>
<script src="{(katex / 'katex.min.js').as_uri()}"></script>
</head><body>
<div id="palco"><div id="fundo"></div></div>
<script>window.CENA = {json.dumps(dados, ensure_ascii=False)};</script>
{scripts}
</body></html>"""
    destino.parent.mkdir(parents=True, exist_ok=True)
    destino.write_text(html, encoding="utf-8")
    return destino


def chave_cena(dados: dict[str, Any], qualidade: int) -> str:
    bruto = json.dumps(dados, sort_keys=True, ensure_ascii=False) + _assinatura_motor() + str(qualidade)
    return hashlib.sha256(bruto.encode()).hexdigest()[:16]


def rodar_node(trabalhos: list[dict[str, Any]], pasta: Path, workers: int | None = None) -> None:
    if not trabalhos:
        return
    if not shutil.which("node"):
        raise ErroRender("Node.js não encontrado (necessário para renderizar as cenas)")
    arq = pasta / "trabalhos.json"
    arq.write_text(json.dumps({"workers": workers or max(1, (os.cpu_count() or 2) // 2), "trabalhos": trabalhos}, ensure_ascii=False))
    r = subprocess.run(["node", str(VISUAL / "render.mjs"), str(arq)], cwd=RAIZ)
    if r.returncode != 0:
        raise ErroRender("falha ao renderizar (veja o erro acima)")
