# medir.py folha.png "164:abertura,decisao,responsavel" "165:formula,..." : linhas de texto (y0,y1,x0,x1) em px do print
import sys
from PIL import Image
import numpy as np
im=np.array(Image.open(sys.argv[1]).convert('L')).astype(int)
names=[]
for a in sys.argv[2:]:
    p,l=a.split(':'); names+=[p+'_inicio']+[f'{p}_{x}{s}' for x in l.split(',') for s in('_pedido','_enviado','','_fim')]
for i,n in enumerate(names):
    if n.endswith(('inicio','pedido','enviado')): continue
    y0=(i//2)*284+16;x0=(i%2)*683
    d=im[y0+48:y0+215,x0+120:x0+560]<150; out=[];s=None
    for y,r in enumerate(list(d.sum(1)>0)+[False]):
        if r and s is None:s=y
        if not r and s is not None:
            xs=np.where(d[s:y].any(0))[0]
            if y-s>=4: out.append(((s+48)*2,(y+48)*2,int(xs[0]+120)*2,int(xs[-1]+120)*2))
            s=None
    print(n,out)
