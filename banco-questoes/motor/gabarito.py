"""Leitura do gabarito oficial (PDF com texto ou escaneado)."""
from __future__ import annotations

import re

import pymupdf

from .ocr import ocr_pagina

RE_PAR = re.compile(r"(?<![\d,.])(\d{1,3})\s*[.\-–:)]?\s*(\(\s*\*\s*\)|\*|[A-E]|ANULADA|X)(?![A-Za-z])")


def ler_gabarito(pdf: pymupdf.Document, total: int | None = None) -> tuple[dict[int, str | None], list[str]]:
    """{número: letra ou None (anulada)}, avisos."""
    texto = "\n".join(" ".join(p.texto for p in ocr_pagina(pg)) for pg in pdf)
    gab: dict[int, str | None] = {}
    for num, resp in RE_PAR.findall(texto):
        n = int(num)
        if total and not 1 <= n <= total:
            continue
        if n in gab:
            continue
        gab[n] = None if ("*" in resp or resp in ("ANULADA", "X")) else resp
    avisos = []
    if total:
        faltam = [n for n in range(1, total + 1) if n not in gab]
        if faltam:
            avisos.append(f"gabarito sem resposta para: {faltam}")
    return gab, avisos
