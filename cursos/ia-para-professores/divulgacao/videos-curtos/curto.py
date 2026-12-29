"""Vídeo curto em pé (1080x1920) com cenas das aulas aprovadas. Uso: python curto.py video-1.json PASTA_DAS_SESSOES PASTA_DE_SAIDA"""
import json, os, re, subprocess, sys, wave
import numpy as np
A = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, os.path.join(A, '../../../../agentes/tutor-de-tela'))
import montar as M
R = json.load(open(sys.argv[1], encoding='utf-8')); W, S = map(os.path.abspath, sys.argv[2:4]); Q = S + '/q'; os.makedirs(Q, exist_ok=True)
for f in os.listdir(Q): os.remove(os.path.join(Q, f))
M.VZ['velocidade'] = '-8%'; ses = os.path.join(W, R['sessao']); F = R['falas']; voz = M.falar([f['texto'] for f in F], S)
t, cenas, leg, som, imgs = .15, [], [], [np.zeros(int(.15 * M.SR), np.int16)], []
for n, (f, (pcm, pal)) in enumerate(zip(F, voz)):
    # legenda: junta as palavras em pedaços curtos, no tempo da voz
    toks, i, parte, t0 = f['texto'].split(), 0, [], None
    resto = lambda k: re.match(r'(\S+ ?)*?\S*[.,:!?](?= |$)', ' '.join(toks[k:]))[0]; lim = 52
    for ix, k in enumerate(toks):
        if not parte: n_or = len(resto(ix)); lim = 52 if n_or <= 52 else n_or / 2 - 4
        alvo, ac = M.norm(k), ''; ti = pal[min(i, len(pal) - 1)][1]
        while i < len(pal) and len(ac) < len(alvo): ac += M.norm(pal[i][0]); i += 1
        if ac != alvo: raise SystemExit(f'legenda fora do passo: {k} / {ac}')
        if not parte: t0 = t + ti
        parte.append(k)
        if re.search(r'[.,:!?]$', k) and len(' '.join(parte)) > 9 or len(' '.join(parte)) > lim: leg.append({'t': t0, 'x': ' '.join(parte)}); parte = []
    if parte:
        if len(parte) == 1 and leg and leg[-1]['t'] > t: leg[-1]['x'] += ' ' + parte[0]
        else: leg.append({'t': t0, 'x': ' '.join(parte)})
    if not f.get('segue'):
        if 'seq' in f:
            a, b = f['seq']; M.ff('-ss', a, '-t', b - a, '-i', ses, '-vf', f'fps={min(12, 80 / (b - a)):.2f},scale=1920:-1', '-q:v', 3, f'{Q}/s{n}_%03d.jpg'); l = sorted(x for x in os.listdir(Q) if x.startswith(f's{n}_'))
        else: l = [f'i{n}.png']; M.ff('-ss', f['img'], '-i', ses, '-frames:v', 1, f'{Q}/{l[0]}')
        l = [f'file://{Q}/{x}' for x in l]; imgs += l; c = {'t': t if n else 0, 'imgs': l, 'cam': f['cam']}
        if 'marca' in f: c['marca'] = dict(f['marca'], t=t + M.instante(pal, f['marca']['palavra']))
        if 'lupa' in f: c['lupa'] = dict(f['lupa'], t=t + M.instante(pal, f['lupa']['palavra']) if 'palavra' in f['lupa'] else c['t'])
        cenas.append(c)
    ult = t; pausa = .22 if n + 1 < len(F) else 1.6; som += [pcm, np.zeros(int(pausa * M.SR), np.int16)]; t += len(pcm) / M.SR + pausa
for a, b in zip(cenas, cenas[1:] + [{'t': t}]): a['dur'] = b['t'] - a['t']
json.dump({'titulo': R['titulo'], 'final': R['final'], 'tFinal': ult, 'dur': t, 'cenas': cenas, 'leg': leg, 'imgs': imgs}, open(S + '/linha.json', 'w'), ensure_ascii=False, indent=1)
with wave.open(S + '/voz.wav', 'wb') as w: w.setnchannels(1); w.setsampwidth(2); w.setframerate(M.SR); w.writeframes(np.concatenate(som).tobytes())
subprocess.run(['node', A + '/quadros.js', S + '/linha.json', Q], check=True)
sai = f"{S}/{R['nome']}.mp4"
M.ff('-framerate', FPS := 30, '-i', Q + '/q%05d.jpg', '-i', S + '/voz.wav', '-af', 'loudnorm=I=-16:TP=-1.5:LRA=11,aresample=48000', '-c:v', 'libx264', '-crf', 20, '-preset', 'medium', '-pix_fmt', 'yuv420p', '-color_range', 'tv', '-vf', 'scale=in_range=pc:out_range=tv', '-c:a', 'aac', '-b:a', '128k', '-shortest', '-movflags', '+faststart', sai)
print(sai, round(t, 1), 's'); [print(round(l['t'], 1), l['x']) for l in leg]
