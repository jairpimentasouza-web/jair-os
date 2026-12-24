"""Planta erros no roteiro-modelo e exige que o validador reprove cada um. Uso: python testar_validador.py"""
import copy, json, os, subprocess, sys
from validar import validar
A = os.path.dirname(os.path.abspath(__file__))
R = json.loads(subprocess.run([sys.executable, os.path.join(A, 'roteiro_modelo_v1.py')], capture_output=True, encoding='utf-8', env={**os.environ, 'PYTHONIOENCODING': 'utf-8'}).stdout)
casos = [('sem tarja', 'faltam símbolo', lambda r: r['cenas'][1]['h'][0].__delitem__(slice(6, 9))), ('símbolo errado', 'não existe', lambda r: r['cenas'][1]['h'][0].__setitem__(6, 'xyz')),
 ('nome longo', 'nome com até', lambda r: r['cenas'][1]['h'][0].__setitem__(7, 'um dois três quatro cinco')), ('função longa', 'função com até', lambda r: r['cenas'][1]['h'][0].__setitem__(8, 'a ' * 9)),
 ('palavra fora da fala', 'não está na fala', lambda r: r['cenas'][1]['h'][0].__setitem__(1, 'banana')), ('frase longa', 'máximo 22', lambda r: r['cenas'][0]['f'].__setitem__(1, 'a ' * 23)),
 ('piada ofensiva', 'diminui', lambda r: r['cenas'][0]['f'].__setitem__(0, 'Até um burro entende.')), ('sem humor', 'nenhuma fala leve', lambda r: [c.update(l=[]) for c in r['cenas']]),
 ('humor demais', 'tomando o lugar', lambda r: [c.update(l=list(range(len(c['f'])))) for c in r['cenas']]), ('poucos destaques', 'mínimo 6', lambda r: [c.update(h=[]) for c in r['cenas']])]
ok = not validar(R); print('ok   ' if ok else 'FALHA', 'roteiro correto passa')
for nome, trecho, f in casos:
    r = copy.deepcopy(R); f(r); x = any(trecho in e for e in validar(r)); ok &= x; print('ok   ' if x else 'FALHA', nome)
sys.exit(not ok)
