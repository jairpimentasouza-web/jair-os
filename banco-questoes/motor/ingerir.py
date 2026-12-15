"""Ingestão de uma prova: baixa as fontes oficiais, segmenta, casa com o gabarito e grava o manifesto."""
from __future__ import annotations

import datetime as dt
import json
import pathlib

import pymupdf

from .fontes import RAIZ, baixar, carregar_catalogo, sha256
from .gabarito import ler_gabarito
from .segmentar import segmentar
from .taxonomia import classificar

DADOS = RAIZ / "dados" / "provas"


def _disciplina(prova: dict, numero: int, padrao: str | None) -> str | None:
    for a in prova.get("areas", []):
        if a["de"] <= numero <= a["ate"]:
            return a["disciplina"]
    return padrao


def ingerir(prova_id: str) -> dict:
    prova = carregar_catalogo()[prova_id]
    arq_prova = baixar(prova["url_prova"])
    pdf = pymupdf.open(arq_prova)
    blocos, avisos = segmentar(pdf, prova.get("perfil_layout", {}), prova.get("idioma_ocr", "por"))

    gab: dict[int, str | None] = {}
    if prova.get("url_gabarito"):
        total = max((b.numero for b in blocos if b.tipo == "questao"), default=None)
        gab, av = ler_gabarito(pymupdf.open(baixar(prova["url_gabarito"])), total)
        avisos += av

    rotulo_fonte = prova.get("rotulo") or f"{prova['banca']} {prova['ano']}"
    estimulos, questoes = [], []
    n_est = 0
    for b in blocos:
        if b.tipo != "questao":
            n_est += 1
            estimulos.append({
                "id": f"{prova_id}-e{n_est:02d}", "tipo": b.tipo, "titulo": b.titulo,
                "disciplina": b.disciplina, "alcance": list(b.alcance) if b.alcance else None,
                "segmentos": b.segmentos, "rotulo": b.rotulo, "texto_ocr": b.texto.strip(),
            })
    for b in blocos:
        if b.tipo != "questao":
            continue
        disc = _disciplina(prova, b.numero, b.disciplina)
        # textos-base que citam a questão + dados da seção (constantes, convenções)
        ligados = [e["id"] for e in estimulos if e["alcance"] and e["alcance"][0] <= b.numero <= e["alcance"][1]]
        dados = [e["id"] for e in estimulos if e["tipo"] == "dados" and e["disciplina"] == disc]
        tax = classificar(disc, b.texto)
        questoes.append({
            "id": f"{prova_id}-q{b.numero:03d}", "prova_id": prova_id, "numero": b.numero,
            "banca": prova["banca"], "instituicao": prova.get("instituicao"), "segmento": prova.get("segmento"),
            "ano": prova["ano"], "fase": prova.get("fase"), "cargo": prova.get("cargo"), "rotulo_fonte": rotulo_fonte,
            "disciplina": disc, "assunto": tax["assunto"], "topicos": tax["topicos"],
            "tipo": prova.get("tipo_questao", "multipla_escolha"),
            "gabarito": gab.get(b.numero), "anulada": b.numero in gab and gab[b.numero] is None,
            "estimulos": ligados, "dados": dados,
            "segmentos": b.segmentos, "rotulo": b.rotulo, "texto_ocr": b.texto.strip(),
        })
    manifesto = {
        "prova": {k: prova.get(k) for k in ("id", "banca", "instituicao", "segmento", "ano", "fase", "cargo",
                                            "url_prova", "url_gabarito", "catalogo")},
        "fonte_sha256": sha256(arq_prova), "paginas": pdf.page_count,
        "processado_em": dt.datetime.now(dt.timezone.utc).isoformat(timespec="seconds"),
        "avisos": avisos, "estimulos": estimulos, "questoes": questoes,
    }
    DADOS.mkdir(parents=True, exist_ok=True)
    (DADOS / f"{prova_id}.json").write_text(json.dumps(manifesto, ensure_ascii=False, indent=1), encoding="utf-8")
    return manifesto


def carregar_questoes(filtro=None) -> tuple[list[dict], dict[str, dict], dict[str, dict]]:
    """(questões, estímulos por id, prova por id) de todos os manifestos gravados."""
    qs, est, provas = [], {}, {}
    for arq in sorted(DADOS.glob("*.json")):
        m = json.loads(arq.read_text(encoding="utf-8"))
        provas[m["prova"]["id"]] = m["prova"]
        est.update({e["id"]: e for e in m["estimulos"]})
        qs += [q for q in m["questoes"] if filtro is None or filtro(q)]
    return qs, est, provas
