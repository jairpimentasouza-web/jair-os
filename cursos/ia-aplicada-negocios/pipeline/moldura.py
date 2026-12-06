"""Moldura das cenas de tela real (padrão do curso, inspirado na apresentação de referência):
fundo em degradê azul-marinho → verde-petróleo, selo no topo (chip + título da cena), marca do curso no canto
e uma janela arredondada com sombra, com um "furo" transparente onde entra a gravação real.
Uso: python3 moldura.py saida.png "CHIP" "Título da cena"
Geometria da janela (usada também pelo compor.py): x=192, y=104, 1536x864, raio 22.
"""
import sys
from PIL import Image, ImageDraw, ImageFilter, ImageFont

W, H = 1920, 1080
X, Y, WW, WH, RAIO = 192, 104, 1536, 864, 22
F = "/usr/share/fonts/opentype/inter/Inter-{}.otf"

def degrade():
    a, b = (13, 27, 52), (11, 92, 96)  # azul-marinho -> verde-petróleo
    im = Image.new("RGB", (W, H))
    px = im.load()
    for y in range(H):
        for x in range(0, W, 1):
            t = min(1.0, max(0.0, (x / W) * 0.55 + (y / H) * 0.45))
            px[x, y] = tuple(int(a[i] + (b[i] - a[i]) * t) for i in range(3))
    return im

def moldura(saida, chip, titulo):
    im = degrade().convert("RGBA")
    # sombra da janela
    sh = Image.new("RGBA", (W, H), (0, 0, 0, 0))
    ImageDraw.Draw(sh).rounded_rectangle([X, Y + 14, X + WW, Y + WH + 14], RAIO, fill=(0, 0, 0, 150))
    im = Image.alpha_composite(im, sh.filter(ImageFilter.GaussianBlur(26)))
    d = ImageDraw.Draw(im)
    # chip + título
    fc = ImageFont.truetype(F.format("Bold"), 30); ft = ImageFont.truetype(F.format("Bold"), 40)
    cw = d.textlength(chip, font=fc)
    d.rounded_rectangle([X, 26, X + cw + 44, 80], 27, fill=(231, 111, 81, 255))
    d.text((X + 22, 34), chip, font=fc, fill=(255, 255, 255, 255))
    d.text((X + cw + 72, 29), titulo, font=ft, fill=(255, 255, 255, 255))
    # marca do curso no canto
    fm = ImageFont.truetype(F.format("ExtraBold"), 26)
    d.ellipse([W - 118, 22, W - 58, 82], fill=(255, 255, 255, 255))
    d.text((W - 88, 52), "IA", font=fm, fill=(15, 139, 141, 255), anchor="mm")
    # furo transparente com cantos arredondados
    furo = Image.new("L", (W, H), 255)
    ImageDraw.Draw(furo).rounded_rectangle([X, Y, X + WW - 1, Y + WH - 1], RAIO, fill=0)
    im.putalpha(Image.composite(im.getchannel("A"), Image.new("L", (W, H), 0), furo))
    im.save(saida)

if __name__ == "__main__":
    moldura(sys.argv[1], sys.argv[2], sys.argv[3])
