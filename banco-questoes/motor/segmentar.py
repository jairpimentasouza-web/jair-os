"""Segmenta uma prova em questões e blocos compartilhados (textos-base e dados).

Saída em coordenadas PDF da prova oficial: o recorte final é feito sobre a página
original, então desenhos, gráficos e fórmulas saem vetoriais, sem perda.
"""
from __future__ import annotations

import re
import unicodedata
from dataclasses import dataclass, field

import pymupdf

from .ocr import Palavra, linhas, ocr_pagina

SECOES = {
    "MATEMATICA": "Matemática", "FISICA": "Física", "QUIMICA": "Química", "BIOLOGIA": "Biologia",
    "INGLES": "Inglês", "PORTUGUES": "Português", "LINGUA PORTUGUESA": "Português",
    "HISTORIA": "História", "GEOGRAFIA": "Geografia", "ESPANHOL": "Espanhol", "REDACAO": "Redação",
}
RE_ESTIMULO = re.compile(r"(leia|observe|considere|analise|texto|figura|gr[aá]fico|tabela).{0,80}quest[õo]es?\s+(?:de\s+)?(\d{1,3})\s*(?:a|e|até|-|–)\s*(\d{1,3})", re.I)
RE_IGNORAR_PAGINA = re.compile(r"^\s*(rascunho|folha de respostas)\s*$", re.I)


def _sem_acento(s: str) -> str:
    return "".join(c for c in unicodedata.normalize("NFD", s) if unicodedata.category(c) != "Mn")


@dataclass
class Evento:
    tipo: str            # "questao" | "estimulo" | "secao"
    pagina: int
    y: float             # topo da linha que abre o evento (pt)
    numero: int | None = None
    rotulo: tuple[float, float, float, float] | None = None  # "Questão 8." na página
    alcance: tuple[int, int] | None = None                  # estímulo: questões X..Y
    disciplina: str | None = None
    titulo: str = ""


@dataclass
class Bloco:
    tipo: str
    numero: int | None
    segmentos: list[dict] = field(default_factory=list)   # [{pagina, bbox}]
    rotulo: dict | None = None
    texto: str = ""
    alcance: tuple[int, int] | None = None
    disciplina: str | None = None
    titulo: str = ""


def _faixas_tinta(pagina: pymupdf.Page, dpi: int = 72) -> list[tuple[float, float, float, float]]:
    """Faixas horizontais com tinta, separadas por branco: [(y0, y1, x0, x1)] em pontos."""
    pix = pagina.get_pixmap(dpi=dpi, colorspace=pymupdf.csGRAY)
    w, h, s = pix.width, pix.height, pix.samples
    k = 72.0 / dpi
    faixas, ini = [], None
    for y in range(h + 1):
        tinta = y < h and min(s[y * w:(y + 1) * w]) < 200
        if tinta and ini is None:
            ini = y
        elif not tinta and ini is not None:
            cols = [x for x in range(w) if any(s[yy * w + x] < 200 for yy in range(ini, y))]
            faixas.append((ini * k, y * k, cols[0] * k, (cols[-1] + 1) * k))
            ini = None
    return faixas


def _limites_pagina(pagina: pymupdf.Page, ls: list[list[Palavra]], perfil: dict) -> tuple[float, float]:
    """Faixa útil da página: tira cabeçalho fixo e o número da página no rodapé.

    O número é achado pela tinta (mancha pequena, perto do centro, isolada no pé da página),
    não pelo OCR, que confunde pedaços de fórmula com números.
    """
    W, H = pagina.rect.width, pagina.rect.height
    topo = float(perfil.get("cabecalho_pt", 0))
    base = H - float(perfil.get("rodape_pt", 0))
    faixas = [f for f in _faixas_tinta(pagina) if f[1] <= base]
    if len(faixas) >= 2:
        y0, y1, x0, x1 = faixas[-1]
        acima = faixas[-2]
        pequena = (x1 - x0) < 45 and (y1 - y0) < 16
        central = abs((x0 + x1) / 2 - W / 2) < W * 0.12 or x0 > W * 0.85 or x1 < W * 0.15
        if pequena and central and y0 > H * 0.85 and y0 - acima[1] >= 5:
            base = y0 - 1.5
    return topo, base


def _numero_pagina(pagina: pymupdf.Page, ls: list[list[Palavra]], indice: int) -> list[list[float]]:
    """Retângulo do número de página impresso, para cobrir no recorte quando ele cai na altura do texto.

    Só aceita número vindo da camada de texto (não do OCR), igual ao da página (índice ±1, para capa
    sem número), no pé da página e com branco em volta, conferido pela tinta.
    """
    H = pagina.rect.height
    out = []
    for l in ls:
        for p in l:
            if p.conf < 100 or p.y0 < H * 0.86 or not re.fullmatch(r"\d{1,3}", p.texto):
                continue
            if int(p.texto) not in (indice, indice + 1):
                continue
            ao_redor = pymupdf.Rect(p.x0 - 14, p.y0 - 4, p.x1 + 14, p.y1 + 4)
            pix = pagina.get_pixmap(clip=ao_redor, dpi=100, colorspace=pymupdf.csGRAY)
            dentro = pymupdf.Rect(p.x0 - 1, p.y0 - 1, p.x1 + 1, p.y1 + 1)
            k = 100 / 72.0
            w = pix.width
            sujo = False
            for y in range(pix.height):
                for x in range(w):
                    if pix.samples[y * w + x] < 200:
                        px, py = ao_redor.x0 + x / k, ao_redor.y0 + y / k
                        if not dentro.contains(pymupdf.Point(px, py)):
                            sujo = True
                            break
                if sujo:
                    break
            if not sujo:
                out.append([round(v, 2) for v in dentro])
    return out


def _aparar(pagina: pymupdf.Page, r: pymupdf.Rect, margem: float = 3.0) -> pymupdf.Rect | None:
    """Encolhe o retângulo até a tinta (sem branco sobrando). None se estiver vazio."""
    if r.is_empty or r.height < 2:
        return None
    pix = pagina.get_pixmap(clip=r, dpi=100, colorspace=pymupdf.csGRAY)
    w, h, amostras = pix.width, pix.height, pix.samples
    linhas_tinta = [y for y in range(h) if min(amostras[y * w:(y + 1) * w]) < 200]
    if not linhas_tinta:
        return None
    cols = [x for x in range(w) if any(amostras[y * w + x] < 200 for y in range(linhas_tinta[0], linhas_tinta[-1] + 1, 2))]
    if not cols:
        return None
    k = 72.0 / 100
    out = pymupdf.Rect(r.x0 + cols[0] * k - margem, r.y0 + linhas_tinta[0] * k - margem,
                       r.x0 + (cols[-1] + 1) * k + margem, r.y0 + (linhas_tinta[-1] + 1) * k + margem)
    return out & r


def segmentar(pdf: pymupdf.Document, perfil: dict, idioma: str = "por") -> tuple[list[Bloco], list[str]]:
    """Devolve (blocos em ordem de leitura, avisos)."""
    marcador = re.compile(perfil.get("marcador", r"^Quest[ãa]o$"))
    avisos: list[str] = []
    eventos: list[Evento] = []
    paginas_uteis: dict[int, tuple[float, float]] = {}
    textos: dict[int, list[tuple[float, str]]] = {}
    mascaras: dict[int, list[list[float]]] = {}

    for i in range(pdf.page_count):
        pg = pdf[i]
        ls = linhas(ocr_pagina(pg, idioma))
        conteudo = [l for l in ls if len(" ".join(p.texto for p in l).strip()) > 0]
        corpo = " ".join(" ".join(p.texto for p in l) for l in conteudo)
        if len(corpo.split()) < 8 or RE_IGNORAR_PAGINA.match(" ".join(p.texto for p in conteudo[0]) if conteudo else ""):
            continue  # capa curta, rascunho, página em branco
        paginas_uteis[i] = _limites_pagina(pg, ls, perfil)
        mascaras[i] = _numero_pagina(pg, ls, i)
        textos[i] = [(min(p.y0 for p in l), " ".join(p.texto for p in l)) for l in ls]
        for l in ls:
            y = min(p.y0 for p in l) - 2
            # questão: "Questão" + número no começo da linha
            if marcador.match(l[0].texto) and len(l) > 1:
                m = re.match(r"^(\d{1,3})[.:)]?$", l[1].texto)
                if m:
                    rot = (l[0].x0, min(l[0].y0, l[1].y0), l[1].x1, max(l[0].y1, l[1].y1))
                    eventos.append(Evento("questao", i, y, numero=int(m.group(1)), rotulo=rot))
                    continue
            txt = " ".join(p.texto for p in l)
            plano = _sem_acento(txt).upper().strip(" .:")
            if plano in SECOES:
                eventos.append(Evento("secao", i, y, disciplina=SECOES[plano], titulo=txt.strip()))
                continue
            m = RE_ESTIMULO.search(txt)
            if m and l[0].x0 < pg.rect.width * 0.3:
                rot = (min(p.x0 for p in l), min(p.y0 for p in l), max(p.x1 for p in l), max(p.y1 for p in l))
                eventos.append(Evento("estimulo", i, y, alcance=(int(m.group(2)), int(m.group(3))), titulo=txt.strip(), rotulo=rot))

    if not eventos:
        return [], ["nenhum marcador encontrado"]

    # cada evento é dono do conteúdo até o próximo evento (atravessando páginas úteis)
    blocos: list[Bloco] = []
    disciplina_atual = None
    ordem = sorted(paginas_uteis)
    for k, ev in enumerate(eventos):
        prox = eventos[k + 1] if k + 1 < len(eventos) else None
        if ev.tipo == "secao":
            disciplina_atual = ev.disciplina
        b = Bloco({"questao": "questao", "estimulo": "texto", "secao": "dados"}[ev.tipo], ev.numero,
                  alcance=ev.alcance, disciplina=disciplina_atual, titulo=ev.titulo)
        fim_pag = prox.pagina if prox else ev.pagina
        for i in [p for p in ordem if ev.pagina <= p <= fim_pag]:
            topo, base = paginas_uteis[i]
            y0 = max(topo, ev.y) if i == ev.pagina else topo
            y1 = min(base, prox.y) if (prox and i == prox.pagina) else base
            pg = pdf[i]
            r = _aparar(pg, pymupdf.Rect(pg.rect.x0, y0, pg.rect.x1, y1))
            if r and i != ev.pagina and r.height < 12:
                r = None  # resto de cabeçalho/traço na página seguinte, não é conteúdo
            if r:
                seg = {"pagina": i, "bbox": [round(v, 2) for v in r]}
                cobrir = [m for m in mascaras.get(i, []) if r.intersects(pymupdf.Rect(m))]
                if cobrir:
                    seg["mascaras"] = cobrir
                b.segmentos.append(seg)
                b.texto += "\n".join(t for (ty, t) in textos[i] if y0 - 1 <= ty < y1) + "\n"
        if ev.rotulo:
            b.rotulo = {"pagina": ev.pagina, "bbox": [round(v, 2) for v in ev.rotulo]}
        if not b.segmentos:
            avisos.append(f"{b.tipo} {b.numero or b.titulo!r}: recorte vazio")
            continue
        blocos.append(b)

    # preâmbulo de seção vira "dados" só se tiver conteúdo além do título
    blocos = [b for b in blocos if not (b.tipo == "dados" and len(b.texto.split()) < 6)]
    nums = [b.numero for b in blocos if b.tipo == "questao"]
    if nums:
        faltando = sorted(set(range(min(nums), max(nums) + 1)) - set(nums))
        repetidas = sorted({n for n in nums if nums.count(n) > 1})
        if faltando:
            avisos.append(f"questões não encontradas: {faltando}")
        if repetidas:
            avisos.append(f"questões repetidas: {repetidas}")
    for b in blocos:
        if b.tipo == "questao" and sum(s["bbox"][3] - s["bbox"][1] for s in b.segmentos) > 1500:
            avisos.append(f"questão {b.numero}: recorte muito alto, conferir")
    return blocos, avisos
