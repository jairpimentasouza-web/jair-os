"""Caderno comentado: a questão oficial (vetorial) seguida da resolução passo a passo.

As resoluções ficam em resolucoes/<prova>/<qNNN>.md (YAML no topo + Markdown com fórmulas em $...$).
O recorte de cada questão vira SVG vetorial; o HTML é montado e impresso em PDF pelo Chromium
(render/comentado.mjs, com KaTeX para as fórmulas).
"""
from __future__ import annotations

import json
import pathlib
import subprocess
import tempfile

import pymupdf
import yaml

from .fontes import RAIZ, baixar

RESOLUCOES = RAIZ / "resolucoes"
RENDER = RAIZ / "render" / "comentado.mjs"
COR = (0.07, 0.24, 0.47)


def carregar_resolucoes() -> dict[str, dict]:
    """questao_id -> {meta..., 'md': corpo, 'arquivo': caminho}"""
    res = {}
    for arq in sorted(RESOLUCOES.glob("*/*.md")):
        txt = arq.read_text(encoding="utf-8")
        if not txt.startswith("---"):
            raise ValueError(f"{arq}: falta o cabeçalho YAML")
        _, cab, corpo = txt.split("---", 2)
        meta = yaml.safe_load(cab) or {}
        qid = meta.get("questao") or f"{arq.parent.name}-{arq.stem}"
        res[qid] = {**meta, "md": corpo.strip(), "arquivo": str(arq.relative_to(RAIZ))}
    return res


def conferir(questoes: list[dict], res: dict[str, dict]) -> list[str]:
    """A resposta a que a resolução chega precisa ser a do gabarito oficial."""
    erros = []
    for q in questoes:
        r = res.get(q["id"])
        if not r:
            continue
        if q.get("anulada"):
            continue
        if str(r.get("resposta", "")).upper() != (q.get("gabarito") or "").upper():
            erros.append(f"{q['id']}: resolução chega a {r.get('resposta')!r}, gabarito oficial {q.get('gabarito')!r}")
    return erros


def _svg(src: pymupdf.Document, seg: dict, rotulo: dict | None, texto_rotulo: str | None) -> tuple[str, float]:
    """Recorte vetorial de um segmento, com número de página e rótulo original cobertos."""
    bb = pymupdf.Rect(seg["bbox"])
    doc = pymupdf.open()
    pg = doc.new_page(width=bb.width, height=bb.height)
    pg.show_pdf_page(pg.rect, src, seg["pagina"], clip=bb)

    def local(r):
        return pymupdf.Rect(r.x0 - bb.x0, r.y0 - bb.y0, r.x1 - bb.x0, r.y1 - bb.y0)

    for m in seg.get("mascaras", []):
        mr = pymupdf.Rect(m) & bb
        if not mr.is_empty:
            pg.draw_rect(local(mr), color=None, fill=(1, 1, 1))
    if rotulo and rotulo["pagina"] == seg["pagina"] and texto_rotulo is not None:
        r = pymupdf.Rect(rotulo["bbox"])
        if bb.intersects(r):
            rr = local(r)
            rr = pymupdf.Rect(rr.x0 - 0.5, rr.y0 - 0.8, rr.x1 + 1.5, rr.y1 + 0.8)
            pg.draw_rect(rr, color=None, fill=(1, 1, 1))
            if texto_rotulo:
                tam = min(9.5, rr.height * 0.95)
                pg.insert_text((rr.x0 + 0.5, rr.y1 - (rr.height - tam) / 2 - 1.2), texto_rotulo,
                               fontsize=tam, fontname="hebo", color=COR)
    svg = pg.get_svg_image(text_as_path=True)
    doc.close()
    return svg, bb.width


def caderno_comentado(questoes: list[dict], estimulos: dict[str, dict], provas: dict[str, dict], titulo: str,
                      subtitulo: str, saida: pathlib.Path, so_com_resolucao: bool = True) -> tuple[pathlib.Path, list[str]]:
    res = carregar_resolucoes()
    erros = conferir(questoes, res)
    if erros:
        raise SystemExit("Resoluções que não batem com o gabarito oficial:\n  " + "\n  ".join(erros))
    if so_com_resolucao:
        questoes = [q for q in questoes if q["id"] in res]
    if not questoes:
        raise SystemExit("nenhuma questão com resolução para esse filtro")
    faltam = [q["id"] for q in questoes if q["id"] not in res]

    tmp = pathlib.Path(tempfile.mkdtemp(prefix="comentado-"))
    pdfs: dict[str, pymupdf.Document] = {}

    def fonte(pid):
        url = provas[pid]["url_prova"]
        if url not in pdfs:
            pdfs[url] = pymupdf.open(baixar(url))
        return pdfs[url]

    n_svg = 0

    def blocos(src, segmentos, rotulo=None, texto_rotulo=None):
        nonlocal n_svg
        out = []
        for s in segmentos:
            svg, larg = _svg(src, s, rotulo, texto_rotulo)
            n_svg += 1
            nome = f"s{n_svg:04d}.svg"
            (tmp / nome).write_text(svg, encoding="utf-8")
            out.append({"arquivo": nome, "largura": round(larg, 2)})
        return out

    numero_novo = {q["id"]: i + 1 for i, q in enumerate(questoes)}
    itens, ja = [], set()
    for q in questoes:
        src = fonte(q["prova_id"])
        dados = []
        for eid in q.get("dados", []):
            if eid in estimulos and eid not in ja:
                dados.append({"titulo": f"Dados da prova — {q['disciplina']} ({q['rotulo_fonte']})",
                              "svgs": blocos(src, estimulos[eid]["segmentos"])})
                ja.add(eid)
        textos = []
        for eid in q.get("estimulos", []):
            if eid in estimulos and eid not in ja:
                e = estimulos[eid]
                nums = sorted(numero_novo[x["id"]] for x in questoes if eid in x.get("estimulos", []))
                tit = f"Texto para a questão {nums[0]}" if len(nums) == 1 else f"Texto para as questões {nums[0]} a {nums[-1]}"
                textos.append({"titulo": tit, "svgs": blocos(src, e["segmentos"], e.get("rotulo"), "")})
                ja.add(eid)
        r = res.get(q["id"], {})
        itens.append({
            "numero": numero_novo[q["id"]], "id": q["id"], "fonte": q["rotulo_fonte"],
            "original": q["numero"], "fase": provas[q["prova_id"]].get("fase"),
            "disciplina": q["disciplina"], "assunto": r.get("assunto") or q.get("assunto"),
            "nivel": r.get("nivel"), "conceitos": r.get("conceitos") or [],
            "gabarito": q.get("gabarito"), "anulada": q.get("anulada"),
            "dados": dados, "textos": textos,
            "svgs": blocos(src, q["segmentos"], q.get("rotulo"), f"({q['rotulo_fonte']})"),
            "md": r.get("md"), "revisao": r.get("revisao", "pendente"),
        })
    fontes = sorted({f"{provas[q['prova_id']]['banca']} {provas[q['prova_id']]['ano']} — {provas[q['prova_id']]['url_prova']}"
                     for q in questoes})
    entrada = {"titulo": titulo, "subtitulo": subtitulo, "itens": itens, "fontes": fontes}
    (tmp / "entrada.json").write_text(json.dumps(entrada, ensure_ascii=False), encoding="utf-8")
    saida.parent.mkdir(parents=True, exist_ok=True)
    subprocess.run(["node", str(RENDER), str(tmp / "entrada.json"), str(saida.resolve())], check=True,
                   cwd=RENDER.parent)
    return saida, faltam
