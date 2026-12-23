"""Acha no vídeo o instante exato de cada marca comparando com o print tirado nela."""
import os, subprocess
import numpy as np
from PIL import Image

def alinhar(j, V, ffmpeg, crop, n):
    raw = subprocess.run([ffmpeg, '-loglevel', 'error', '-i', j['video'], '-vf', f'fps=10,{crop},scale=341:133:flags=area,format=gray', '-f', 'rawvideo', 'pipe:1'], capture_output=True, check=True).stdout
    q = np.frombuffer(raw, np.uint8).reshape(-1, 133, 341).astype(np.float32)
    difs = {}
    for m in j['marcas']:
        p = os.path.join(V, f"bloco{n}_{m['nome']}.png")
        if not os.path.exists(p) or m['nome'] == 'erro': continue
        ref = np.asarray(Image.open(p).convert('L').resize((341, 133), Image.BOX), np.float32)
        difs[m['nome']] = np.abs(q - ref).mean(axis=(1, 2))
    saida = {}
    for m in j['marcas']:
        pred = m['t'] - j['sync'] + j['vsync']
        if m['nome'] not in difs: saida[m['nome']] = pred; continue
        d = difs[m['nome']]; a, z = max(0, int((pred - 6) * 10)), min(len(d), int((pred + 2) * 10) + 1)
        menor = d[a:z].min(); bons = np.where(d[a:z] <= menor + 0.15)[0] + a
        # trechos contínuos que casam; fica com o mais próximo do previsto (o print vem logo após o instante anotado)
        grupos = np.split(bons, np.where(np.diff(bons) > 1)[0] + 1)
        g = min(grupos, key=lambda g: abs(g.mean() / 10 - pred))
        t = min(g[-1] / 10, max(g[0] / 10 + 0.1, min(pred, g[-1] / 10 - 0.2)))
        saida[m['nome']] = float(t)
        print(f"  {n}:{m['nome']:16s} desvio {t - pred:+.1f}s  dif {menor:.2f}  estavel {g[0]/10:.1f}-{g[-1]/10:.1f}")
    return saida
