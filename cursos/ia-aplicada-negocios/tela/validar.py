"""Confere o roteiro antes de montar (padrão Tutor de Tela v1.0). Uso: python validar.py roteiro.json   -> sai com 1 se reprovar"""
import json, re, sys
from tarja import simbolos
PROIBIDO = ['burro', 'idiota', 'imbecil', 'retardado', 'ridículo', 'até sua avó', 'coisa de mulher', 'até um cego']
def validar(R):
    n = lambda w: re.sub(r'\W', '', w.lower()); e = []; S = simbolos(); falas = []; por_bloco = {}; nh = 0
    for i, c in enumerate(R['cenas']):
        for k in c.get('l', []):
            if not 0 <= k < len(c['f']): e.append(f'cena {i}: leve {k} não existe')
        for k, f in enumerate(c['f']):
            leve = k in c.get('l', []); falas.append(leve); por_bloco.setdefault(c['t'], []).append(leve)
            if len(f.split()) > 22: e.append(f'cena {i}, fala {k}: {len(f.split())} palavras (máximo 22)')
            for p in PROIBIDO:
                if re.search(r'\b' + p + r'\b', f.lower()): e.append(f'cena {i}, fala {k}: "{p}" diminui alguém')
        for h in c['h']:
            nh += 1
            if len(h) != 9: e.append(f'cena {i}, "{h[1]}": faltam símbolo, nome e função'); continue
            if h[6] not in S: e.append(f'cena {i}, "{h[1]}": símbolo "{h[6]}" não existe')
            if not 1 <= len(h[7].split()) <= 4: e.append(f'cena {i}, "{h[1]}": nome com até 4 palavras')
            if not 1 <= len(h[8].split()) <= 8: e.append(f'cena {i}, "{h[1]}": função com até 8 palavras')
            if not any(n(h[1]) in n(p) for p in c['f'][h[0]].split()): e.append(f'cena {i}: "{h[1]}" não está na fala {h[0]}')
    if nh < 6: e.append(f'{nh} destaques (mínimo 6)')
    fr = sum(falas) / max(1, len(falas))
    if fr > 0.4: e.append(f'{fr:.0%} de falas leves: a piada está tomando o lugar da aula (máximo 40%)')
    for t, l in por_bloco.items():
        if not any(l): e.append(f'bloco {t}: nenhuma fala leve')
    seq = m = 0
    for l in falas: seq = 0 if l else seq + 1; m = max(m, seq)
    if m > 9: e.append(f'{m} falas seguidas sem leveza (máximo 9)')
    return e
if __name__ == '__main__':
    e = validar(json.load(open(sys.argv[1], encoding='utf-8'))); print('\n'.join('PADRAO: ' + x for x in e) or 'padrao 1.0 ok'); sys.exit(bool(e))
