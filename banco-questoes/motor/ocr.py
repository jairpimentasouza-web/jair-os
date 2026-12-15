"""OCR das páginas (Tesseract) só para localizar marcadores e indexar o texto.

O recorte final usa a página original (vetorial), nunca a imagem do OCR.
"""
from __future__ import annotations

import csv
import io
import subprocess
import tempfile
import unicodedata
from dataclasses import dataclass

import pymupdf

DPI_OCR = 200


@dataclass
class Palavra:
    texto: str
    x0: float  # em pontos PDF
    y0: float
    x1: float
    y1: float
    conf: float
    linha: tuple[int, int, int]  # (bloco, parágrafo, linha) do Tesseract


_ACENTOS = {"˜": "̃", "´": "́", "ˆ": "̂", "`": "̀", "¨": "̈", "~": "̃"}


def normalizar(texto: str) -> str:
    """Junta acentos soltos de PDFs gerados em LaTeX: 'Quest˜ao' → 'Questão', 'F´ISICA' → 'FÍSICA', 'c¸' → 'ç'."""
    texto = texto.replace("c¸", "ç").replace("C¸", "Ç").replace("¸", "")
    out, i = [], 0
    while i < len(texto):
        ch = texto[i]
        if ch in _ACENTOS and i + 1 < len(texto) and texto[i + 1].isalpha():
            out.append(unicodedata.normalize("NFC", texto[i + 1] + _ACENTOS[ch]))
            i += 2
            continue
        out.append(ch)
        i += 1
    return "".join(out)


def ocr_pagina(pagina: pymupdf.Page, idioma: str = "por") -> list[Palavra]:
    """Palavras da página em coordenadas PDF. Usa a camada de texto quando existe."""
    palavras = pagina.get_text("words")
    if sum(len(w[4]) for w in palavras) > 200:  # PDF com texto de verdade
        res = []
        for w in palavras:
            t = normalizar(w[4])
            # acento que ficou como palavra separada ("Acelerac¸ ˜ao"): cola na palavra anterior
            if res and w[4][:1] in "˜´ˆ`" and res[-1].linha == (w[5], 0, w[6]):
                ant = res[-1]
                res[-1] = Palavra(ant.texto + t, ant.x0, min(ant.y0, w[1]), w[2], max(ant.y1, w[3]), 100.0, ant.linha)
                continue
            res.append(Palavra(t, w[0], w[1], w[2], w[3], 100.0, (w[5], 0, w[6])))
        return res
    pix = pagina.get_pixmap(dpi=DPI_OCR, colorspace=pymupdf.csGRAY)
    escala = 72.0 / DPI_OCR
    with tempfile.NamedTemporaryFile(suffix=".png") as img:
        pix.save(img.name)
        saida = subprocess.run(
            ["tesseract", img.name, "-", "-l", idioma, "--psm", "4", "tsv"],
            check=True, capture_output=True, text=True,
        ).stdout
    res: list[Palavra] = []
    for row in csv.DictReader(io.StringIO(saida), delimiter="\t", quoting=csv.QUOTE_NONE):
        if row.get("level") != "5" or not (row.get("text") or "").strip():
            continue
        x, y, w, h = (int(row[k]) * escala for k in ("left", "top", "width", "height"))
        res.append(Palavra(row["text"].strip(), x, y, x + w, y + h, float(row["conf"]),
                           (int(row["block_num"]), int(row["par_num"]), int(row["line_num"]))))
    return res


def linhas(palavras: list[Palavra]) -> list[list[Palavra]]:
    """Agrupa palavras por linha, em ordem de leitura."""
    grupos: dict[tuple[int, int, int], list[Palavra]] = {}
    for p in palavras:
        grupos.setdefault(p.linha, []).append(p)
    ordenadas = [sorted(g, key=lambda p: p.x0) for g in grupos.values()]
    return sorted(ordenadas, key=lambda g: (round(min(p.y0 for p in g) / 4), min(p.x0 for p in g)))
