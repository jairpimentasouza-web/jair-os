"""Testa a planilha no LibreOffice: muda regras e notas, recalcula e compara com um cálculo feito à parte. Uso: python testar.py"""
import itertools, os, subprocess, sys, tempfile
from decimal import Decimal as D, ROUND_HALF_UP, ROUND_CEILING
from openpyxl import load_workbook
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__))); import gerar
T = tempfile.mkdtemp(); d = lambda x: D(str(x))
R0 = dict(pesos=(1, 1, 1), minimo=6, passo=0.1, rec='Vale a maior', minrec=0, fim=6, faltas=5)

def esperado(R, a):  # segunda implementação, em decimal exato, sem olhar as fórmulas
    n, f, fal = a[:3], a[3], a[4]; P = [d(p) for p in R['pesos']]; mi, pa = d(R['minimo']), d(R['passo'])
    arr = lambda x: (x / pa).quantize(D(1), ROUND_HALF_UP) * pa if pa else x
    sf = '' if fal is None else 'Conferir faltas' if isinstance(fal, str) or fal < 0 else 'Ver faltas' if fal >= R['faltas'] else 'Em dia'
    if any(isinstance(x, str) or (x is not None and not 0 <= x <= 10) for x in n): return ['Conferir nota'] * 3 + ['', 'Conferir nota', sf]
    falta = [p for x, p in zip(n, P) if x is None and p]; soma = sum(d(x) * p for x, p in zip(n, P) if x is not None); dado = sum(p for x, p in zip(n, P) if x is not None)
    if falta:
        if not dado: return ['Falta nota'] * 3 + ['', 'Sem notas ainda', sf]
        basta = (mi / pa).quantize(D(1), ROUND_CEILING) * pa - pa / 2 if pa else mi
        x = (basta * sum(P) - soma) / sum(falta); q = max(D(0), x.quantize(D('0.1'), ROUND_CEILING))
        return ['Falta nota'] * 3 + [q, 'Só com recuperação' if q > 10 else 'Ajuda agora' if x > soma / dado else 'Em dia', sf]
    m = arr(soma / sum(P))
    if m >= mi: g, s = m, 'Aprovado'
    elif m < d(R['minrec']): g, s = m, 'Reprovado'
    elif f is None: g, s = 'Aguardando', 'Recuperação'
    elif f == 'F': g, s = m, 'Faltou à recuperação'
    elif isinstance(f, str) or not 0 <= f <= 10: g = s = 'Conferir nota'
    else:
        g = {'Vale a maior': max(m, d(f)), 'Média das duas': arr((m + d(f)) / 2), 'Recuperação substitui': d(f)}[R['rec']]; s = 'Aprovado' if g >= d(R['fim']) else 'Reprovado'
    return [m, g, s, '', 'Em dia' if s == 'Aprovado' else s, sf]

def rodar(casos):  # casos: [(nome, regras, alunos)]; no máximo 45 alunos por arquivo
    arqs = []
    for i, (nome, R, al) in enumerate(casos):
        p = os.path.join(T, f'c{i}.xlsx'); gerar.gerar(p, False); wb = load_workbook(p); rg, nt = wb['Regras'], wb['Notas']
        for c, v in zip('BCD', R['pesos']): rg[c + '5'] = v
        for c, k in (('B8', 'minimo'), ('B9', 'passo'), ('B12', 'rec'), ('B13', 'minrec'), ('B14', 'fim'), ('B17', 'faltas')): rg[c] = R[k]
        for r, a in enumerate(al, 2):
            nt[f'A{r}'] = f'A{r-1:02d}'
            for c, v in zip('BCDFI', a): nt[f'{c}{r}'] = v
        wb.save(p); arqs.append(p)
    subprocess.run(['soffice', '--headless', '--convert-to', 'xlsx:Calc MS Excel 2007 XML', '--outdir', T + '/out', *arqs], check=True, capture_output=True)
    erros = total = 0
    for i, (nome, R, al) in enumerate(casos):
        wb = load_workbook(f'{T}/out/c{i}.xlsx', data_only=True); nt, pn = wb['Notas'], wb['Painel']; sit = []
        for r, a in enumerate(al, 2):
            v = [nt[f'{c}{r}'].value for c in 'EGHJKL']; e = esperado(R, a); total += 1; sit.append(e)
            igual = all((x in ('', None) and y == '') or (isinstance(y, D) and isinstance(x, (int, float)) and abs(D(str(x)) - y) < D('0.0001')) or x == y for x, y in zip(v, e))
            if not igual: erros += 1; print('ERRO', nome, a, 'planilha', v, 'esperado', [str(y) for y in e])
        fila = [r for r, e in enumerate(sit, 1) if e[4] not in ('Em dia', 'Sem notas ainda') or e[5] in ('Ver faltas', 'Conferir faltas')]
        painel = [pn[f'D{5+k}'].value for k in range(45)]; painel = [x for x in painel if x]
        if painel != [f'A{r:02d}' for r in fila]: erros += 1; print('ERRO painel', nome, painel, fila)
        for r in range(5, 11):
            if pn[f'B{r}'].value != sum(e[2] == pn[f'A{r}'].value for e in sit): erros += 1; print('ERRO contagem', nome, pn[f'A{r}'].value)
        for ws in wb:
            for l in ws.iter_rows():
                for c in l:
                    if isinstance(c.value, str) and c.value.startswith('#'): erros += 1; print('ERRO', ws.title, c.coordinate, c.value)
    return total, erros

if __name__ == '__main__':
    N = None
    chave = [(8, 7, 9, N, 1), (5, 6, 4, 7, 2), (6, 6, 5.9, N, 0), (4, 5, 3, 5, 4), (8, N, 7, N, 3), (5, 4, 6, 'F', 6), (4, 3, N, N, 8), (2, 3, N, N, 1), (10, 1, N, N, 0), (6, 6, N, N, 7), (5.9, 5.9, N, N, 0), (75, 1, 3, N, 0), (11, 6, 6, N, 0), (-2, 9, 9, N, 0), (5, 5, 5, 11, 0),
             (5, 5, 5, 'x', 0), (0, 0, 0, 0, 0), (10, 10, 10, N, 0), (6, 6, 5.8, N, 0), (6, 6, 5.85, N, 0), (6, 6, 5.84, N, 0), (N, N, N, N, N), (7, N, N, N, 4), (1, N, N, N, 5), (46149, 4, 6, N, 0), ('sete', 7, 7, N, 0), (5, 5, 5, 6, -1), (5, 5, 5, 5.9, 'duas'), (10, 9, N, N, 0), (0, 0, N, N, 0), (3, 3, 3, 10, 0), (0, 10, 8, N, 5)]
    grade = list(itertools.product((0, 3.5, 5.9, 6, 7.5, 10), (N, 0, 4.8, 6.1, 10), (N, 2.2, 6, 9.9), (N, 'F', 5, 6.3), (4,)))
    regras = [('padrão', {}), ('ponderada 2-3-5', dict(pesos=(2, 3, 5))), ('duas notas', dict(pesos=(1, 1, 0))), ('média 7, passo 0,5', dict(minimo=7, passo=0.5, fim=7)), ('sem arredondar', dict(passo=0)), ('média das duas, final 5', dict(rec='Média das duas', fim=5)),
              ('substitui, direito a partir de 3', dict(rec='Recuperação substitui', minrec=3)), ('inteiro', dict(passo=1)), ('faltas 10', dict(faltas=10, minimo=5, fim=5))]
    casos = [(n, {**R0, **m}, chave) for n, m in regras]
    for i in range(0, len(grade), 45): n, m = regras[(i // 45) % len(regras)]; casos.append((f'grade {n}', {**R0, **m}, grade[i:i + 45]))
    t, e = rodar(casos); print(f'{t} alunos testados em {len(casos)} planilhas, {e} erro(s)'); sys.exit(bool(e))
