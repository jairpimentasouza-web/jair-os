"""Monta a aula: tela gravada (OBS) + narração Thalita + destaques. Uso: python montar.py roteiro.json"""
import asyncio, hashlib, json, os, re, subprocess, sys, wave
import edge_tts
from alinhar import alinhar
from PIL import Image, ImageDraw
from tarja import desenhar, fonte
from validar import validar
B = os.path.dirname(os.path.abspath(__file__)); V = os.environ.get('TELA_VIDEOS') or os.path.join(B, 'videos'); W = os.environ.get('TELA_MONTAGEM') or os.path.join(B, 'montagem'); os.makedirs(W, exist_ok=True)
FF = os.path.join(os.environ.get('LOCALAPPDATA', ''), r'Microsoft\WinGet\Packages\Gyan.FFmpeg_Microsoft.Winget.Source_8wekyb3d8bbwe\ffmpeg-9.1-full_build\bin')
FFMPEG = os.environ.get('FFMPEG') or os.path.join(FF, 'ffmpeg.exe')
R = json.load(open(sys.argv[1], encoding='utf-8')); NOVO = R.get('padrao') == '1.0'  # roteiros antigos continuam montando como antes
if NOVO:
    erros = validar(R)
    if erros: raise SystemExit('\n'.join('PADRAO: ' + x for x in erros))
FPS = 30; CROP = os.environ.get('TELA_CROP') or 'crop=1364:532:0:96'; SW, SH, SY = 1920, 748, 166
VOZ = 'pt-BR-ThalitaMultilingualNeural'
def ff(*a): subprocess.run([FFMPEG, '-y', '-loglevel', 'error', *a], check=True)
norm = lambda w: re.sub(r'\W', '', w.lower())

# ---- sincronismo: primeiro quadro magenta de cada gravação
blocos = {}
def bloco(n):
    if n not in blocos:
        j = json.load(open(os.path.join(V, f'bloco{n}.json'), encoding='utf-8'))
        raw = subprocess.run([FFMPEG, '-loglevel', 'error', '-t', '15', '-i', j['video'], '-vf', f'fps={FPS},{CROP},scale=1:1:flags=area', '-f', 'rawvideo', '-pix_fmt', 'rgb24', 'pipe:1'], capture_output=True, check=True).stdout
        ini = next((i for i in range(len(raw) // 3) if raw[3*i] > 200 and raw[3*i+1] < 70 and raw[3*i+2] > 200), None)
        if ini is None and max(raw, default=0) < 24: raise SystemExit(f'GRAVACAO PRETA no bloco {n}: regravar')
        if ini is None: ini = int(4.5 * FPS); print(f'AVISO bloco {n}: sem marca de sincronismo, uso 4.5 s e alinhamento por imagem')
        j['vsync'] = ini / FPS; j['m'] = alinhar(j, V, FFMPEG, CROP, n)
        blocos[n] = j
        print('bloco', n, 'sync', round(j['vsync'], 2))
    return blocos[n]

# ---- voz
async def falar(txt):
    h = hashlib.md5((VOZ + txt).encode()).hexdigest()[:12]; mp3 = os.path.join(W, h + '.mp3'); wj = os.path.join(W, h + '.json'); wav = os.path.join(W, h + '.wav')
    if not (os.path.exists(wj) and os.path.exists(wav)):
        for espera in (60, 180, 420, 900, 0):  # servico de voz instavel: ir devagar e esperar cada vez mais
            palavras = []
            try:
                await asyncio.sleep(1.5)
                c = edge_tts.Communicate(txt, VOZ, rate='-16%', boundary='WordBoundary')
                with open(mp3, 'wb') as f:
                    async for ch in c.stream():
                        if ch['type'] == 'audio': f.write(ch['data'])
                        elif ch['type'] == 'WordBoundary': palavras.append([ch['text'], ch['offset'] / 1e7])
                break
            except Exception as e:
                if not espera: raise
                print('voz:', type(e).__name__, '- espero', espera, 's', flush=True); await asyncio.sleep(espera)
        ff('-i', mp3, '-ar', '48000', '-ac', '1', wav); json.dump(palavras, open(wj, 'w', encoding='utf-8'), ensure_ascii=False)
    with wave.open(wav) as w: dur = w.getnframes() / w.getframerate(); pcm = w.readframes(w.getnframes())
    return dur, pcm, json.load(open(wj, encoding='utf-8'))

# ---- artes
F1 = fonte(52, True); F2 = fonte(32)
def fundo(t):
    p = os.path.join(W, f'fundo{t}.png'); im = Image.new('RGB', (1920, 1080), '#101418'); d = ImageDraw.Draw(im)
    d.text((60, 83), R['blocos'][str(t)], font=F1, fill='#ffffff', anchor='lm'); d.text((60, 997), f"{R['plataforma']} na tela", font=F2, fill='#9aa0a6', anchor='lm'); im.save(p); return p
def caixa(x, y, w, h):
    kx, ky = SW / 1364, SH / 532; x0, y0, x1, y1 = x * kx - 7, SY + y * ky - 7, (x + w) * kx + 7, SY + (y + h) * ky + 7
    return max(6, x0), max(SY + 4, y0), min(1913, x1), min(SY + SH - 4, y1)
def com_tarja(nome, tela, t, h):
    q = os.path.join(W, nome + '_q.png'); ff('-ss', f'{t:.2f}', '-i', tela, '-frames:v', '1', q)
    p = os.path.join(W, nome + '.png'); desenhar(caixa(*h[2:6]), *h[6:9], Image.open(q), SY, SW, SH, p); return p
def quando(c, falas):
    """instante de cada destaque na cena"""
    return [falas[h[0]][0] + next(o for p, o in falas[h[0]][1] if norm(h[1]) in norm(p)) - 0.05 for h in c['h']]
async def ensaio():
    """padrão 1.0: confere, antes de renderizar, se toda tarja fica tempo de ler"""
    ruins = []
    for i, c in enumerate(R['cenas']):
        t = 0.35; falas = []
        for k, frase in enumerate(c['f']):
            dur, _, pal = await falar(frase); t += 0.6 if k else 0; falas.append((t, pal)); t += dur
        q = quando(c, falas) + [t + 0.6]
        ruins += [f'PADRAO: cena {i}, "{h[1]}": tarja fica só {q[k+1] - q[k]:.1f} s (mínimo 1.8); afaste os destaques ou aumente a fala' for k, h in enumerate(c['h']) if q[k+1] - q[k] < 1.9]
    if ruins: raise SystemExit('\n'.join(ruins))
def destaque(nome, x, y, w, h):
    x0, y0, x1, y1 = caixa(x, y, w, h)
    im = Image.new('RGBA', (1920, 1080)); d = ImageDraw.Draw(im)
    d.rounded_rectangle([x0 - 4, y0 - 4, x1 + 4, y1 + 4], radius=16, outline='#ffffff', width=13)
    d.rounded_rectangle([x0, y0, x1, y1], radius=13, outline='#e5231b', width=6)
    cx, cy = (x0 + x1) / 2, (y0 + y1) / 2
    if x1 - x0 > 420:  # caixa larga: seta horizontal pela lateral livre
        lado = -1 if x0 > 150 else 1; px = x0 - 12 if lado < 0 else x1 + 12; py = cy; ux, uy = lado, 0.0
    else:
        ux = -0.7071 if cx > 1500 else (0.7071 if cx < 420 else (0.7071 if cx < 960 else -0.7071))
        uy = -0.7071 if cy > SY + SH * 0.55 else 0.7071
        px = cx + (x1 - x0) / 2 * (1 if ux > 0 else -1) + 8 * ux; py = (y1 if uy > 0 else y0) + 8 * uy
    def seta(larg, cab, cor):
        bx, by = px + ux * 112, py + uy * 112; nx, ny = -uy, ux; mx, my = px + ux * cab, py + uy * cab
        d.line([(mx, my), (bx, by)], fill=cor, width=larg)
        d.polygon([(px, py), (mx + nx * cab * .62, my + ny * cab * .62), (mx - nx * cab * .62, my - ny * cab * .62)], fill=cor, outline='#ffffff', width=4)
    seta(20, 40, '#ffffff'); seta(11, 40, '#e5231b')
    p = os.path.join(W, nome + '.png'); im.save(p); return p

async def main():
    if NOVO: await ensaio()
    partes, audios, lista_h, t_global = [], [], [], 0.0
    for i, c in enumerate(R['cenas']):
        j = bloco(c['b'])
        pcm = b'\0\0' * int(48000 * 0.35); t = 0.35; falas = []
        for k, frase in enumerate(c['f']):
            dur, dados, pal = await falar(frase)
            if k: pcm += b'\0\0' * int(48000 * 0.6); t += 0.6
            falas.append((t, pal)); pcm += dados; t += dur
        fim_fala = t + 0.6
        if i + 1 == len(R['cenas']) or R['cenas'][i + 1]['t'] != c['t']: fim_fala += 0.5
        trechos = []
        for m1, d1, m2, d2 in c['v']:
            a, z = j['m'][m1] + d1, j['m'][m2] + d2; trechos.append((max(0, a), max(1 / FPS, z - a)))
        dv = sum(d for _, d in trechos)
        dur_cena = fim_fala; vel = 1.0
        if dv > fim_fala + 1.2: vel = min(2.0, dv / (fim_fala + 1.2)); dur_cena = dv / vel
        elif dv > fim_fala: dur_cena = dv
        n = round(dur_cena * FPS); dur_cena = n / FPS
        pcm += b'\0\0' * max(0, int(48000 * dur_cena) - len(pcm) // 2); pcm = pcm[:int(round(48000 * dur_cena)) * 2]
        audios.append(pcm)
        ins, flt = [], []
        for k, (a, d) in enumerate(trechos):
            ins += ['-ss', f'{a:.3f}', '-t', f'{d:.3f}', '-i', j['video']]
            flt.append(f'[{k}:v]fps={FPS},{CROP},setsar=1,setpts=PTS-STARTPTS[s{k}]')
        nv = len(trechos)
        flt.append(''.join(f'[s{k}]' for k in range(nv)) + f'concat=n={nv}:v=1:a=0,setpts=PTS/{vel:.4f},fps={FPS},scale={SW}:{SH}:flags=lanczos,tpad=stop_mode=clone:stop_duration={dur_cena + 2:.2f}[tela]')
        tela = os.path.join(W, f'tela{i:02d}.mp4')
        ff(*ins, '-filter_complex', ';'.join(flt), '-map', '[tela]', '-frames:v', str(n), '-r', str(FPS), '-c:v', 'libx264', '-crf', '12', '-preset', 'veryfast', '-pix_fmt', 'yuv420p', tela)
        ins = ['-loop', '1', '-framerate', str(FPS), '-i', fundo(c['t']), '-i', tela]
        flt = [f'[0:v][1:v]overlay=0:{SY}[v0]']; ult = 'v0'; idx = 2
        for k, (s, palavra, x, y, w, h, *cartao) in enumerate(c['h']):
            ini, pal = falas[s]
            off = next(o for p, o in pal if norm(palavra) in norm(p))
            a = ini + off - 0.05; z = min(a + 4.5, dur_cena)
            if k + 1 < len(c['h']):
                s2, p2 = c['h'][k + 1][0], c['h'][k + 1][1]; z = min(z, max(a + 0.8, falas[s2][0] + next(o for p, o in falas[s2][1] if norm(p2) in norm(p)) - 0.1))
            ins += ['-i', com_tarja(f'h{i}_{k}', tela, min(a + 0.3, dur_cena - 0.1), c['h'][k]) if cartao else destaque(f'h{i}_{k}', x, y, w, h)]
            flt.append(f"[{ult}][{idx}:v]overlay=0:0:enable='between(t,{a:.2f},{z:.2f})'[v{k+1}]"); ult = f'v{k+1}'; idx += 1
            lista_h.append({'cena': i, 'palavra': palavra, 't': t_global + min(a + 1.0, z - 0.1)})
        saida = os.path.join(W, f'cena{i:02d}.mp4')
        ff(*ins, '-filter_complex', ';'.join(flt), '-map', f'[{ult}]', '-frames:v', str(n), '-r', str(FPS), '-c:v', 'libx264', '-crf', '18', '-preset', 'veryfast', '-pix_fmt', 'yuv420p', saida)
        partes.append(saida); t_global += dur_cena
        print('cena', i, 'dur', round(dur_cena, 1), 'video', round(dv, 1), 'vel', round(vel, 2), flush=True)
    with wave.open(os.path.join(W, 'voz.wav'), 'wb') as w:
        w.setnchannels(1); w.setsampwidth(2); w.setframerate(48000); w.writeframes(b''.join(audios))
    open(os.path.join(W, 'lista.txt'), 'w').write(''.join(f"file '{os.path.basename(p)}'\n" for p in partes))
    ff('-f', 'concat', '-safe', '0', '-i', os.path.join(W, 'lista.txt'), '-c', 'copy', os.path.join(W, 'mudo.mp4'))
    alvo = 'loudnorm=I=-16:TP=-1.5:LRA=11'
    med = subprocess.run([FFMPEG, '-i', os.path.join(W, 'voz.wav'), '-af', alvo + ':print_format=json', '-f', 'null', '-'], capture_output=True, text=True, encoding='utf-8', errors='ignore').stderr
    m = json.loads(med[med.rindex('{'):med.rindex('}') + 1])
    af = alvo + f":measured_I={m['input_i']}:measured_TP={m['input_tp']}:measured_LRA={m['input_lra']}:measured_thresh={m['input_thresh']}:offset={m['target_offset']}:linear=true,aresample=48000"
    pasta = os.environ.get('TELA_SAIDA') or os.path.join(os.environ['USERPROFILE'], 'Videos', 'CursoIA'); v = 1
    while os.path.exists(os.path.join(pasta, f"Aula_{R['plataforma']}_{R['tema']}_v{v}.mp4")): v += 1
    final = os.path.join(pasta, f"Aula_{R['plataforma']}_{R['tema']}_v{v}.mp4")
    ff('-i', os.path.join(W, 'mudo.mp4'), '-i', os.path.join(W, 'voz.wav'), '-map', '0:v', '-map', '1:a', '-c:v', 'copy', '-af', af, '-c:a', 'aac', '-b:a', '160k', '-ar', '48000', '-movflags', '+faststart', final)
    json.dump({'final': final, 'dur': t_global, 'destaques': lista_h}, open(os.path.join(W, 'resumo.json'), 'w', encoding='utf-8'), ensure_ascii=False)
    print('FINAL', final, round(t_global, 1))
    conferir(final, t_global, lista_h)

def conferir(final, dur, lista_h):
    ff('-i', final, '-vf', 'fps=1/2,scale=384:216,tile=5x8', '-q:v', '4', os.path.join(W, 'geral_%02d.jpg'))
    qs = []
    for k, h in enumerate(lista_h):
        p = os.path.join(W, f'd{k:02d}.jpg'); ff('-ss', f"{h['t']:.2f}", '-i', final, '-frames:v', '1', '-vf', 'crop=1920:748:0:166,scale=640:249', p); qs.append((p, f"{k} {h['palavra']}"))
    for s in range(0, len(qs), 12):
        folha = Image.new('RGB', (1285, 6 * 254), '#000')
        for i, (p, rot) in enumerate(qs[s:s+12]):
            im = Image.open(p); d = ImageDraw.Draw(im); d.rectangle([0, 0, 11 * len(rot) + 10, 22], fill='#063'); d.text((6, 5), rot, fill='#fff')
            folha.paste(im, ((i % 2) * 645, (i // 2) * 254))
        folha.save(os.path.join(W, f'dest_{s // 12}.jpg'), quality=88)
    print('conferencia ok', len(lista_h), 'destaques')

asyncio.run(main())
