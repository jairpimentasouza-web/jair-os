#!/usr/bin/env python3
"""Banco de questões — linha de comando.

  python3 bq.py provas                         lista o catálogo
  python3 bq.py ingerir ita-2026-f1 [...]      baixa, recorta e grava o manifesto
  python3 bq.py ingerir --todas                ingere tudo que ainda não foi ingerido
  python3 bq.py caderno --disciplina Física --banca ITA --titulo "..." --saida saida/fisica
  python3 bq.py resumo                         contagem por banca, disciplina e assunto
  python3 bq.py sql [ids]                      SQL de carga (upsert) para o schema banco do Supabase
  python3 bq.py sincronizar [ids]              envia os manifestos à função banco-questoes-carga
"""
from __future__ import annotations

import argparse
import collections
import pathlib
import random
import sys

from motor.fontes import RAIZ, carregar_catalogo
from motor.ingerir import DADOS, carregar_questoes, ingerir
from motor.render import Caderno, caderno_docx, caderno_pdf


def cmd_provas(_):
    for pid, p in carregar_catalogo().items():
        feito = "✔" if (DADOS / f"{pid}.json").exists() else " "
        print(f"{feito} {pid:22} {p['banca']:10} {p['ano']}  {p.get('fase') or ''} {p.get('cargo') or ''}")


def cmd_ingerir(a):
    ids = [pid for pid in carregar_catalogo() if not (DADOS / f"{pid}.json").exists()] if a.todas else a.ids
    falhas = 0
    for pid in ids:
        try:
            m = ingerir(pid)
            q = m["questoes"]
            print(f"{pid}: {len(q)} questões, {sum(1 for x in q if x['gabarito'])} com gabarito, "
                  f"{sum(1 for x in q if x['anulada'])} anuladas, {len(m['estimulos'])} textos/dados")
            for av in m["avisos"]:
                print(f"   ⚠ {av}")
        except Exception as e:  # segue para a próxima prova
            falhas += 1
            print(f"{pid}: ERRO {e}", file=sys.stderr)
    return 1 if falhas else 0


def _filtro(a):
    def ok(q):
        if not a.incluir_anuladas and q.get("anulada"):
            return False
        for campo, valor in (("disciplina", a.disciplina), ("banca", a.banca), ("assunto", a.assunto), ("segmento", a.segmento)):
            if valor and (q.get(campo) or "").lower() not in [v.lower() for v in valor]:
                return False
        if a.anos and q["ano"] not in a.anos:
            return False
        return True
    return ok


def cmd_caderno(a):
    qs, est, provas = carregar_questoes(_filtro(a))
    if not qs:
        print("nenhuma questão com esse filtro"); return 1
    if a.embaralhar:
        random.Random(a.semente).shuffle(qs)
    else:
        qs.sort(key=lambda q: (q["disciplina"] or "", q["assunto"] or "", -q["ano"], q["numero"]))
    if a.limite:
        qs = qs[: a.limite]
    saida = pathlib.Path(a.saida); saida.parent.mkdir(parents=True, exist_ok=True)
    cad = Caderno(a.titulo, a.subtitulo or f"{len(qs)} questões oficiais", incluir_dados=not a.sem_dados)
    pdf = caderno_pdf(qs, est, provas, cad, saida.with_suffix(".pdf"))
    print(f"PDF: {pdf}")
    if a.docx:
        print(f"DOCX: {caderno_docx(qs, est, provas, cad, saida.with_suffix('.docx'))}")


def cmd_comentado(a):
    """Caderno comentado: questão oficial + resolução passo a passo (só questões já resolvidas)."""
    from motor.comentado import caderno_comentado
    qs, est, provas = carregar_questoes(_filtro(a))
    qs.sort(key=lambda q: (q["disciplina"] or "", q["assunto"] or "", -q["ano"], q["numero"]))
    if a.ordem_prova:
        qs.sort(key=lambda q: (-q["ano"], q["prova_id"], q["numero"]))
    saida = pathlib.Path(a.saida).with_suffix(".pdf")
    pdf, faltam = caderno_comentado(qs, est, provas, a.titulo, a.subtitulo or "Questões oficiais resolvidas passo a passo",
                                    saida, so_com_resolucao=not a.incluir_sem_resolucao)
    print(f"PDF: {pdf}")
    if faltam:
        print(f"sem resolução ainda: {len(faltam)}")
    if a.docx:
        from motor.render import pdf_para_docx
        print(f"DOCX: {pdf_para_docx(pdf, saida.with_suffix('.docx'))}")


def cmd_resumo(_):
    qs, _, _ = carregar_questoes()
    print(f"{len(qs)} questões")
    for chave in ("banca", "disciplina"):
        print(f"\npor {chave}:")
        for k, n in collections.Counter(q.get(chave) for q in qs).most_common():
            print(f"  {n:5}  {k}")
    print("\npor assunto:")
    for (d, s), n in sorted(collections.Counter((q["disciplina"], q["assunto"]) for q in qs).items(), key=lambda x: (x[0][0] or "", -x[1])):
        print(f"  {n:5}  {d} › {s}")


def linhas_carga(limite_texto: int = 4000, so: list[str] | None = None):
    """Linhas (provas, estimulos, questoes) no formato das tabelas do schema banco."""
    import json as _json
    provas, est, qs = [], [], []
    for arq in sorted(DADOS.glob("*.json")):
        if so and arq.stem not in so:
            continue
        m = _json.loads(arq.read_text(encoding="utf-8"))
        p = m["prova"]
        provas.append({**{k: p.get(k) for k in ("id", "banca", "instituicao", "segmento", "cargo", "ano", "fase", "url_prova", "url_gabarito")},
                       "orgao": p.get("orgao"), "nivel": p.get("nivel"), "fonte_sha256": m["fonte_sha256"],
                       "paginas": m["paginas"], "processado_em": m["processado_em"], "avisos": m["avisos"]})
        for e in m["estimulos"]:
            est.append({"id": e["id"], "prova_id": p["id"], "tipo": e["tipo"], "titulo": e["titulo"], "disciplina": e["disciplina"],
                        "alcance": e["alcance"], "segmentos": e["segmentos"], "rotulo": e.get("rotulo"),
                        "texto_ocr": (e["texto_ocr"] or "")[:limite_texto]})
        for q in m["questoes"]:
            qs.append({k: q.get(k) for k in ("id", "prova_id", "numero", "disciplina", "assunto", "topicos", "tipo", "gabarito",
                                             "anulada", "estimulos", "dados", "segmentos", "rotulo")} | {"texto_ocr": (q["texto_ocr"] or "")[:limite_texto]})
    return provas, est, qs


def linhas_resolucoes(so: list[str] | None = None, com_texto: bool = True) -> list[dict]:
    """Resoluções comentadas (resolucoes/<prova>/<qNNN>.md) no formato de banco.resolucoes."""
    from motor.comentado import carregar_resolucoes
    out = []
    for qid, r in carregar_resolucoes().items():
        if so and not any(qid.startswith(pid + "-") for pid in so):
            continue
        out.append({"questao_id": qid, "resposta": str(r.get("resposta", "")).upper(), "assunto": r.get("assunto"),
                    "nivel": r.get("nivel"), "conceitos": r.get("conceitos") or [], "autor": r.get("autor"),
                    "revisao": r.get("revisao", "pendente"), "arquivo": r["arquivo"],
                    "conteudo_md": r["md"] if com_texto else None})
    return out


def sql_carga(limite_texto: int = 4000, so: list[str] | None = None) -> str:
    """SQL idempotente (upsert) com provas, textos/dados e questões dos manifestos."""
    import json as _json
    provas, est, qs = linhas_carga(limite_texto, so)
    def lit(x):
        return "'" + _json.dumps(x, ensure_ascii=False, separators=(",", ":")).replace("'", "''") + "'::jsonb"
    cols_p = "id,banca,instituicao,segmento,orgao,cargo,nivel,ano,fase,url_prova,url_gabarito,fonte_sha256,paginas,processado_em,avisos"
    cols_e = "id,prova_id,tipo,titulo,disciplina,alcance,segmentos,rotulo,texto_ocr"
    cols_q = "id,prova_id,numero,disciplina,assunto,topicos,tipo,gabarito,anulada,estimulos,dados,segmentos,rotulo,texto_ocr"
    def upsert(tab, cols, linhas):
        sets = ",".join(f"{c}=excluded.{c}" for c in cols.split(",") if c != "id")
        return (f"insert into banco.{tab}({cols}) select {cols} from jsonb_populate_recordset(null::banco.{tab}, {lit(linhas)}) "
                f"on conflict (id) do update set {sets};")
    res = linhas_resolucoes(so, com_texto=limite_texto > 0)
    cols_r = "questao_id,resposta,assunto,nivel,conceitos,autor,revisao,arquivo,conteudo_md"
    sets_r = ",".join(f"{c}=excluded.{c}" for c in cols_r.split(",") if c != "questao_id" and (c != "conteudo_md" or limite_texto > 0))
    sql_res = (f"insert into banco.resolucoes({cols_r}) select {cols_r} from jsonb_populate_recordset(null::banco.resolucoes, {lit(res)}) "
               f"on conflict (questao_id) do update set atualizado_em=now(),{sets_r};") if res else ""
    return "\n".join([upsert("provas", cols_p, provas), upsert("estimulos", cols_e, est),
                      upsert("questoes", cols_q, qs) .replace("do update set", "do update set atualizado_em=now(),"), sql_res,
                      "select (select count(*) from banco.provas) provas, (select count(*) from banco.estimulos) estimulos, (select count(*) from banco.questoes) questoes, (select count(*) from banco.resolucoes) resolucoes;"])


def cmd_sql(a):
    pathlib.Path(a.saida).write_text(sql_carga(a.limite_texto, a.provas or None), encoding="utf-8")
    print(a.saida)


def cmd_sincronizar(a):
    """Envia os manifestos para a função banco-questoes-carga (token em ~/.config/banco-questoes/token)."""
    import json as _json, os, urllib.request
    url = os.environ.get("BANCO_CARGA_URL", "https://zfbcvoaxgswjsgbavobp.supabase.co/functions/v1/banco-questoes-carga")
    token = (pathlib.Path.home() / ".config" / "banco-questoes" / "token").read_text().strip()
    ids = a.provas or sorted(x.stem for x in DADOS.glob("*.json"))
    for pid in ids:  # uma prova por requisição, para o corpo ficar pequeno
        provas, est, qs = linhas_carga(a.limite_texto, [pid])
        corpo = _json.dumps({"provas": provas, "estimulos": est, "questoes": qs,
                             "resolucoes": linhas_resolucoes([pid])}, ensure_ascii=False).encode()
        req = urllib.request.Request(url, data=corpo, method="POST",
                                     headers={"content-type": "application/json", "x-banco-token": token})
        with urllib.request.urlopen(req, timeout=120) as r:
            print(pid, r.read().decode())


def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    sub = ap.add_subparsers(dest="cmd", required=True)
    sub.add_parser("provas").set_defaults(f=cmd_provas)
    p = sub.add_parser("ingerir"); p.add_argument("ids", nargs="*"); p.add_argument("--todas", action="store_true"); p.set_defaults(f=cmd_ingerir)
    p = sub.add_parser("caderno")
    for campo in ("disciplina", "banca", "assunto", "segmento"):
        p.add_argument(f"--{campo}", action="append")
    p.add_argument("--anos", type=int, nargs="*")
    p.add_argument("--titulo", default="Banco de Questões")
    p.add_argument("--subtitulo")
    p.add_argument("--saida", default=str(RAIZ / "saida" / "caderno"))
    p.add_argument("--limite", type=int)
    p.add_argument("--embaralhar", action="store_true"); p.add_argument("--semente", type=int, default=7)
    p.add_argument("--docx", action="store_true")
    p.add_argument("--sem-dados", action="store_true", help="não incluir constantes/convenções das provas")
    p.add_argument("--incluir-anuladas", action="store_true")
    p.set_defaults(f=cmd_caderno)
    p = sub.add_parser("comentado", help="caderno com resolução comentada passo a passo")
    for campo in ("disciplina", "banca", "assunto", "segmento"):
        p.add_argument(f"--{campo}", action="append")
    p.add_argument("--anos", type=int, nargs="*")
    p.add_argument("--titulo", default="Caderno comentado")
    p.add_argument("--subtitulo")
    p.add_argument("--saida", default=str(RAIZ / "saida" / "comentado"))
    p.add_argument("--ordem-prova", action="store_true", help="na ordem da prova, em vez de por assunto")
    p.add_argument("--incluir-sem-resolucao", action="store_true")
    p.add_argument("--incluir-anuladas", action="store_true")
    p.add_argument("--docx", action="store_true")
    p.set_defaults(f=cmd_comentado)
    sub.add_parser("resumo").set_defaults(f=cmd_resumo)
    p = sub.add_parser("sql", help="gera o SQL de carga (upsert) para o schema banco do Supabase")
    p.add_argument("--saida", default=str(RAIZ / "saida" / "carga.sql")); p.add_argument("--limite-texto", type=int, default=4000)
    p.add_argument("provas", nargs="*", help="ids das provas (padrão: todas)")
    p.set_defaults(f=cmd_sql)
    p = sub.add_parser("sincronizar", help="envia os manifestos à função banco-questoes-carga do Supabase")
    p.add_argument("--limite-texto", type=int, default=4000)
    p.add_argument("provas", nargs="*", help="ids das provas (padrão: todas)")
    p.set_defaults(f=cmd_sincronizar)
    a = ap.parse_args()
    sys.exit(a.f(a) or 0)


if __name__ == "__main__":
    main()
