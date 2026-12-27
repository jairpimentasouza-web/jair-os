"""Confere o guia e as fichas: links, fichas limpas, dados pessoais, acentos do texto. Uso: python testar.py"""
import re, sys, subprocess
from concurrent.futures import ThreadPoolExecutor
from docx import Document
import gerar
E = []
def tudo(d): return [p.text for p in d.paragraphs] + [c.text for t in d.tables for r in t.rows for c in r.cells]
g, l = Document('guia-seguranca-exemplo.docx'), Document('fichas-seguranca-limpo.docx')
tg, tl = '\n'.join(tudo(g)), '\n'.join(tudo(l))
for n, t in (('guia', tg), ('fichas', tl)):
    if '**' in t: E.append(f'{n}: marca de negrito sobrando')
    if re.search(r'[\w.]+@[\w.]+|\d{4,5}-\d{4}', t): E.append(f'{n}: parece ter contato pessoal')
    if '—' in t: E.append(f'{n}: travessão')
for q in gerar.PERGUNTAS + gerar.COMBINADO + gerar.REGISTRO:
    if q not in tg: E.append('falta no exemplo: ' + q)
    if q not in tl: E.append('falta na limpa: ' + q)
am = [c for t in l.tables for r in t.rows for c in r.cells if gerar.AM in c._tc.xml]
if any(c.text.strip() for c in am): E.append('ficha limpa tem espaço preenchido')
if len(am) != 1 + 5 + 1 + 5 + 3 + 5: E.append(f'espaços para preencher: {len(am)}')
def abre(f):
    r = subprocess.run(['curl', '-sSL', '-m', '40', '-A', 'Mozilla/5.0', '-o', '/dev/null', '-w', '%{http_code}', f[1]], capture_output=True, text=True); return f[0], r.stdout
with ThreadPoolExecutor(8) as x:
    for n, c in x.map(abre, gerar.FONTES): print(c, n)
print(len(am), 'espaços em branco;', len(E), 'falhas', E); sys.exit(bool(E))
