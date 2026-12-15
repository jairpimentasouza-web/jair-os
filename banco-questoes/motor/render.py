"""Montagem de cadernos (PDF vetorial e DOCX) a partir dos recortes oficiais.

Cada questão é colada da página original com show_pdf_page (vetorial: texto, fórmulas,
gráficos e desenhos ficam nítidos em qualquer zoom). O rótulo original ("Questão 8.")
é coberto e no lugar entra a fonte ("ITA 2026"); a numeração nova vai na margem.
"""
from __future__ import annotations

import io
import pathlib
from dataclasses import dataclass, field

import pymupdf

from .fontes import baixar

A4 = pymupdf.paper_rect("a4")
COR = (0.07, 0.24, 0.47)        # azul-petróleo das marcas
CINZA = (0.45, 0.45, 0.45)
FONTES = {
    "reg": "/usr/share/fonts/truetype/liberation/LiberationSans-Regular.ttf",
    "neg": "/usr/share/fonts/truetype/liberation/LiberationSans-Bold.ttf",
}


@dataclass
class Layout:
    margem_esq: float = 40
    margem_dir: float = 40
    margem_sup: float = 62
    margem_inf: float = 48
    calha: float = 30          # espaço do número da questão
    espaco: float = 16         # entre questões
    escala_max: float = 1.0


@dataclass
class Caderno:
    titulo: str
    subtitulo: str = ""
    layout: Layout = field(default_factory=Layout)
    incluir_dados: bool = True
    gabarito_no_fim: bool = True


class _Fontes:
    def __init__(self, doc: pymupdf.Document):
        self.ok = all(pathlib.Path(p).exists() for p in FONTES.values())

    def nome(self, peso: str) -> dict:
        if self.ok:
            return {"fontname": "lib" + peso, "fontfile": FONTES[peso]}
        return {"fontname": "hebo" if peso == "neg" else "helv"}


def _largura_texto(texto: str, tam: float, peso: str) -> float:
    try:
        f = pymupdf.Font(fontfile=FONTES[peso])
    except Exception:
        f = pymupdf.Font("helv")
    return f.text_length(texto, fontsize=tam)


class Montador:
    def __init__(self, caderno: Caderno):
        self.c, self.L = caderno, caderno.layout
        self.doc = pymupdf.open()
        self.fontes = _Fontes(self.doc)
        self.fontes_pdf: dict[str, pymupdf.Document] = {}
        self.pagina: pymupdf.Page | None = None
        self.y = 0.0

    # ---------- infraestrutura ----------
    def _pdf(self, url: str) -> pymupdf.Document:
        if url not in self.fontes_pdf:
            self.fontes_pdf[url] = pymupdf.open(baixar(url))
        return self.fontes_pdf[url]

    def _texto(self, pg, x, y, texto, tam, peso="reg", cor=(0, 0, 0)):
        pg.insert_text((x, y), texto, fontsize=tam, color=cor, **self.fontes.nome(peso))

    def _nova_pagina(self):
        L = self.L
        self.pagina = self.doc.new_page(width=A4.width, height=A4.height)
        n = self.doc.page_count
        pg = self.pagina
        self._texto(pg, L.margem_esq, 34, self.c.titulo, 9, "neg", COR)
        if self.c.subtitulo:
            w = _largura_texto(self.c.subtitulo, 8.5, "reg")
            self._texto(pg, A4.width - L.margem_dir - w, 34, self.c.subtitulo, 8.5, "reg", CINZA)
        pg.draw_line((L.margem_esq, 41), (A4.width - L.margem_dir, 41), color=COR, width=0.8)
        num = str(n)
        self._texto(pg, (A4.width - _largura_texto(num, 9, "reg")) / 2, A4.height - 24, num, 9, "reg", CINZA)
        self.y = L.margem_sup

    def _cabe(self, altura: float) -> bool:
        return self.pagina is not None and self.y + altura <= A4.height - self.L.margem_inf

    def _escala(self, segmentos: list[dict]) -> float:
        larg = A4.width - self.L.margem_esq - self.L.margem_dir - self.L.calha
        maior = max(s["bbox"][2] - s["bbox"][0] for s in segmentos)
        return min(self.L.escala_max, larg / maior)

    # ---------- blocos ----------
    def _colar(self, url: str, segmentos: list[dict], rotulo: dict | None, texto_rotulo: str | None,
               numero: str | None, faixa: str | None = None):
        """Cola um bloco (questão ou texto-base). Quebra de página entre segmentos se precisar."""
        L, src = self.L, self._pdf(url)
        esc = self._escala(segmentos)
        altura_total = sum((s["bbox"][3] - s["bbox"][1]) * esc for s in segmentos) + (16 if faixa else 0)
        util = A4.height - L.margem_sup - L.margem_inf
        if not self._cabe(min(altura_total, util)):
            self._nova_pagina()
        x0 = L.margem_esq + L.calha
        if faixa:  # barra de título do texto-base
            pg = self.pagina
            pg.draw_rect(pymupdf.Rect(L.margem_esq, self.y, A4.width - L.margem_dir, self.y + 13), color=None, fill=(0.92, 0.95, 0.99))
            self._texto(pg, L.margem_esq + 4, self.y + 9.5, faixa, 8.5, "neg", COR)
            self.y += 16
        primeiro = True
        for s in segmentos:
            bb = pymupdf.Rect(s["bbox"])
            h = bb.height * esc
            if not self._cabe(h):
                if h > util:  # segmento maior que a página: reduz para caber
                    esc2 = util / bb.height
                    self._nova_pagina(); h = bb.height * esc2
                else:
                    esc2 = esc; self._nova_pagina()
            else:
                esc2 = esc
            destino = pymupdf.Rect(x0, self.y, x0 + bb.width * esc2, self.y + h)
            self.pagina.show_pdf_page(destino, src, s["pagina"], clip=bb)
            for m in s.get("mascaras", []):  # número de página da prova original
                mr = pymupdf.Rect(m) & bb
                if not mr.is_empty:
                    self.pagina.draw_rect(pymupdf.Rect(x0 + (mr.x0 - bb.x0) * esc2, self.y + (mr.y0 - bb.y0) * esc2,
                                                       x0 + (mr.x1 - bb.x0) * esc2, self.y + (mr.y1 - bb.y0) * esc2), color=None, fill=(1, 1, 1))
            if primeiro and numero:
                self._texto(self.pagina, L.margem_esq, self.y + 11, numero, 12, "neg", COR)
            if rotulo and rotulo["pagina"] == s["pagina"] and texto_rotulo is not None:
                r = pymupdf.Rect(rotulo["bbox"])
                if bb.intersects(r):
                    rr = pymupdf.Rect(x0 + (r.x0 - bb.x0) * esc2 - 0.5, self.y + (r.y0 - bb.y0) * esc2 - 0.8,
                                      x0 + (r.x1 - bb.x0) * esc2 + 1.5, self.y + (r.y1 - bb.y0) * esc2 + 0.8)
                    self.pagina.draw_rect(rr, color=None, fill=(1, 1, 1))
                    if texto_rotulo:
                        tam = min(9.5, rr.height * 0.95)
                        while tam > 5 and _largura_texto(texto_rotulo, tam, "neg") > rr.width + 40:
                            tam -= 0.25
                        self._texto(self.pagina, rr.x0 + 0.5, rr.y1 - (rr.height - tam) / 2 - 1.2, texto_rotulo, tam, "neg", COR)
            self.y += h
            primeiro = False
        self.y += L.espaco

    def montar(self, questoes: list[dict], estimulos: dict[str, dict], provas: dict[str, dict]) -> pymupdf.Document:
        self._nova_pagina()
        numero_novo = {q["id"]: i + 1 for i, q in enumerate(questoes)}
        ja_postos: set[str] = set()
        for q in questoes:
            url = provas[q["prova_id"]]["url_prova"]
            if self.c.incluir_dados:
                for eid in q.get("dados", []):
                    if eid not in ja_postos and eid in estimulos:
                        e = estimulos[eid]
                        self._colar(url, e["segmentos"], None, None, None, f"Dados — {q['disciplina']} ({q['rotulo_fonte']})")
                        ja_postos.add(eid)
            for eid in q.get("estimulos", []):
                if eid in ja_postos or eid not in estimulos:
                    continue
                e = estimulos[eid]
                nums = sorted(numero_novo[x["id"]] for x in questoes if eid in x.get("estimulos", []))
                faixa = f"Texto para a questão {nums[0]}" if len(nums) == 1 else f"Texto para as questões {nums[0]} a {nums[-1]}"
                self._colar(url, e["segmentos"], e.get("rotulo"), "", None, faixa)
                ja_postos.add(eid)
            self._colar(url, q["segmentos"], q.get("rotulo"), f"({q['rotulo_fonte']})", str(numero_novo[q["id"]]))
        if self.c.gabarito_no_fim:
            self._gabarito(questoes)
        self.doc.set_metadata({"title": self.c.titulo, "subject": self.c.subtitulo, "creator": "banco-questoes"})
        return self.doc

    def _gabarito(self, questoes: list[dict]):
        L = self.L
        self._nova_pagina()
        pg = self.pagina
        self._texto(pg, L.margem_esq, self.y + 6, "Gabarito", 16, "neg", COR)
        self.y += 26
        cols, larg = 6, (A4.width - L.margem_esq - L.margem_dir) / 6
        for i, q in enumerate(questoes):
            if not self._cabe(16):
                self._nova_pagina(); pg = self.pagina
            c, r = i % cols, i // cols
            if c == 0 and i:
                self.y += 16
            x = L.margem_esq + c * larg
            resp = "anulada" if q.get("anulada") else (q.get("gabarito") or "—")
            self._texto(pg, x, self.y, f"{i + 1}.", 10, "neg", COR)
            self._texto(pg, x + 24, self.y, resp, 10, "reg")
        self.y += 30
        fontes = sorted({(q["rotulo_fonte"]) for q in questoes})
        self._texto(pg, L.margem_esq, self.y, "Fontes: provas e gabaritos oficiais — " + ", ".join(fontes) + ".", 8, "reg", CINZA)


def caderno_pdf(questoes, estimulos, provas, caderno: Caderno, saida: pathlib.Path) -> pathlib.Path:
    doc = Montador(caderno).montar(questoes, estimulos, provas)
    doc.save(saida, garbage=4, deflate=True, clean=True)
    return saida


def caderno_docx(questoes, estimulos, provas, caderno: Caderno, saida: pathlib.Path, dpi: int = 300) -> pathlib.Path:
    """DOCX editável: cada bloco vira uma imagem de alta resolução (o PDF continua sendo a versão vetorial)."""
    from docx import Document
    from docx.enum.text import WD_ALIGN_PARAGRAPH
    from docx.shared import Cm, Pt, RGBColor

    pdf = Montador(Caderno(caderno.titulo, caderno.subtitulo, caderno.layout, caderno.incluir_dados, False)).montar(questoes, estimulos, provas)
    d = Document()
    sec = d.sections[0]
    sec.page_height, sec.page_width = Cm(29.7), Cm(21.0)
    sec.left_margin = sec.right_margin = Cm(1.6)
    sec.top_margin, sec.bottom_margin = Cm(1.6), Cm(1.5)
    t = d.add_paragraph(); r = t.add_run(caderno.titulo); r.bold = True; r.font.size = Pt(15); r.font.color.rgb = RGBColor(0x12, 0x3D, 0x78)
    if caderno.subtitulo:
        d.add_paragraph(caderno.subtitulo).runs[0].font.size = Pt(9)
    larg = sec.page_width - sec.left_margin - sec.right_margin
    for pg in pdf:
        # recorta cada página do caderno em faixas de conteúdo (sem o cabeçalho e o número)
        clip = pymupdf.Rect(0, 46, A4.width, A4.height - 36)
        pix = pg.get_pixmap(clip=clip, dpi=dpi)
        img = io.BytesIO(pix.tobytes("png"))
        p = d.add_paragraph(); p.alignment = WD_ALIGN_PARAGRAPH.CENTER
        p.add_run().add_picture(img, width=larg)
    d.add_page_break()
    h = d.add_paragraph(); rr = h.add_run("Gabarito"); rr.bold = True; rr.font.size = Pt(14)
    tab = d.add_table(rows=0, cols=6)
    linha = None
    for i, q in enumerate(questoes):
        if i % 6 == 0:
            linha = tab.add_row().cells
        linha[i % 6].text = f"{i + 1}. " + ("anulada" if q.get("anulada") else (q.get("gabarito") or "—"))
    d.save(saida)
    return saida


def pdf_para_docx(pdf_path: pathlib.Path, saida: pathlib.Path, dpi: int = 220) -> pathlib.Path:
    """DOCX a partir de um PDF pronto: uma imagem de alta resolução por página, sem margens extras."""
    from docx import Document
    from docx.shared import Cm

    src = pymupdf.open(pdf_path)
    d = Document()
    sec = d.sections[0]
    sec.page_height, sec.page_width = Cm(29.7), Cm(21.0)
    sec.left_margin = sec.right_margin = sec.top_margin = sec.bottom_margin = Cm(0.5)
    for i, pg in enumerate(src):
        img = io.BytesIO(pg.get_pixmap(dpi=dpi).tobytes("png"))
        p = d.add_paragraph()
        p.paragraph_format.space_after = 0
        p.add_run().add_picture(img, height=Cm(28.6))
    d.save(saida)
    return saida
