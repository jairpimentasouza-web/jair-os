import re, glob, os, html, markdown, subprocess, sys
D = os.path.dirname(os.path.abspath(__file__))
EXT = ["tables", "sane_lists", "attr_list", "md_in_html", "fenced_code"]
ICON = {"objetivos": ("🎯", "Objetivos da aula"), "pratica": ("🛠️", "Passo a passo"), "prompt": ("💬", "Prompt pronto"),
        "exemplo": ("✅", "Exemplo resolvido"), "atencao": ("⚠️", "Atenção"), "dica": ("💡", "Dica do professor"),
        "pratique": ("🧠", "Pratique"), "desafio": ("🚀", "Desafio aplicado"), "resumo": ("📌", "Resumo"),
        "conceito": ("📘", "Conceito-chave"), "entrega": ("📦", "Entrega do componente")}
TOC = []

def md(t): return markdown.markdown(t, extensions=EXT)
def slug(t): return re.sub(r"[^a-z0-9]+", "-", t.lower()).strip("-")

def boxes(text):
    out, i, lines = [], 0, text.split("\n")
    while i < len(lines):
        m = re.match(r"^:::(\w+)\s*(.*)$", lines[i])
        if m and m.group(1) in ICON:
            kind, title = m.group(1), m.group(2).strip(); buf = []; i += 1
            while i < len(lines) and lines[i].strip() != ":::": buf.append(lines[i]); i += 1
            ic, deft = ICON[kind]; title = title or deft
            inner = "<pre>" + html.escape("\n".join(buf).strip()) + "</pre>" if kind == "prompt" else md("\n".join(buf))
            out.append(f'\n<div class="box {kind}"><div class="bt"><span class="ic">{ic}</span>{html.escape(title)}</div><div class="bb">{inner}</div></div>\n')
        else: out.append(lines[i])
        i += 1
    return "\n".join(out)

def capitulo(src):
    head, body = src.split("\n", 1)
    n, titulo, sub, meta = [x.strip() for x in head.lstrip("@").split("|")]
    cid = f"cap{n}"; TOC.append(("cap", cid, f"Capítulo {n}", titulo))
    def aula(m):
        t = m.group(1).strip(); aid = slug(t); TOC.append(("aula", aid, "", t))
        num, nome = (t.split("·", 1) + [""])[:2]
        return f'\n<h2 class="aula" id="{aid}"><span class="an">{html.escape(num.strip())}</span>{html.escape(nome.strip())}</h2>\n'
    body = re.sub(r"^## (.+)$", aula, body, flags=re.M)
    body = boxes(body)
    abertura = (f'<section class="abertura" id="{cid}"><div class="cn">CAPÍTULO</div><div class="cnum">{n}</div>'
                f'<h1 class="ct">{html.escape(titulo)}</h1><div class="cs">{html.escape(sub)}</div><div class="cm">{html.escape(meta)}</div></section>')
    return abertura + f'<section class="cap"><span class="runcap">Capítulo {n} · {html.escape(titulo)}</span>' + md(body) + "</section>"

def anexo(src):
    head, body = src.split("\n", 1)
    titulo = head.lstrip("@").strip(); aid = slug(titulo); TOC.append(("cap", aid, "", titulo))
    return f'<section class="anexo" id="{aid}" data-cap="{html.escape(titulo)}"><span class="runcap">{html.escape(titulo)}</span><h1 class="at">{html.escape(titulo)}</h1>' + md(boxes(body)) + "</section>"

parts = []
for f in sorted(glob.glob(f"{D}/conteudo/*.md")):
    src = open(f, encoding="utf-8").read()
    if src.startswith("@!"): parts.append(md(boxes(src[2:].split("\n", 1)[1])))
    elif src.startswith("@anexo"): parts.append(anexo(src[6:].lstrip()))
    else: parts.append(capitulo(src))

toc = '<section class="sumario"><h1 class="at">Sumário</h1><ul class="toc">'
for k, i, a, t in TOC:
    if k == "cap": toc += f'<li class="tc"><a href="#{i}"><span>{html.escape((a + " — ") if a else "")}{html.escape(t)}</span></a></li>'
    else: toc += f'<li class="ta"><a href="#{i}"><span>{html.escape(t)}</span></a></li>'
toc += "</ul></section>"

capa = open(f"{D}/capa.html", encoding="utf-8").read()
intro = parts.pop(0)
doc = f"""<!doctype html><html lang="pt-BR"><head><meta charset="utf-8"><title>Apostila Módulo 4</title>
<style>{open(D+"/estilo.css",encoding="utf-8").read()}</style><script>window.PagedConfig={{auto:true,after:()=>{{window.__done=true}}}};</script>
<script src="paged.polyfill.js"></script></head><body>{capa}{intro}{toc}{''.join(parts)}</body></html>"""
open(f"{D}/apostila.html", "w", encoding="utf-8").write(doc)
print("html ok,", len(TOC), "entradas no sumário")
