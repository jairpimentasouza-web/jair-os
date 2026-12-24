"""Junta gravações parciais (feitas com --cenas) numa só. Uso: python juntar.py roteiro.json pasta_saida 0-3=PASTA 4-8=PASTA ..."""
import json, os, subprocess, sys
rot, saida, *partes = sys.argv[1:]
n = len(json.load(open(rot, encoding='utf-8'))['cenas']); os.makedirs(saida, exist_ok=True)
FF = os.environ.get('FFMPEG', 'ffmpeg'); cenas, vids, txt, priv, quad, t0 = {}, [], [], [], 0, 0.0
for p in partes:
    faixa, pasta = p.split('=', 1); a, b = (map(int, faixa.split('-')) if '-' in faixa else (int(faixa),) * 2); ids = list(range(a, b + 1))
    g = json.load(open(os.path.join(pasta, 'gravacao.json'), encoding='utf-8'))
    if len(g['cenas']) != len(ids): sys.exit(f"{pasta}: {len(g['cenas'])} cenas, esperado {len(ids)}")
    v = os.path.join(pasta, 'sessao.mp4'); vids.append(v); s = lambda x: round(x + t0, 3)
    for i, c in zip(ids, g['cenas']):
        cortes = [x for x in c['cortes'] if not any(y is not x and y[0] <= x[0] and y[1] >= x[1] for y in c['cortes'])]  # corte dentro de corte
        cenas[i] = {**c, 'ini': s(c['ini']), 'fim': s(c['fim']), 'cortes': sorted([s(x), s(y)] for x, y in cortes)}
    priv += [{**x, 'cena': ids[ids.index(x['cena'])] if x['cena'] in ids else x['cena']} for x in g['privacidade']]; quad += g['quadros']
    t = os.path.join(pasta, 'textos.txt'); txt.append(open(t, encoding='utf-8').read() if os.path.exists(t) else '')
    nq = int(subprocess.run([FF.replace('ffmpeg', 'ffprobe'), '-v', 'error', '-count_packets', '-show_entries', 'stream=nb_read_packets', '-of', 'csv=p=0', v], capture_output=True, text=True, check=True).stdout.strip().strip(','))
    t0 += nq / 30
if sorted(cenas) != list(range(n)): sys.exit(f'faltam cenas: {sorted(set(range(n)) - set(cenas))}')
ent = sum((['-i', v] for v in vids), [])
subprocess.run([FF, '-y', '-loglevel', 'error', *ent, '-filter_complex', ''.join(f'[{i}:v]setsar=1[v{i}];' for i in range(len(vids))) + ''.join(f'[v{i}]' for i in range(len(vids))) + f'concat=n={len(vids)}:v=1[v]', '-map', '[v]', '-r', '30', '-c:v', 'libx264', '-crf', '12', '-preset', 'veryfast', '-g', '15', os.path.join(saida, 'sessao.mp4')], check=True)
open(os.path.join(saida, 'textos.txt'), 'w', encoding='utf-8').write('\n'.join(txt))
json.dump({'url': g['url'], 'data': g['data'], 'quadros': quad, 'termos_privados': 0, 'privacidade': priv, 'partes': len(vids), 'cenas': [cenas[i] for i in range(n)]}, open(os.path.join(saida, 'gravacao.json'), 'w', encoding='utf-8'), ensure_ascii=False, indent=1)
print(f'{len(vids)} partes, {n} cenas, {t0:.0f}s')
