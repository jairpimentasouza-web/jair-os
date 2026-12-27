"""Turmas sorteadas e casos de erro, recalculados no LibreOffice e conferidos por uma conta feita fora da planilha. Uso: python testar.py PASTA_TEMP [QUANTAS]"""
import sys,os,random,subprocess,math
sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
from concurrent.futures import ThreadPoolExecutor
from fractions import Fraction as Fr
from openpyxl import load_workbook
from gerar import gera,RG,EX,N,SN,SF
T=sys.argv[1];Q=int(sys.argv[2]) if len(sys.argv)>2 else 40;[os.makedirs(f'{T}/{d}',exist_ok=True) for d in('in','out')]
num=lambda v:isinstance(v,(int,float));fr=lambda v:Fr(str(v))
def espera(rg,dados):
    au=[x or 0 for x in rg['aulas']];prev=rg['prev'];okp=num(prev) and prev>0 and prev>=sum(au)
    lim=math.floor(prev*(1-fr(rg['fmin']))) if okp else None;avi=prev*(1-fr(rg['fmin']))*fr(rg['parc']) if okp else None
    cods=[str(d[0]).lower() for d in dados if d[0]];R=[]
    for c,n,f in dados:
        o=dict(A=c,J=None,L=None,M=None,N=None)
        if not c:o['O']='Falta o código' if any(v is not None for v in(*n,*f)) else None;o['P']=None;o['un']=o['uf']=0;R.append(o);continue
        dup=cods.count(str(c).lower())>1;ruim=any(v is not None and (not num(v) or v<0 or v>10 or i>=rg['np']) for i,v in enumerate(n))
        o['un']=0 if dup or ruim else 1;g=[fr(v) for v in n if v is not None] if o['un'] else []
        if g:o['J']=sum(g)/len(g);d=g[-1]-g[-2] if len(g)>1 else 0;m=fr(rg['mud']);k='Subiu' if len(g)>1 and d>=m else 'Caiu' if len(g)>1 and -d>=m else ''
        o['O']='Código repetido' if dup else 'Conferir nota' if ruim else 'Sem notas' if not g else ({'Caiu':'Abaixo e caindo','Subiu':'Abaixo, mas subindo'}.get(k,'Abaixo da média') if round(o['J'],6)<fr(rg['media']) else 'Caiu' if k=='Caiu' else 'Em dia')
        fr_=any(v is not None and (not num(v) or v<0 or v!=int(v) or v>au[i] or i>=rg['np']) for i,v in enumerate(f));o['uf']=0 if fr_ else 1
        l=[(v,au[i]) for i,v in enumerate(f) if v is not None] if not fr_ else []
        if fr_:o['P']='Conferir faltas'
        elif not l:o['P']='Sem faltas lançadas'
        else:
            s=sum(v for v,_ in l);b=sum(x for _,x in l);o['L']=s;o['M']=1-Fr(int(s),b) if b else None;o['N']=max(0,lim-s) if okp else None
            o['P']='Passou do limite' if okp and s>lim else 'Avisar a direção' if okp and s>avi else 'Olhar de perto' if b and o['M']<fr(rg['fmin']) else 'Em dia'
        R.append(o)
    pr=lambda o:100 if o['O'] in('Falta o código','Código repetido','Conferir nota') or o['P']=='Conferir faltas' else {'Passou do limite':40,'Avisar a direção':30,'Olhar de perto':10}.get(o['P'],0)+{'Abaixo e caindo':20,'Abaixo da média':12,'Abaixo, mas subindo':8,'Caiu':6}.get(o['O'],0)
    fila=[o for o in sorted(R,key=lambda o:-pr(o)) if pr(o)>0]
    per=[]
    for i in range(4):
        n=[fr(d[1][i]) for d,o in zip(dados,R) if o['un'] and d[1][i] is not None];f=[d[2][i] for d,o in zip(dados,R) if o['uf'] and d[2][i] is not None]
        per.append((sum(n)/len(n) if n else None,sum(x<fr(rg['media']) for x in n) if n else None,1-Fr(int(sum(f)),len(f)*au[i]) if f and au[i] else None))
    return R,fila,per
C={}
def caso(k,rg,dados,alvo):gera(0,f'{T}/in/{k}.xlsx',rg,dados,alvo);C[k]=(rg,dados,alvo)
rnd=random.Random(7)
for k in range(Q):
    np=rnd.choice((2,3,4,4));feito=rnd.randint(1,np);au=tuple(rnd.randint(8,60) if i<feito else None for i in range(4));rg=dict(media=rnd.choice((5,6,6,7)),fmin=rnd.choice((.75,.75,.6)),parc=.3,mud=rnd.choice((1,.5,2)),np=np,prev=int(sum(x or 0 for x in au)*rnd.choice((1,1.3,2,3))),aulas=au)
    dd=[];base=[f'{rnd.choice("ABC")}{i:02d}' for i in range(1,rnd.choice((3,12,30,45))+1)]
    for c in base:
        sujo=rnd.random()<.08;n=[(rnd.randint(0,20)/2 if rnd.random()<.6 else rnd.randint(0,100)/10) if i<feito and rnd.random()<.93 else None for i in range(4)];f=[min(au[i],int(rnd.expovariate(1/(au[i]*rnd.choice((.03,.08,.3)))))) if i<feito and rnd.random()<.95 else None for i in range(4)]
        if sujo:
            j=rnd.randint(0,3);t=rnd.randint(0,5)
            if t==0:n[j]=11
            elif t==1:n[j]='F'
            elif t==2:f[j]=(au[j] or 0)+3
            elif t==3:f[j]=1.5
            elif t==4:c=None
            else:c=base[0]
        dd.append((c,tuple(n),tuple(f)))
    caso(f't{k}',rg,dd,rnd.choice([d[0] for d in dd if d[0]]))
caso('exemplo',RG,EX,'A03');caso('vazia',{**RG,'prev':None,'aulas':(None,)*4},[],None);caso('semprev',{**RG,'prev':None},EX,'A04');caso('prevmenor',{**RG,'prev':100},EX,'A04');caso('naoexiste',RG,EX,'Z99')
caso('limite',{**RG,'prev':160},[('L1',(6,6,None,None),(20,20,0,None)),('L2',(6,6,None,None),(20,21,0,None)),('L3',(6,5.9,None,None),(6,6,0,None)),('L4',(6,6.1,None,None),(6,7,0,None)),('L5',(5.99,6,None,None),(0,0,0,None))],'L4')
fs=[f'{T}/in/{k}.xlsx' for k in C]
def conv(i):subprocess.run(['soffice',f'-env:UserInstallation=file://{T}/perfil{i}','--headless','--convert-to','xlsx','--outdir',T+'/out',*fs[i::4]],check=True,capture_output=True)
with ThreadPoolExecutor(4) as e:list(e.map(conv,range(4)))
ruim=nc=0
def ig(k,o,q,onde):
    global ruim,nc;nc+=1;o=None if o=='' else o
    if not (o==q if q is None or isinstance(q,str) else num(o) and abs(o-float(q))<1e-5):
        ruim+=1
        if ruim<20:print('FALHA',k,onde,repr(o),'esperado',q if q is None or isinstance(q,str) else float(q))
for k,(rg,dd,alvo) in C.items():
    wb=load_workbook(f'{T}/out/{k}.xlsx',data_only=True);d,p,a=wb['Dados'],wb['Painel'],wb['Aluno'];R,fila,per=espera(rg,dd)
    for w in wb:
        for l in w.iter_rows():
            for c in l:
                if isinstance(c.value,str) and c.value.startswith(('#','Err:')):ig(k,c.value,None,w.title+c.coordinate)
    for i,o in enumerate(R):
        for c in 'JLMNOP':ig(k,d[f'{c}{i+2}'].value,o[c],f'Dados {c}{i+2}')
    for i in range(N):
        o=fila[i] if i<len(fila) else None
        for c,x in zip('ABCDEF','AOPJMN'):ig(k,p[f'{c}{31+i}'].value,(o[x] or ('sem código' if x=='A' else None)) if o and not num(o[x]) and not isinstance(o[x],Fr) else o[x] if o else None,f'Painel {c}{31+i}')
    for i,(m,b,f) in enumerate(per):ig(k,p[f'B{8+i}'].value,m,f'per B{i}');ig(k,p[f'C{8+i}'].value,b,f'per C{i}');ig(k,p[f'D{8+i}'].value,f,f'per D{i}')
    js=[o['J'] for o in R if o['J'] is not None];ms=[o['M'] for o in R if o['M'] is not None]
    for c,q in zip('ABCDEF',(sum(1 for x in dd if x[0]),sum(js)/len(js) if js else None,sum(ms)/len(ms) if ms else None,sum((o['O'] or '').startswith('Abaixo') for o in R),sum(o['P'] in('Avisar a direção','Passou do limite') for o in R),len(fila))):ig(k,p[f'{c}4'].value,q,'topo '+c)
    al=[(x,o) for x,o in zip(dd,R) if x[0] and alvo and x[0]==alvo]
    if len(al)==1:
        x,o=al[0]
        for i in range(4):
            ig(k,a[f'B{6+i}'].value,x[1][i] if o['un'] else None,f'Aluno B{i}');ig(k,a[f'D{6+i}'].value,x[2][i] if o['uf'] else None,f'Aluno D{i}')
        ig(k,a['B29'].value,SN[o['O']][1],'Aluno nota');ig(k,a['B30'].value,SF[o['P']][1],'Aluno faltas')
    else:ig(k,a['B29'].value,None,'Aluno vazio')
print(len(C),'turmas,',nc,'conferências,',ruim,'falhas')
