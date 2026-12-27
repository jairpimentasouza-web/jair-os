"""Certifica a aula: mede o MP4 final e o roteiro contra o padrão. Uso:
  python certificar.py roteiro.json pasta                      -> certificado.json + folhas de conferência (sai com 1 se reprovar)
  python certificar.py roteiro.json pasta --revisao "texto"    -> registra que as folhas foram olhadas uma a uma
  python certificar.py roteiro.json pasta --aval "Jair"        -> SÓ depois de o Jair assistir e aprovar
"""
import datetime, difflib, hashlib, json, os, re, subprocess, sys
from concurrent.futures import ThreadPoolExecutor
import numpy as np
from PIL import Image, ImageDraw
from montar import P, VD, VZ, DS, TJ, SY, SH, FFMPEG, ff, norm, fonte, voz_da_aula
CT, TOM, W, H = P['certificacao'], P['tom'], VD['largura'], VD['altura']
FFPROBE = os.environ.get('FFPROBE', re.sub(r'ffmpeg(\.exe)?$', r'ffprobe\1', FFMPEG))
NUM = set('zero dois duas três quatro cinco seis sete oito nove dez onze doze treze quatorze catorze quinze dezesseis dezessete dezoito dezenove vinte trinta quarenta cinquenta sessenta setenta oitenta noventa cem cento duzentos trezentos quinhentos mil milhão milhões'.split())
UI = re.compile(r'\b(botão|botões|ícone|ícones|menu|campo|barra|aba|caixa|engrenagem|setinha)\b', re.I)

def sha(p): return hashlib.sha256(open(p, 'rb').read()).hexdigest()
def quadros(v, t, n=1, crop=None):
    cw, ch = (crop[2], crop[3]) if crop else (W, H)
    r = subprocess.run([FFMPEG, '-loglevel', 'error', '-ss', f'{max(0, t):.4f}', '-i', v, '-frames:v', str(n), *(['-vf', 'crop=%d:%d:%d:%d' % (cw, ch, crop[0], crop[1])] if crop else []), '-f', 'rawvideo', '-pix_fmt', 'rgb24', 'pipe:1'], capture_output=True).stdout
    return np.frombuffer(r[:len(r) // (cw * ch * 3) * cw * ch * 3], np.uint8).reshape(-1, ch, cw, 3).astype(int)
def contorno(q, a):  # fração do perímetro do alvo que está vermelha
    x0, y0, x1, y1 = a; pts = []
    for x in np.linspace(x0 + 16, x1 - 16, 40): pts += [(x, y0 + 3), (x, y1 - 3)]
    for y in np.linspace(y0 + 16, y1 - 16, 24): pts += [(x0 + 3, y), (x1 - 3, y)]
    p = np.array([q[min(H - 1, max(0, int(y))), min(W - 1, max(0, int(x)))] for x, y in pts])
    return float(((p[:, 0] > 165) & (p[:, 1] < 110) & (p[:, 2] < 110)).mean())
def ouvir(v):
    from faster_whisper import WhisperModel
    som = np.frombuffer(subprocess.run([FFMPEG, '-loglevel', 'error', '-i', v, '-ar', '16000', '-ac', '1', '-f', 's16le', 'pipe:1'], capture_output=True).stdout, np.int16).astype(np.float32) / 32768
    s, _ = WhisperModel('small', device='cpu', compute_type='int8', cpu_threads=4).transcribe(som, language='pt', word_timestamps=True, beam_size=2)
    return [(w.word, w.start) for x in s for w in x.words]
def fala_norm(t):
    from num2words import num2words
    t = re.sub(r'\bx[²2]', 'x ao quadrado', t.lower()).replace('ípsilon', 'y'); t = re.sub(r'\bxis\b', 'x', t); t = re.sub(r'\befe\b', 'f', t)  # letra e nome da letra são a mesma fala
    return [norm(x) for x in re.sub(r'\d+', lambda m: ' ' + num2words(int(m.group()), lang='pt_BR') + ' ', t.lower()).replace('-', ' ').split() if norm(x)]

def certificar(arq, pasta, com_fala=True):
    R = json.load(open(arq, encoding='utf-8')); G = json.load(open(os.path.join(pasta, 'gravacao.json'), encoding='utf-8')); M = json.load(open(os.path.join(pasta, 'manifesto.json'), encoding='utf-8'))
    v = os.path.join(pasta, M['video']); res = []
    voz_da_aula(R)
    def g(cod, nome, falhas, medida=''): res.append({'codigo': cod, 'criterio': nome, 'ok': not falhas, 'medida': medida, 'falhas': list(falhas)[:12]})
    falas = [(i, c, f) for i, c in enumerate(R['cenas']) for f in c['falas']]; ds = [(c, d) for c in M['cenas'] for d in c['destaques']]
    pool = ThreadPoolExecutor(3); whisper = pool.submit(ouvir, v) if com_fala else None
    # --- A: arquivo
    j = json.loads(subprocess.run([FFPROBE, '-v', 'error', '-show_streams', '-of', 'json', v], capture_output=True, text=True).stdout)['streams']
    vs = next((s for s in j if s['codec_type'] == 'video'), {}); au = next((s for s in j if s['codec_type'] == 'audio'), {})
    esp = {'width': W, 'height': H, 'codec_name': 'h264', 'pix_fmt': 'yuv420p', 'avg_frame_rate': f'{VD["fps"]}/1'}
    g('A1', '1920x1080, 30 fps, H.264, com áudio', [f'{k}={vs.get(k)}' for k, e in esp.items() if vs.get(k) != e] + ([] if au else ['sem áudio']))
    dif = abs(float(vs.get('duration', 0)) - float(au.get('duration', 0))); g('A2', 'imagem e voz com a mesma duração', [f'diferença {dif:.2f}s'] if dif > 0.15 else [], f'{dif:.2f}s')
    log = subprocess.run([FFMPEG, '-hide_banner', '-i', v, '-vf', 'scale=480:270,blackdetect=d=0.1:pix_th=0.02:pic_th=0.99', '-af', f"silencedetect=n=-45dB:d={VZ['max_silencio']},ebur128=peak=true", '-f', 'null', '-'], capture_output=True, text=True, errors='ignore').stderr
    g('A3', 'sem tela preta', re.findall(r'black_start:\S+', log))
    fim = log[log.rfind('Summary:'):]; i_ = float((re.findall(r'I:\s+(-?[\d.]+|-inf) LUFS', fim) or ['-99'])[0]); pk = float((re.findall(r'Peak:\s+(-?[\d.]+|-inf)', fim) or ['0'])[0])
    g('A4', 'volume padrão (−16 ±1 LUFS, pico até −1 dB)', ([f'{i_} LUFS'] if abs(i_ - VZ['lufs']) > 1 else []) + ([f'pico {pk} dB'] if pk > VZ['pico_max_db'] else []), f'{i_} LUFS, pico {pk} dB')
    g('A5', f"nenhum silêncio acima de {VZ['max_silencio']:.0f}s", re.findall(r'silence_duration: [\d.]+', log))
    # --- V: voz e ritmo
    g('V1', 'voz e velocidade do padrão', [M['voz'], M['velocidade']] if (M['voz'], M['velocidade']) != (VZ['nome'], VZ['velocidade']) else [], f"{M['voz']} {M['velocidade']}")
    np_ = sum(f['palavras'] for c in M['cenas'] for f in c['falas']); ppm = np_ / M['dur'] * 60
    g('V2', 'ritmo calmo (palavras por minuto)', [f'{ppm:.0f}'] if not VZ['ppm_min'] <= ppm <= VZ['ppm_max'] else [], f'{ppm:.0f}')
    g('V3', f"frases de até {VZ['max_palavras_frase']} palavras", [f['texto'] for _, _, f in falas if len(f['texto'].split()) > VZ['max_palavras_frase']])
    # --- D: destaques e tarjas (medidos no vídeo final)
    ruins, atraso, medidas, trocado = [], [], [], []
    def mede(cd):
        c, d = cd; meio = c['t'] + (d['a'] + d['z']) / 2; q = quadros(v, meio)[0]; fr = contorno(q, d['alvo'])
        x0 = max(0, int(d['alvo'][0]) - 2) // 2 * 2; y0 = max(0, int(d['alvo'][1]) - 2) // 2 * 2; lw = min(W - x0, (int(d['alvo'][2]) - x0 + 5) // 2 * 2); lh = min(H - y0, (int(d['alvo'][3]) - y0 + 5) // 2 * 2)  # par: yuv420
        t0 = c['t'] + d['palavra_t'] - 0.6; k0 = int(t0 * 30); s = quadros(v, k0 / 30 + 0.001, 48, (x0, y0, lw, lh)); on = None
        a2 = [d['alvo'][0] - x0, d['alvo'][1] - y0, d['alvo'][2] - x0, d['alvo'][3] - y0]
        for n, qq in enumerate(s):
            pad = np.zeros((H, W, 3), int); pad[:lh, :lw] = qq
            if contorno(pad, a2) >= CT['contorno_min']: on = (k0 + n) / 30 - c['t']; break
        r = d['tarja']; cart = q[int(r[1]) + 6:int(r[1]) + 10, int(r[0]) + 110:int(r[2]) - 20]; branca = float((cart.min(axis=2) > 235).mean())
        return d, fr, on, branca
    def seguro(cd):
        try: return mede(cd)
        except (IndexError, ValueError): return cd[1], 0.0, None, 0.0  # quadro fora do padrão conta como reprovado
    for d, fr, on, br in pool.map(seguro, ds) if ds else []:
        rot = f"cena {d['cena']} \"{d['palavra']}\""; medidas.append(fr)
        if fr < CT['contorno_min']: ruins.append(f'{rot}: contorno {fr:.0%}')
        if br < 0.9: ruins.append(f'{rot}: tarja não aparece')
        x = 9 if on is None else on - d['palavra_t']; atraso.append(x)
        if not -0.35 <= x <= DS['atraso_max']: trocado.append(f'{rot}: {"não apareceu" if on is None else f"{x:+.2f}s"}')
    g('D1', 'contorno e tarja visíveis no vídeo', ruins, f'{len(ds)} destaques, contorno mínimo {min(medidas or [0]):.0%}')
    g('D2', 'destaque entra na hora da palavra', trocado, f'atraso máximo {max(atraso or [9]):+.2f}s')
    f3 = []
    for c, d in ds:
        rot = f"\"{d['nome']}\""; dur = d['z'] - d['a']; r, a = d['tarja'], d['alvo']
        if dur < DS['duracao_min']: f3.append(f'{rot}: só {dur:.1f}s na tela')
        if len(d['nome'].split()) > TJ['max_palavras_nome'] or len(d['funcao'].split()) > TJ['max_palavras_funcao']: f3.append(f'{rot}: texto longo')
        if r[0] < 8 or r[1] < SY or r[2] > W - 8 or r[3] > SY + SH: f3.append(f'{rot}: fora da tela')
        if d['seta'] and max(0, min(r[2], a[2]) - max(r[0], a[0])) * max(0, min(r[3], a[3]) - max(r[1], a[1])): f3.append(f'{rot}: cobre o alvo')
        if not d['visivel']: f3.append(f'{rot}: alvo estava coberto na página')
    g('D3', 'tarja curta, legível, sem cobrir o alvo', f3)
    fz = []; nz = [cd for cd in ds if (cd[1].get('camera') or [1])[0] > 1]; minimo, pior = 1.0, 0
    for c, d in nz:  # o que está dentro do contorno tem de ser o mesmo trecho da página gravada
        z, a, b = d['camera']; r = [int(x) + s for x, s in zip(d['alvo'], (10, 10, -10, -10))]; qs = quadros(v, c['t'] + (d['a'] + d['z']) / 2)
        if not len(qs): fz.append(f"cena {d['cena']}: quadro fora do padrão"); continue
        crop = qs[0][r[1]:r[3], r[0]:r[2]].mean(axis=2)
        im = Image.open(os.path.join(pasta, 'montagem', f"parado{d['cena']:02d}.png")).convert('L'); cx = lambda x, y: ((x - W / 2) / z + a, (y - SY - SH / 2) / z + b)
        def igual(dx, dy): ref = np.asarray(im.resize((r[2] - r[0], r[3] - r[1]), Image.BICUBIC, (*cx(r[0] + dx, r[1] + dy), *cx(r[2] + dx, r[3] + dy))), float); return float(np.corrcoef(crop.ravel(), ref.ravel())[0, 1]) if crop.std() > 2 and ref.std() > 2 else 0.9
        k, desvio = max(((igual(dx, dy), max(abs(dx), abs(dy))) for dx in range(-6, 7) for dy in range(-6, 7)), key=lambda x: (round(x[0], 3), -x[1])); minimo, pior = min(minimo, k), max(pior, desvio)
        if k < CT['alinhamento_min'] or desvio > 3: fz.append(f"cena {d['cena']} \"{d['palavra']}\": semelhança {k:.2f}, desvio {desvio} px")
    g('D7', 'com zoom, o contorno continua no lugar certo', fz, f'{len(nz)} destaques com zoom, desvio máximo {pior} px, semelhança mínima {minimo:.2f}')
    g('D4', 'tudo que é citado recebe tarja', [f['texto'] for _, _, f in falas if UI.search(f['texto']) and not f.get('destaque') and not f.get('sem_destaque')])
    g('D5', f"mínimo de {CT['min_destaques']} destaques", [len(ds)] if len(ds) < CT['min_destaques'] else [], str(len(ds)))
    # --- C: conteúdo; T: tom
    g('C1', 'todo número falado foi conferido', [f['texto'] for _, _, f in falas if (re.search(r'\d', f['texto']) or NUM & set(re.findall(r'\w+', f['texto'].lower()))) and not f.get('conferido')])
    pap = [c.get('papel') for c in R['cenas']]; g('C2', 'gancho no início, desafio e despedida no fim', [x for x, ok in (('gancho', pap[0] == 'gancho'), ('desafio', 'desafio' in pap), ('despedida', pap[-1] == 'despedida')) if not ok])
    g('C3', f"pelo menos {CT['min_blocos']} blocos", [len(R['blocos'])] if len({c['bloco'] for c in R['cenas']}) < CT['min_blocos'] else [])
    dig = lambda c: any('digitar' in a for a in c.get('acoes', []))
    g('C4', 'o que foi digitado deu o resultado prometido (prova lida na página)', [f'cena {i}: digita e não tem "verificar"' for i, c in enumerate(R['cenas']) if dig(c) and not c.get('verificar')] + [f"cena {i}: {x['prova']}" for i, c in enumerate(G['cenas']) for x in c.get('provas', []) if not x['ok']], f"{sum(len(c.get('provas', [])) for c in G['cenas'])} provas")
    f4 = [f'bloco {b} sem leveza' for b in {c['bloco'] for c in R['cenas']} if sum(1 for _, c, f in falas if c['bloco'] == b and f.get('leve')) < TOM['leve_min_por_bloco']]
    frac = sum(1 for *_, f in falas if f.get('leve')) / len(falas); seq = m = 0
    for *_, f in falas: seq = 0 if f.get('leve') else seq + 1; m = max(m, seq)
    if frac > TOM['leve_max_fracao']: f4.append(f'{frac:.0%} de piada: está sobrando')
    if m > TOM['max_falas_sem_leveza']: f4.append(f'{m} falas seguidas sem leveza')
    g('T1', 'humor bem distribuído, sem tomar o lugar do conteúdo', f4, f'{frac:.0%} das falas')
    tudo = ' '.join(f['texto'].lower() for *_, f in falas); g('T2', 'nenhuma piada que diminua alguém', [x for x in TOM['proibido'] if x in tudo])
    # --- P: privacidade
    g('P1', 'nenhum dado pessoal visível na página gravada', [f"cena {a['cena']}: {a['achado']}" for a in G['privacidade']])
    g('S1', 'legenda .srt com todas as falas', [] if os.path.exists(v[:-4] + '.srt') and open(v[:-4] + '.srt', encoding='utf-8').read().count('-->') == len(falas) else ['srt incompleta'])
    if whisper:
        ouv = whisper.result(); A = [x for *_, f in falas for x in fala_norm(f['texto'])]; pares = [(x, t) for w, t in ouv for x in fala_norm(w)]; B = [x for x, _ in pares]
        mt = difflib.SequenceMatcher(None, A, B, autojunk=False).get_matching_blocks(); ac = sum(b.size for b in mt) / max(1, len(A))
        dif = [f"{' '.join(A[a:b])} => {' '.join(B[c:d])}" for t, a, b, c, d in difflib.SequenceMatcher(None, A, B, autojunk=False).get_opcodes() if t != 'equal']
        g('V4', 'fala compreensível (transcrição independente)', [f'{ac:.1%}'] + dif if ac < CT['fala_min'] else [], f'{ac:.1%}'); res[-1]['diferencas'] = dif
        mapa = {b.a + k: pares[b.b + k][1] for b in mt for k in range(b.size)}; n, fora, vistos = 0, [], 0
        for c, rc in zip(M['cenas'], R['cenas']):
            for k, f in enumerate(rc['falas']):
                toks = fala_norm(f['texto'])
                for d in c['destaques']:
                    alvo = norm(d['palavra'].split()[0])
                    if d['fala'] == k and alvo in toks and n + toks.index(alvo) in mapa:
                        vistos += 1; x = c['t'] + d['a'] - mapa[n + toks.index(alvo)]
                        if abs(x) > CT['sincronia_voz_max']: fora.append(f"\"{d['palavra']}\": {x:+.2f}s")
                n += len(toks)
        g('D6', 'tarja sincronizada com a voz ouvida', fora or ([] if vistos >= len(ds) * .6 else [f'só {vistos}/{len(ds)} palavras reconhecidas']), f'{vistos}/{len(ds)} conferidas pelo áudio')
    ok = all(r['ok'] for r in res)
    return {'agente': P['agente'], 'versao': P['versao'], 'aula': R.get('titulo', R['tema']), 'video': M['video'], 'sha256': sha(v), 'duracao_s': round(M['dur'], 1), 'data': datetime.datetime.now().isoformat(timespec='seconds'), 'tecnico': 'APROVADO' if ok else 'REPROVADO', 'criterios': res, 'revisao_visual': None, 'aval_humano': None, 'situacao': 'aguardando revisão visual' if ok else 'reprovado'}

def folhas(pasta):
    M = json.load(open(os.path.join(pasta, 'manifesto.json'), encoding='utf-8')); v = os.path.join(pasta, M['video'])
    ff('-i', v, '-vf', 'fps=1/2,scale=384:216,tile=5x8', '-q:v', 4, os.path.join(pasta, 'folha_geral_%02d.jpg'))
    ims = [(Image.fromarray(quadros(v, c['t'] + (d['a'] + d['z']) / 2)[0].astype(np.uint8)).resize((960, 540)), d['palavra']) for c in M['cenas'] for d in c['destaques']]
    for s in range(0, len(ims), 8):
        L = ims[s:s + 8]; f = Image.new('RGB', (1924, 544 * ((len(L) + 1) // 2)))
        for i, (im, p) in enumerate(L): ImageDraw.Draw(im).text((700, 30), f'{s+i} "{p}"', fill='#7f7', font=fonte(24)); f.paste(im, ((i % 2) * 964, (i // 2) * 544))
        f.save(os.path.join(pasta, f'folha_tarjas_{s//8}.jpg'), quality=88)

if __name__ == '__main__':
    arq, pasta = sys.argv[1:3]; cj = os.path.join(pasta, 'certificado.json')
    if len(sys.argv) > 4:
        c = json.load(open(cj, encoding='utf-8')); hoje = datetime.date.today().isoformat()
        if sha(os.path.join(pasta, c['video'])) != c['sha256']: raise SystemExit('o vídeo mudou depois da certificação: certifique de novo')
        if c['tecnico'] != 'APROVADO': raise SystemExit('reprovado na prova técnica: corrija antes')
        if sys.argv[3] == '--revisao': c['revisao_visual'] = {'data': hoje, 'nota': sys.argv[4]}; c['situacao'] = 'aguardando aval do Jair'
        elif sys.argv[3] == '--aval':
            if not c['revisao_visual']: raise SystemExit('falta a revisão visual')
            c['aval_humano'] = {'data': hoje, 'por': sys.argv[4]}; c['situacao'] = 'CERTIFICADO'
    else: c = certificar(arq, pasta); folhas(pasta)
    json.dump(c, open(cj, 'w', encoding='utf-8'), ensure_ascii=False, indent=1)
    for r in c['criterios']: print(('ok   ' if r['ok'] else 'FALHA'), r['codigo'], r['criterio'], '|', r['medida'], *(['\n      ' + str(x) for x in r['falhas']]))
    print('TÉCNICO:', c['tecnico'], '| SITUAÇÃO:', c['situacao']); sys.exit(c['tecnico'] != 'APROVADO')
