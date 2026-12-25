"""Testa a calculadora no LibreOffice contra um cálculo feito à parte. Uso: python testar.py"""
import os, random, subprocess, sys, tempfile
from openpyxl import load_workbook
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__))); import gerar
T = tempfile.mkdtemp(); random.seed(13); N = None

def esperado(L, sem, preco, vezes, perd):
    S = []
    for nome, c, d, e in L:
        x = (c, d, e)
        if nome is None: S.append((N, N, N))
        elif any(isinstance(k, str) or (k is not None and not 0 <= k <= 600) for k in x): S.append(('Conferir', N, 'Conferir'))
        elif None in x: S.append(('Falta tempo', N, 'Falta tempo'))
        else: g = c - d - e; S.append((d + e, g, 'Ganhou' if g > 0 else 'Perdeu' if g < 0 else 'Empatou'))
    G = [(s[1], L[i][0]) for i, s in enumerate(S) if s[1] is not None]; sem_t = sum(g for g, _ in G)
    if any(not isinstance(k, (int, float)) or k < 0 for k in (sem, preco, vezes, perd)): mes = extra = hora = 'Conferir'
    else: mes = sem_t * sem / 60; extra = vezes * perd * sem / 60; hora = preco / extra if extra else 'Nenhuma hora a mais'
    msg = 'Preencha o teste' if not G else 'Confira os números' if mes == 'Conferir' else 'Melhore os pedidos antes de pagar' if sem_t <= 0 else 'O gratuito está dando conta' if not extra else 'Você decide se a hora vale esse preço'
    mx, mn = (max(g for g, _ in G), min(g for g, _ in G)) if G else (0, 0); acha = lambda v: next(n for g, n in G if g == v)
    return S, [sem_t, mes, extra, hora, msg, N if not G else acha(mx) if mx > 0 else 'Em nenhuma tarefa', N if not G else acha(mn) if mn < 0 else 'Em nenhuma tarefa']

ex = [(e[1], *e[2:]) for e in gerar.EX]
casos = [(ex, 4, 24.99, 1, 15), (ex, 4, 24.99, 0, 0), ([], 4, 24.99, 0, 0), ([('a', 10, 5, 5)], 4, 24.99, 1, 10), ([('a', 10, 20, 5)], 4, 24.99, 1, 10), ([('a', 30, 5, N), ('b', 30, 'x', 5), ('c', -1, 2, 3), ('d', 700, 1, 1), ('e', 40, 5, 5)], 4, 96.99, 2, 30), (ex, N, 24.99, 1, 15), (ex, 4, 'grátis', 1, 15), (ex, 4, 24.99, -1, 15), (ex, 0, 24.99, 1, 15), ([('a', 0, 0, 0)], 5, 0, 3, 20), ([(N, 10, 5, 5), ('b', 25.5, 5, 10)], 4, 24.99, 1, 7.5)]
for _ in range(48):
    q = lambda: random.choice([N, 'dez', -5, 601] if random.random() < .08 else [random.randint(0, 120)])
    casos.append(([(f't{i}' if random.random() > .1 else N, q(), q(), q()) for i in range(random.randint(1, 21))], random.choice([3, 4, 4.3, 5]), random.choice([24.99, 39.9, 96.99]), random.randint(0, 6), random.choice([0, 5, 15, 45])))
A = []
for i, (L, *c) in enumerate(casos):
    p = f'{T}/c{i}.xlsx'; gerar.gerar(p, False); wb = load_workbook(p); t, v = wb['Teste'], wb['Vale pagar']
    for r, l in enumerate(L, 2):
        for col, x in zip('BCDE', l): t[f'{col}{r}'] = x
    for r, x in zip((4, 5, 6, 7), c): v[f'B{r}'] = x
    wb.save(p); A.append(p)
subprocess.run(['soffice', '--headless', '--convert-to', 'xlsx:Calc MS Excel 2007 XML', '--outdir', T + '/out', *A], check=True, capture_output=True)
ig = lambda x, y: (x in ('', N) and y is N) or (isinstance(x, (int, float)) and isinstance(y, (int, float)) and abs(x - y) < 1e-6) or x == y
erros = lin = 0
for i, (L, *c) in enumerate(casos):
    wb = load_workbook(f'{T}/out/c{i}.xlsx', data_only=True); t, v = wb['Teste'], wb['Vale pagar']; S, R = esperado(L, *c)
    for r, s in enumerate(S, 2):
        lin += 1; o = [t[f'{k}{r}'].value for k in 'FGH']
        if not all(map(ig, o, s)): erros += 1; print('ERRO', i, L[r - 2], o, s)
    o = [v[f'B{r}'].value for r in (10, 11, 12, 13, 14, 17, 18)]
    if not all(map(ig, o, R)): erros += 1; print('ERRO conta', i, c, o, R)
    for ws in wb:
        for l in ws.iter_rows():
            for x in l:
                if isinstance(x.value, str) and x.value.startswith('#'): erros += 1; print('ERRO', x.coordinate, x.value)
    if i < 2: print(o)
print(f'{lin} tarefas em {len(casos)} planilhas, {erros} erro(s)'); sys.exit(bool(erros))
