"""Tarja do padrão Tutor de Tela v1.0: contorno + seta + cartão com símbolo, nome e função, num lugar livre perto do alvo."""
import math, os
import numpy as np
from PIL import Image, ImageDraw, ImageFilter, ImageFont
AQUI = os.path.dirname(os.path.abspath(__file__)); SIMB = os.path.join(AQUI, 'simbolos')
def simbolos(): return sorted(f[:-4] for f in os.listdir(SIMB) if f.endswith('.png'))
def fonte(px, negrito=False):
    for n in (['segoeuib.ttf', '/usr/share/fonts/opentype/inter/Inter-Bold.otf', 'DejaVuSans-Bold.ttf'] if negrito else ['segoeui.ttf', '/usr/share/fonts/opentype/inter/Inter-Regular.otf', 'DejaVuSans.ttf']):
        try: return ImageFont.truetype(n, px)
        except OSError: pass
    raise RuntimeError('nenhuma fonte encontrada')

def cartao(simbolo, nome, funcao):
    k = 2; fn, ff = fonte(34 * k, True), fonte(28 * k); linhas, at = [], ''
    for p in funcao.split():
        if at and ff.getlength(at + ' ' + p) > 516 * k: linhas.append(at); at = p
        else: at = (at + ' ' + p).strip()
    linhas.append(at)
    w = round(76 + 20 + max(fn.getlength(nome), *(ff.getlength(l) for l in linhas)) / k + 24); h = 12 + 39 + 3 + 34 * len(linhas) + 13; m = 16
    masc = Image.new('L', ((w + 2 * m) * k, (h + 2 * m) * k)); ImageDraw.Draw(masc).rounded_rectangle([m * k, m * k, (m + w) * k - 1, (m + h) * k - 1], radius=14 * k, fill=255)
    im = Image.new('RGBA', masc.size); som = Image.new('L', masc.size); som.paste(masc, (0, 5 * k)); som = som.filter(ImageFilter.GaussianBlur(6 * k)).point(lambda v: v * 0.45)
    im.paste((16, 20, 24, 255), (0, 0), som); im.putalpha(som)
    corpo = Image.new('RGBA', masc.size, '#ffffff'); d = ImageDraw.Draw(corpo); d.rectangle([0, 0, (m + 76) * k, masc.size[1]], fill='#e5231b')
    s = Image.open(os.path.join(SIMB, simbolo + '.png')).convert('RGBA'); corpo.alpha_composite(s, ((m + 17) * k, round((m + h / 2) * k - 42)))
    d.text(((m + 96) * k, (m + 12 + 20) * k), nome, font=fn, fill='#101418', anchor='lm')
    for i, l in enumerate(linhas): d.text(((m + 96) * k, (m + 54 + 17 + 34 * i) * k), l, font=ff, fill='#101418', anchor='lm')
    corpo.putalpha(masc); im = Image.alpha_composite(im, corpo).resize((w + 2 * m, h + 2 * m), Image.LANCZOS)
    return im, w, h, m

def bordas(quadro):
    """mapa do que já está escrito na tela, para a tarja não cobrir texto"""
    g = np.asarray(quadro.convert('L'), np.float32); e = np.zeros_like(g)
    e[:, 1:] += np.abs(np.diff(g, axis=1)); e[1:] += np.abs(np.diff(g, axis=0)); return e
def _cruza(a, b): return max(0, min(a[2], b[2]) - max(a[0], b[0])) * max(0, min(a[3], b[3]) - max(a[1], b[1]))
def posicionar(alvo, w, h, det, SY, SW, SH):
    x0, y0, x1, y1 = alvo; cx, cy = (x0 + x1) / 2, (y0 + y1) / 2; lim = (16, SY + 12, SW - 16, SY + SH - 12); melhor = None
    def nota(r, dist): return det[int(r[1] - SY):int(r[3] - SY), int(r[0]):int(r[2])].mean() * 1.6 + dist * 0.05
    for dist in (64, 100, 150, 210, 290):
        for x, y in ([(x1 + dist, cy + k * h - h / 2) for k in (-1, -.5, 0, .5, 1)] + [(x0 - dist - w, cy + k * h - h / 2) for k in (-1, -.5, 0, .5, 1)]
                     + [(cx + k * w - w / 2, y1 + dist) for k in (-1, -.5, -.25, 0, .25, .5, 1)] + [(cx + k * w - w / 2, y0 - dist - h) for k in (-1, -.5, -.25, 0, .25, .5, 1)]):
            r = (x, y, x + w, y + h)
            if r[0] < lim[0] or r[1] < lim[1] or r[2] > lim[2] or r[3] > lim[3] or _cruza(r, (x0 - 14, y0 - 14, x1 + 14, y1 + 14)): continue
            n = nota(r, dist)
            if melhor is None or n < melhor[0]: melhor = (n, r)
    if not melhor: raise SystemExit(f'TARJA SEM ESPACO: alvo {[round(v) for v in alvo]}; diminua a caixa do destaque')
    r = melhor[1]; ax = min(max(cx, r[0] + 20), r[2] - 20); ay = min(max(cy, r[1] + 20), r[3] - 20); bx = min(max(ax, x0 + 6), x1 - 6); by = min(max(ay, y0 + 6), y1 - 6)
    if r[1] >= y1: ay, by = r[1], y1
    elif r[3] <= y0: ay, by = r[3], y0
    elif r[0] >= x1: ax, bx = r[0], x1
    else: ax, bx = r[2], x0
    return r, (ax, ay, bx, by)

def desenhar(alvo, simbolo, nome, funcao, quadro, SY, SW, SH, saida):
    """alvo em px do vídeo 1920x1080; quadro = tela limpa (SW x SH) no instante do destaque"""
    im_c, w, h, m = cartao(simbolo, nome, funcao); r, (ax, ay, bx, by) = posicionar(alvo, w, h, bordas(quadro), SY, SW, SH)
    k = 2; im = Image.new('RGBA', (1920 * k, 1080 * k)); d = ImageDraw.Draw(im); x0, y0, x1, y1 = alvo
    d.rounded_rectangle([v * k for v in (x0 - 4, y0 - 4, x1 + 4, y1 + 4)], radius=16 * k, outline='#ffffff', width=13 * k)
    d.rounded_rectangle([v * k for v in alvo], radius=13 * k, outline='#e5231b', width=6 * k)
    L = math.hypot(bx - ax, by - ay) or 1; ux, uy = (bx - ax) / L, (by - ay) / L; bx -= ux * 9; by -= uy * 9
    for larg, cab, cor, f in ((20, 42, '#ffffff', 5), (10, 34, '#e5231b', 0)):
        fx, fy = bx + ux * f, by + uy * f; mx, my = fx - ux * cab, fy - uy * cab; s = cab * .6
        d.line([ax * k, ay * k, mx * k, my * k], fill=cor, width=larg * k)
        d.polygon([(fx * k, fy * k), ((mx - uy * s) * k, (my + ux * s) * k), ((mx + uy * s) * k, (my - ux * s) * k)], fill=cor)
    im = im.resize((1920, 1080), Image.LANCZOS); im.alpha_composite(im_c, (max(0, round(r[0]) - m), max(0, round(r[1]) - m))); im.save(saida)
    return [round(v) for v in r]
