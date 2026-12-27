"""Monta a aula: tela gravada + narração neural + contorno, seta e tarja. Uso: python montar.py roteiro.json pasta_saida"""
import asyncio, hashlib, json, math, os, re, subprocess, sys, unicodedata, wave
from concurrent.futures import ThreadPoolExecutor
import numpy as np
from PIL import Image, ImageDraw, ImageFont

AQUI = os.path.dirname(os.path.abspath(__file__))
P = json.load(open(os.path.join(AQUI, 'padrao.json'), encoding='utf-8'))
VD, VZ, DS, TJ = P['video'], P['voz'], P['destaque'], P['tarja']
FPS, SY, SH, ESC, SR = VD['fps'], VD['tela_y'], VD['tela_h'], P['captura']['escala'], 48000
FFMPEG = os.environ.get('FFMPEG', 'ffmpeg')

def ff(*a):
    r = subprocess.run([FFMPEG, '-y', '-loglevel', 'error', *map(str, a)], capture_output=True, text=True, encoding='utf-8', errors='ignore')
    if r.returncode: raise RuntimeError(r.stderr[-1500:])

def norm(t):
    return re.sub(r'\W', '', ''.join(c for c in unicodedata.normalize('NFKD', t.lower()) if not unicodedata.combining(c)))

def fonte(px, negrito=False):
    nomes = (['segoeuib.ttf', 'Inter-Bold.otf', '/usr/share/fonts/opentype/inter/Inter-Bold.otf', 'DejaVuSans-Bold.ttf'] if negrito
             else ['segoeui.ttf', 'Inter-Regular.otf', '/usr/share/fonts/opentype/inter/Inter-Regular.otf', 'DejaVuSans.ttf'])
    for n in nomes:
        try: return ImageFont.truetype(n, px)
        except OSError: pass
    raise RuntimeError('nenhuma fonte encontrada')

# ---------- voz
def _ca():  # atrás de proxy corporativo, usa o certificado do sistema (nunca desliga a verificação)
    ca = os.environ.get('SSL_CERT_FILE')
    if ca:
        import certifi; certifi.where = lambda: ca
async def _fala(txt, cache):
    _ca(); import edge_tts
    base = os.path.join(cache, hashlib.md5(f"{VZ['nome']}{VZ['velocidade']}{txt}".encode()).hexdigest()[:14])
    if not os.path.exists(base + '.json'):
        for tent in range(4):
            try:
                som, pal = b'', []
                async for ch in edge_tts.Communicate(txt, VZ['nome'], rate=VZ['velocidade'], boundary='WordBoundary').stream():
                    if ch['type'] == 'audio': som += ch['data']
                    elif ch['type'] == 'WordBoundary': pal.append([ch['text'], ch['offset'] / 1e7, ch['duration'] / 1e7])
                break
            except Exception:
                if tent == 3: raise
                await asyncio.sleep(2 ** tent)
        open(base + '.mp3', 'wb').write(som); ff('-i', base + '.mp3', '-ar', SR, '-ac', 1, base + '.wav')
        json.dump(pal, open(base + '.json', 'w', encoding='utf-8'), ensure_ascii=False)
    with wave.open(base + '.wav') as w: pcm = np.frombuffer(w.readframes(w.getnframes()), np.int16)
    pal = json.load(open(base + '.json', encoding='utf-8'))
    fim = min(len(pcm), int((pal[-1][1] + pal[-1][2] + 0.18) * SR))  # tira a cauda muda para a pausa ser exata
    return pcm[:fim], pal
def falar(txts, cache):
    async def todas():
        sem = asyncio.Semaphore(4)
        async def um(t):
            async with sem: return await _fala(t, cache)
        return await asyncio.gather(*map(um, txts))
    return asyncio.run(todas())

def instante(pal, palavra):
    alvo = [norm(x) for x in palavra.split()]; nomes = [norm(x[0]) for x in pal]
    for i in range(len(nomes) - len(alvo) + 1):
        if nomes[i:i + len(alvo)] == alvo: return pal[i][1]
    raise ValueError(f'palavra "{palavra}" não está na fala: {" ".join(x[0] for x in pal)}')

# ---------- tarja: lugar livre perto do alvo
def _cruza(a, b): return max(0, min(a[2], b[2]) - max(a[0], b[0])) * max(0, min(a[3], b[3]) - max(a[1], b[1]))
def posicionar(alvo, w, h, detalhe, outros=()):
    """alvo/retornos em px do vídeo; detalhe = mapa de bordas da tela (evita cobrir texto)."""
    x0, y0, x1, y1 = alvo; cx, cy = (x0 + x1) / 2, (y0 + y1) / 2; melhor = None
    lim = (16, SY + 12, VD['largura'] - 16, SY + SH - 12)
    grande = (x1 - x0) * (y1 - y0) > 0.35 * VD['largura'] * SH
    def nota(r, dist):
        q = detalhe[int(r[1] - SY):int(r[3] - SY), int(r[0]):int(r[2])]
        return q.mean() * 1.6 + dist * 0.05 + sum(_cruza(r, o) for o in outros) / (w * h) * 40
    dentro = lambda r: r[0] >= lim[0] and r[1] >= lim[1] and r[2] <= lim[2] and r[3] <= lim[3]
    if grande:
        for r in [(a, b, a + w, b + h) for a in range(int(x0) + 24, int(x1 - w) - 23, 40) for b in range(int(y0) + 24, int(y1 - h) - 23, 40)]:
            if dentro(r) and (melhor is None or nota(r, 0) < melhor[0]): melhor = (nota(r, 0), r)
        if melhor: return melhor[1], None
    for d in (TJ['distancia_min'], 100, 150, 210, 290):
        for r in ([(x1 + d, cy + k * h - h / 2) for k in (-1, -.5, 0, .5, 1)] + [(x0 - d - w, cy + k * h - h / 2) for k in (-1, -.5, 0, .5, 1)]
                  + [(cx + k * w - w / 2, y1 + d) for k in (-.5, -.25, 0, .25, .5)] + [(cx + k * w - w / 2, y0 - d - h) for k in (-.5, -.25, 0, .25, .5)]):
            r = (r[0], r[1], r[0] + w, r[1] + h)
            if not dentro(r) or _cruza(r, (x0 - 14, y0 - 14, x1 + 14, y1 + 14)): continue
            n = nota(r, d)
            if melhor is None or n < melhor[0]: melhor = (n, r)
    if not melhor: raise RuntimeError(f'sem espaço para a tarja perto do alvo {alvo}')
    r = melhor[1]
    a = (min(max(cx, r[0] + 20), r[2] - 20), min(max(cy, r[1] + 20), r[3] - 20)); b = (min(max(a[0], x0), x1), min(max(a[1], y0), y1))
    if r[1] >= y1: a = (a[0], r[1])
    elif r[3] <= y0: a = (a[0], r[3])
    elif r[0] >= x1: a = (r[0], a[1])
    else: a = (r[2], a[1])
    b = (min(max(a[0], x0 + 6), x1 - 6), min(max(a[1], y0 + 6), y1 - 6))
    if r[1] >= y1: b = (b[0], y1)
    elif r[3] <= y0: b = (b[0], y0)
    elif r[0] >= x1: b = (x1, b[1])
    else: b = (x0, b[1])
    return r, (a, b)

def arte(alvo, cartao, m, rect, seta, saida):
    k = 2; im = Image.new('RGBA', (VD['largura'] * k, VD['altura'] * k)); d = ImageDraw.Draw(im); e = lambda *v: [x * k for x in v]
    x0, y0, x1, y1 = alvo
    d.rounded_rectangle(e(x0 - 4, y0 - 4, x1 + 4, y1 + 4), radius=16 * k, outline=DS['borda'], width=13 * k)
    d.rounded_rectangle(e(x0, y0, x1, y1), radius=13 * k, outline=DS['contorno'], width=6 * k)
    if seta:
        (ax, ay), (bx, by) = seta; L = math.hypot(bx - ax, by - ay) or 1; ux, uy = (bx - ax) / L, (by - ay) / L; bx, by = bx - ux * 9, by - uy * 9
        for larg, cab, cor in ((20, 42, DS['borda']), (10, 34, DS['contorno'])):
            fx, fy = (bx + ux * 5, by + uy * 5) if cor == DS['borda'] else (bx, by); mx, my = fx - ux * cab, fy - uy * cab
            d.line(e(ax, ay, mx, my), fill=cor, width=larg * k); s = cab * .6
            d.polygon([(fx * k, fy * k), ((mx - uy * s) * k, (my + ux * s) * k), ((mx + uy * s) * k, (my - ux * s) * k)], fill=cor)
    im = im.resize((VD['largura'], VD['altura']), Image.LANCZOS)
    im.alpha_composite(Image.open(cartao).convert('RGBA'), (max(0, round(rect[0]) - m), max(0, round(rect[1]) - m))); im.save(saida)

# ---------- câmera (zoom dinâmico): ligada com "zoom": true no roteiro; por cena, "zoom": false ou [x,y,w,h] em px da página
ZM = P['zoom']; CHEIA = (1.0, VD['largura'] / 2, SH / 2)
def camera(cx, folga_w=0, folga_h=0, zmax=None):
    """enquadra a caixa (px do vídeo) deixando folga para a tarja; devolve (zoom, centro x, centro y) na tela."""
    x0, y0, x1, y1 = cx; z = max(1.0, min(zmax or ZM['max'], max((VD['largura'] - folga_w) / (x1 - x0 + 40), 1.0) if folga_w else 9, (VD['largura'] - 60) / (x1 - x0), (SH - folga_h - 40) / (y1 - y0)))
    if z < ZM['min']: return CHEIA
    mx, my = VD['largura'] / 2 / z, SH / 2 / z
    return (round(z, 4), min(max((x0 + x1) / 2, mx), VD['largura'] - mx), min(max((y0 + y1) / 2 - SY, my), SH - my))
def na_camera(cx, cam):
    z, a, b = cam; f = lambda x, y: ((x - a) * z + VD['largura'] / 2, (y - SY - b) * z + SH / 2 + SY)
    return (*f(cx[0], cx[1]), *f(cx[2], cx[3]))
def visivel(cx, cam):  # mantém o contorno dentro da área da página
    x0, y0, x1, y1 = na_camera(cx, cam); return (max(8, x0), max(SY + 5, y0), min(VD['largura'] - 8, x1), min(SY + SH - 5, y1))
def expressao(ks, j):  # quadros-chave (instante, câmera) -> expressão do ffmpeg, com aceleração suave
    e = f'{ks[0][1][j]:.4f}'
    for (_, a), (t0, b) in zip(ks, ks[1:]):
        if a[j] != b[j]: p = f'clip((on/{FPS}-{t0:.3f})/{ZM["duracao"]},0,1)'; e += f'+({b[j]-a[j]:.4f})*{p}*{p}*(3-2*{p})'
    return e

def voz_da_aula(R):  # "voz" no roteiro muda só o ritmo, dentro da faixa do padrão; o nome da voz é sempre o mesmo
    x = R.get('voz') or {}
    for k, v in x.items():
        lim = P['voz_ajuste'].get(k)
        if not lim or not lim[0] <= float(str(v).rstrip('%')) <= lim[1]: raise SystemExit(f'voz: {k}={v} fora do padrão {lim}')
    VZ.update(x)

def cartao(titulo, rodape, saida):  # abertura de bloco: título grande sobre fundo claro
    C = P['cartao']; im = Image.new('RGB', (VD['largura'], VD['altura']), C['fundo']); d = ImageDraw.Draw(im); d.rectangle([0, 0, 36, VD['altura']], fill=C['cor'])
    num, _, nome = titulo.partition('. '); f = fonte(120, True); linhas = ['']
    for p in nome.split():
        if d.textlength((linhas[-1] + ' ' + p).strip(), font=f) > VD['largura'] - 340: linhas.append('')
        linhas[-1] = (linhas[-1] + ' ' + p).strip()
    y = 540 - 70 * len(linhas); d.text((170, y - 70), num, font=fonte(64, True), fill='#e5231b', anchor='lm')
    for n, l in enumerate(linhas): d.text((165, y + 60 + 140 * n), l, font=f, fill=C['cor'], anchor='lm')
    d.text((170, 980), rodape, font=fonte(34), fill='#5b6470', anchor='lm'); im.save(saida)

def srt(t): ms = round(t * 1000); return f'{ms//3600000:02d}:{ms//60000%60:02d}:{ms//1000%60:02d},{ms%1000:03d}'

def main(arq, pasta):
    R = json.load(open(arq, encoding='utf-8')); G = json.load(open(os.path.join(pasta, 'gravacao.json'), encoding='utf-8')); sessao = os.path.join(pasta, 'sessao.mp4')
    voz_da_aula(R); CT = P['cartao']['duracao'] if R.get('cartoes') else 0
    if G['privacidade']: raise SystemExit(f"PARADO: dado pessoal na gravação {G['privacidade'][:5]}. Apague a gravação, ajuste as máscaras e regrave.")
    if len(G['cenas']) != len(R['cenas']): raise SystemExit('roteiro e gravação têm números de cenas diferentes: regrave')
    W = os.path.join(pasta, 'montagem'); os.makedirs(W, exist_ok=True)
    textos = [f['texto'] for c in R['cenas'] for f in c['falas']]; vozes = iter(falar(textos, W))
    dest = [dict(d, id=f'd{i:02d}_{k}_{j}', cena=i, fala=k) for i, c in enumerate(R['cenas']) for k, f in enumerate(c['falas']) for j, d in enumerate([f['destaque']] if isinstance(f.get('destaque'), dict) else f.get('destaque', []))]
    json.dump(dest, open(os.path.join(W, 'tarjas.json'), 'w', encoding='utf-8'), ensure_ascii=False)
    r = subprocess.run(['node', os.path.join(AQUI, 'tarja.js'), os.path.join(W, 'tarjas.json'), W], capture_output=True, text=True, encoding='utf-8')
    if r.returncode: raise SystemExit('tarja.js: ' + r.stderr[-800:])
    med = {m['id']: m for m in json.loads(r.stdout)}
    for t in {c['bloco'] for c in R['cenas']}:
        im = Image.new('RGB', (VD['largura'], VD['altura']), VD['fundo']); d = ImageDraw.Draw(im)
        d.text((60, 83), R['blocos'][str(t)], font=fonte(52, True), fill='#ffffff', anchor='lm'); d.text((60, 997), R.get('rodape', f"{R['plataforma']} na tela"), font=fonte(32), fill='#9aa0a6', anchor='lm'); im.save(os.path.join(W, f'fundo{t}.png'))
        if CT: cartao(R['blocos'][str(t)], R.get('rodape', ''), os.path.join(W, f'cartao{t}.png'))
    cenas, som, tg, tarefas, cam_ant = [], [], 0.0, [], CHEIA
    for i, (c, g) in enumerate(zip(R['cenas'], G['cenas'])):
        voz = [next(vozes) for _ in c['falas']]; meus = [d for d in dest if d['cena'] == i]
        # trechos da gravação sem as esperas
        ts, a = [], g['ini']
        for x, y in g['cortes']: ts.append((a, x)); a = y
        ts.append((a, g['fim'])); dv = sum(y - x for x, y in ts)
        abre = CT if not i or R['cenas'][i - 1]['bloco'] != c['bloco'] else 0; ini, t = [], abre + VZ['respiro_inicio'] * (0.3 if abre else 1)
        for k, (pcm, _) in enumerate(voz): t += VZ['pausa_frase'] if k else 0; ini.append(t); t += len(pcm) / SR
        vel = 1.0; esp = ini[c['acao_na_fala']] if c.get('acao_na_fala') else abre  # a tela espera a frase que explica a ação
        if c.get('acoes'):  # a ação termina antes do primeiro destaque: acelera até o limite e, se faltar, segura a fala
            if meus:
                k = meus[0]['fala']; h = ini[k] + instante(voz[k][1], meus[0]['palavra']) - 0.1 - esp
                if h < 0.5: raise SystemExit(f'cena {i}: o primeiro destaque vem antes da ação')
                vel = min(VD['max_velocidade'], max(1.0, dv / h)); falta = dv / vel - h
                if falta > 1.6: raise SystemExit(f'cena {i}: a ação dura {falta:.1f}s a mais que a fala antes do destaque; divida a cena ou fale mais antes')
                if falta > 0: ini = [x + (falta if n >= k else 0) for n, x in enumerate(ini)]
            else: vel = min(VD['max_velocidade'], max(1.0, dv / (t + 0.6 - esp)))
        fim = ini[-1] + len(voz[-1][0]) / SR; dur = max(fim + 0.6, esp + dv / vel if c.get('acoes') else 0)
        if i + 1 == len(R['cenas']) or R['cenas'][i + 1]['bloco'] != c['bloco']: dur += 0 if CT else VZ['pausa_bloco']  # o cartão já faz a pausa
        n = round(dur * FPS); dur = n / FPS
        pcm = np.zeros(round(dur * SR), np.int16)
        for x, (s, _) in zip(ini, voz): a = int(x * SR); pcm[a:a + len(s)] = s[:len(pcm) - a]
        som.append(pcm)
        # tarjas sobre o quadro parado
        ds = []
        if meus:
            q = os.path.join(W, f'parado{i:02d}.png'); ff('-ss', f"{max(0, g['fim'] - 0.05):.3f}", '-i', sessao, '-frames:v', 1, '-vf', f"scale={VD['largura']}:{SH}:flags=lanczos", q)
            tela = Image.open(q).convert('L')
            def bordas(cam):
                z, a, b = cam; hx, hy = VD['largura'] / 2 / z, SH / 2 / z; cz = np.asarray(tela if z == 1 else tela.resize(tela.size, Image.BILINEAR, (max(0, a - hx), max(0, b - hy), min(tela.width, a + hx), min(tela.height, b + hy))), np.float32)
                return np.abs(np.diff(cz, axis=0, prepend=cz[:1])) + np.abs(np.diff(cz, axis=1, prepend=cz[:, :1]))
            caixas = []
            for d, b in zip(meus, g['destaques']):
                x, y, w, h = (v * ESC for v in b['box'])
                caixas.append((max(8, x - 7), max(SY + 5, SY + y - 7), min(VD['largura'] - 8, x + w + 7), min(SY + SH - 5, SY + y + h + 7)))
            pals = [ini[d['fala']] + instante(voz[d['fala']][1], d['palavra']) for d in meus]; pronto = esp + dv / vel if c.get('acoes') else 0
            ent = [math.ceil(max(x - 0.05, pronto) * FPS) / FPS for x in pals]
            uniao = (min(x[0] for x in caixas), min(x[1] for x in caixas), max(x[2] for x in caixas), max(x[3] for x in caixas)); lw, lh = max(med[d['id']]['w'] for d in meus), max(med[d['id']]['h'] for d in meus)
            def enquadra(cx, w, h):  # zoom que ainda deixa lugar para a tarja, ao lado ou acima/abaixo
                return max((camera(cx, w + TJ['distancia_min'] + 90, 0), camera(cx, 0, h + TJ['distancia_min'] + 50)), key=lambda k: k[0])
            zc = c.get('zoom', 'auto') if R.get('zoom') else False
            if not zc: cams = [CHEIA] * len(meus)
            else:
                junto = enquadra(uniao, lw, lh); cams = [junto] * len(meus)
                if junto[0] < 1.3 and len(meus) > 1 and all(y - x > DS['duracao_min'] + ZM['duracao'] + 0.3 for x, y in zip(ent, ent[1:])): cams = [enquadra(cx, med[d['id']]['w'], med[d['id']]['h']) for d, cx in zip(meus, caixas)]
            for k, (d, b, cx) in enumerate(zip(meus, g['destaques'], caixas)):
                m = med[d['id']]
                while True:  # sem lugar para a tarja: afasta a câmera até caber
                    cam = cams[k]; ax = visivel(cx, cam)
                    try: rect, seta = posicionar(ax, m['w'], m['h'], bordas(cam), [visivel(o, cam) for o in caixas if o != cx] if cams.count(cam) > 1 or cam == CHEIA else []); break
                    except RuntimeError:
                        if cam == CHEIA: raise
                        z = cam[0] - 0.1; novo = camera(uniao if cams.count(cam) > 1 else cx, zmax=z) if z >= ZM['min'] else CHEIA
                        if cams.count(cam) > 1 and k: raise SystemExit(f'cena {i}: tarjas sem lugar com zoom; use "zoom": false nesta cena')
                        cams = [novo if x == cam else x for x in cams]
                d['png'] = os.path.join(W, d['id'] + '_arte.png'); arte(ax, os.path.join(W, d['id'] + '.png'), m['margem'], rect, seta, d['png'])
                ds.append({**{x: d[x] for x in ('id', 'palavra', 'simbolo', 'nome', 'funcao', 'fala')}, 'cena': i, 'palavra_t': pals[k], 'alvo': ax, 'tarja': rect, 'seta': seta, 'visivel': b['visivel'], 'origem': b['origem'], 'a': ent[k], 'camera': cam, 'png': d['png']})
            for k, d in enumerate(ds):
                muda = k + 1 < len(ds) and cams[k + 1] != cams[k]
                d['z'] = min(d['a'] + DS['duracao_max'], dur - 0.05, ds[k + 1]['a'] - (ZM['duracao'] + 0.1 if muda else 0.1) if k + 1 < len(ds) else 1e9)
        # quadros-chave da câmera: a cena começa onde a anterior parou, salvo quando troca de página
        zc = c.get('zoom') if R.get('zoom') else None; corta = bool(c.get('acoes')) and 'fora' in c['acoes'][0]; base = CHEIA
        if isinstance(zc, list): x, y, w, h = (v * ESC for v in zc); base = camera((x, SY + y, x + w, SY + y + h))
        if not c.get('acoes') and ds and not isinstance(zc, list): base = ds[0]['camera'] if cam_ant != CHEIA and ds[0]['a'] < 1.5 else (cam_ant if cam_ant == ds[0]['camera'] else CHEIA)
        ks = [(0, base if corta or not i else cam_ant)]
        if ks[0][1] != base: ks.append((0, base))
        for d in ds:
            if d['camera'] != ks[-1][1]: ks.append((max(ks[-1][0] + ZM['duracao'] if len(ks) > 1 else 0, d['a'] - ZM['duracao'] - 0.03), d['camera']))
        cam_ant = ks[-1][1]
        saida = os.path.join(W, f'cena{i:02d}.mp4'); ins = ['-loop', 1, '-framerate', FPS, '-i', os.path.join(W, f"fundo{c['bloco']}.png")]; flt = []
        if not c.get('acoes'): ts = [(max(0, g['fim'] - 0.1), g['fim'])]
        for k, (x, y) in enumerate(ts): ins += ['-ss', f'{x:.3f}', '-t', f'{max(1/FPS, y-x):.3f}', '-i', sessao]; flt.append(f'[{k+1}:v]setpts=PTS-STARTPTS[s{k}]')
        flt.append(''.join(f'[s{k}]' for k in range(len(ts))) + f'concat=n={len(ts)}:v=1:a=0,setpts=PTS/{vel:.4f},fps={FPS},tpad=start_mode=clone:start_duration={esp:.3f}:stop_mode=clone:stop_duration={dur+2:.2f}[tela]'); 
        if any(x[1] != CHEIA for x in ks): flt.append(f"[tela]scale={VD['largura']*2}:{SH*2}:flags=lanczos,zoompan=z='{expressao(ks, 0)}':x='2*({expressao(ks, 1)})-iw/zoom/2':y='2*({expressao(ks, 2)})-ih/zoom/2':d=1:s={VD['largura']}x{SH}:fps={FPS}[tz]")
        else: flt.append(f"[tela]scale={VD['largura']}:{SH}:flags=lanczos[tz]")
        flt.append(f'[0:v][tz]overlay=0:{SY}[v0]')
        for k, d in enumerate(ds):
            z = len(ts) + 1 + k; ins += ['-loop', 1, '-framerate', FPS, '-t', f'{dur:.2f}', '-i', d['png']]
            flt.append(f"[{z}:v]format=rgba,fade=t=in:st={d['a']:.3f}:d=0.13:alpha=1[a{k}];[v{k}][a{k}]overlay=0:0:enable='between(t,{d['a']-0.001:.3f},{d['z']:.3f})'[v{k+1}]")
        ult = f'v{len(ds)}'
        if abre:
            z = len(ts) + 1 + len(ds); ins += ['-loop', 1, '-framerate', FPS, '-t', f'{abre:.2f}', '-i', os.path.join(W, f"cartao{c['bloco']}.png")]
            flt.append(f"[{z}:v]format=rgba,fade=t=out:st={abre-0.25:.2f}:d=0.25:alpha=1[ab];[{ult}][ab]overlay=0:0:eof_action=pass[vc]"); ult = 'vc'
        tarefas.append([*ins, '-filter_complex', ';'.join(flt), '-map', f'[{ult}]', '-frames:v', n, '-r', FPS, '-c:v', 'libx264', '-crf', 17, '-preset', 'veryfast', '-pix_fmt', 'yuv420p', '-threads', 2, saida])
        for d in ds: d.pop('png')
        cenas.append({'t': tg, 'dur': dur, 'bloco': c['bloco'], 'vel': round(vel, 2), 'parado_em': g['fim'], 'camera': ks, 'falas': [{'t': x, 'dur': len(s) / SR, 'texto': f['texto'], 'palavras': len(p)} for x, (s, p), f in zip(ini, voz, c['falas'])], 'destaques': ds}); tg += dur
    with ThreadPoolExecutor(3) as ex: list(ex.map(lambda a: ff(*a), tarefas))
    with wave.open(os.path.join(W, 'voz.wav'), 'wb') as w: w.setnchannels(1); w.setsampwidth(2); w.setframerate(SR); w.writeframes(np.concatenate(som).tobytes())
    open(os.path.join(W, 'lista.txt'), 'w').write(''.join(f"file 'cena{i:02d}.mp4'\n" for i in range(len(cenas))))
    alvo = f"loudnorm=I={VZ['lufs']}:TP=-1.5:LRA=11"
    e = subprocess.run([FFMPEG, '-hide_banner', '-i', os.path.join(W, 'voz.wav'), '-af', alvo + ':print_format=json', '-f', 'null', '-'], capture_output=True, text=True, encoding='utf-8', errors='ignore').stderr
    m = json.loads(e[e.rindex('{'):e.rindex('}') + 1])
    af = alvo + f":measured_I={m['input_i']}:measured_TP={m['input_tp']}:measured_LRA={m['input_lra']}:measured_thresh={m['input_thresh']}:offset={m['target_offset']}:linear=true,aresample={SR},alimiter=limit=0.8:level=false"  # o AAC pode passar um pouco do pico pedido
    v = 1
    while os.path.exists(os.path.join(pasta, f"Aula_{R['plataforma'].replace(' ', '_')}_{R['tema']}_v{v}.mp4")): v += 1
    nome = f"Aula_{R['plataforma'].replace(' ', '_')}_{R['tema']}_v{v}"; final = os.path.join(pasta, nome + '.mp4')
    ff('-f', 'concat', '-safe', 0, '-i', os.path.join(W, 'lista.txt'), '-i', os.path.join(W, 'voz.wav'), '-map', '0:v', '-map', '1:a', '-c:v', 'copy', '-af', af, '-c:a', 'aac', '-b:a', '160k', '-t', f'{tg:.3f}', '-movflags', '+faststart', final)
    n, L = 1, []
    for c in cenas:
        for f in c['falas']: L.append(f"{n}\n{srt(c['t']+f['t'])} --> {srt(c['t']+f['t']+f['dur'])}\n{f['texto']}\n"); n += 1
    open(os.path.join(pasta, nome + '.srt'), 'w', encoding='utf-8').write('\n'.join(L))
    json.dump({'agente': P['agente'], 'versao': P['versao'], 'video': nome + '.mp4', 'voz': VZ['nome'], 'velocidade': VZ['velocidade'], 'dur': tg, 'cenas': cenas}, open(os.path.join(pasta, 'manifesto.json'), 'w', encoding='utf-8'), ensure_ascii=False, indent=1)
    print('FINAL', final, f'{tg:.1f}s'); return final

if __name__ == '__main__': main(sys.argv[1], sys.argv[2])
