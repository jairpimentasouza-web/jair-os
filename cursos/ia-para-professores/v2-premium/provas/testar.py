"""Confere o gerador no LibreOffice: provas sorteadas, regras de montagem, banco e correção. Uso: python testar.py PASTA_TEMP [quantas]"""
import sys,os,subprocess,random,re
sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
from concurrent.futures import ThreadPoolExecutor
from openpyxl import load_workbook
import gerar;from questoes import Q,confere
confere();T=sys.argv[1];K=int(sys.argv[2]) if len(sys.argv)>2 else 60
for d in('in','out'):
    os.makedirs(f'{T}/{d}',exist_ok=True);[os.remove(f'{T}/{d}/{f}') for f in os.listdir(f'{T}/{d}')]
gerar.gera(0,T+'/base.xlsx');gerar.gera(1,T+'/in/exemplo.xlsx')
R=random.Random(5);casos={}
def grava(nome,banco,regras,seed,vale=None,muda={}):
    wb=load_workbook(T+'/base.xlsx');b,m=wb['Banco'],wb['Montar']
    for i,q in enumerate(banco):
        for j,v in enumerate(q):b.cell(i+2,2+j,v)
        if len(q)==7:b.cell(i+2,9,'Sim')
    for i,g in enumerate(regras):
        for j,v in enumerate(g):m.cell(9+i,1+j,v)
    for i,v in enumerate(('Prova','Escola','Turma','Data')):m.cell(2+i,2,v)
    m['B6']=vale if vale is not None else round(sum((g[2] or 0)*(g[3] or 0) for g in regras),2);m['B7']=seed
    for (a,c),v in muda.items():wb[a][c]=v
    wb.save(f'{T}/in/{nome}.xlsx')
B0=[q[:7] for q in Q]
def grande(n):return [(R.choice(['Tema 1','Tema 2','Tema 3']),R.choice(['Fácil','Médio','Difícil']),f'Pergunta {i} çã?',f'certa {i}',f'x{i}',f'y{i}',f'z{i}') for i in range(n)]
for t in range(K):
    banco=B0 if t%3 else grande(R.choice([20,40,60]));livre=list(range(len(banco)));regras=[];tot=0
    ops=sorted({(q[0],q[1]) for q in banco});R.shuffle(ops)
    for a,n in ops[:R.randint(1,5)]:
        tem=[i for i in livre if banco[i][:2]==(a,n)];x=R.randint(1,len(tem))
        if tot+x>20:break
        regras.append((a,n,x,R.choice([.5,1,1.5,2,.25])));tot+=x
        # as que podem ter saído ficam fora da conta do Qualquer
        livre=[i for i in livre if banco[i][:2]!=(a,n)]
    if len(regras)<6 and tot<19 and livre:
        x=min(len(livre),20-tot,R.randint(1,6));regras.append(('Qualquer','Qualquer',x,1));tot+=x
    if tot<2:regras=[('Qualquer','Qualquer',2,1)]
    s=R.randint(1,999);grava(f's{t}',banco,regras,s);casos[f's{t}']=(banco,regras)
r1=[('Frações','Fácil',2,1),('Porcentagem','Médio',2,1)]
grava('max',grande(60),[('Qualquer','Qualquer',20,.5)],999);casos['max']=(None,None)
erros={'vazia':('Diga o que',[],{}),'semsorteio':('Escreva o número do sorteio',r1,{('Montar','B7'):None}),'sorteio0':('Sorteio',r1,{('Montar','B7'):0}),'sorteiotexto':('Escreva o número do sorteio',r1,{('Montar','B7'):'sete'}),'sorteio15':('Sorteio',r1,{('Montar','B7'):1.5}),
'muitas':('Arrume',[('Frações','Fácil',9,1)],{}),'semnivel':('Arrume',[('Frações',None,2,1)],{}),'semassunto':('Arrume',[(None,'Fácil',2,1)],{}),'sempontos':('Arrume',[('Frações','Fácil',2,None)],{}),'negativo':('Arrume',[('Frações','Fácil',2,-1)],{}),'meia':('Arrume',[('Frações','Fácil',1.5,1)],{}),'texto':('Arrume',[('Frações','Fácil',None,1)],{('Montar','C9'):'duas'}),'assuntoerrado':('Arrume',[('Fração','Fácil',2,1)],{}),
'uma':('No mínimo',[('Frações','Fácil',1,1)],{}),'demais':('No máximo',[('Qualquer','Qualquer',21,1)],{}),'soma':('A soma deu',r1,{('Montar','B6'):10}),'semvalor':('Escreva quanto',r1,{('Montar','B6'):None})}
for k,(m,g,mu) in erros.items():grava(k,B0,g,7,muda=mu)
q=B0[0]
bco={'dup':([(*q[:4],q[3],*q[5:])],'Alternativa repetida'),'dupesp':([(*q[:4],' '+q[3].upper()+' ',*q[5:])],'Alternativa repetida'),'falta':([(*q[:6],None)],'Falta preencher'),'nivel':([(q[0],'Fácill',*q[2:])],'Nível'),'ant':([(*q[:6],'Nenhuma das anteriores')],'Evite'),'rep':([q,q],'Pergunta repetida'),'zero':([(*q[:6],0)],'Pronta')}
for k,(b,_) in bco.items():grava('b'+k,b,r1,7)
grava('bsem',[q],r1,7,muda={('Banco','I2'):None});bco['sem']=(None,'Resolva e marque')
fs=[f'{T}/in/{f}' for f in sorted(os.listdir(T+'/in'))]
def conv(i,l):subprocess.run(['soffice',f'-env:UserInstallation=file://{T}/perfil{i}','--headless','--convert-to','xlsx','--outdir',T+'/out',*l[i::4]],check=True,capture_output=True)
def roda(l):
    with ThreadPoolExecutor(4) as e:list(e.map(lambda i:conv(i,l) if l[i::4] else 0,range(4)))
roda(fs);falhas=[];nc=0
def ok(c,k,*x):
    global nc;nc+=1
    if not c:falhas.append((k,*x))
def ab(k):return load_workbook(f'{T}/out/{k}.xlsx',data_only=True)
def semerro(w,k):
    for s in w:
        for l in s:
            for c in l:
                if isinstance(c.value,str) and re.match(r'#|Err:',c.value):falhas.append((k,s.title,c.coordinate,c.value));return
def le(w,v):
    s=w['Prova '+v];o=[]
    for p in range(20):
        r=6+6*p
        if not s.cell(r,1).value:break
        assert s.cell(r,1).value==f'{p+1}.';o.append((s.cell(r,2).value,[s.cell(r+1+j,2).value for j in range(4)]))
    return o
letras={'A':{x:0 for x in'ABCD'},'B':{x:0 for x in'ABCD'}};copia=[];cods=set();seg={}
for k,(banco,regras) in casos.items():
    w=ab(k);semerro(w,k);ok(w['Montar']['B17'].value.startswith('Pronta'),k,w['Montar']['B17'].value,regras);A,B=le(w,'A'),le(w,'B');g=w['Gabarito']
    wb=load_workbook(f'{T}/in/{k}.xlsx')['Banco'];bk=[[wb.cell(r,c).value for c in range(2,9)] for r in range(2,62) if wb.cell(r,4).value];por={x[2]:x for x in bk}
    n=sum(x[2] for x in regras) if regras else 20;ok(len(A)==len(B)==n,k,'quantidade',len(A),n)
    tira=lambda t:re.match(r'(.*)  \(([\d.,]+)\u00a0pontos?\)$',t).groups()
    a=[(*tira(t),al) for t,al in A];b=[(*tira(t),al) for t,al in B]
    ok({x[0] for x in a}=={x[0] for x in b} and len({x[0] for x in a})==n,k,'mesmas questões, sem repetir')
    ok(all(a[i][0]!=b[i][0] for i in range(n)),k,'mesmo lugar nas duas')
    ga=''.join(g.cell(3+i,2).value for i in range(n));gb=''.join(g.cell(3+i,3).value for i in range(n))
    for x,gg in((a,ga),(b,gb)):
        for i,(e,pt,al) in enumerate(x):q=por[e];ok(al['ABCD'.index(gg[i])]==q[3],k,'gabarito',i+1);ok(sorted(al)==sorted(q[3:7]),k,'alternativas',i+1)
    lb={x[0]:gb[i] for i,x in enumerate(b)};pb={x[0]:x[1] for x in b}
    ok(all(lb[x[0]]!=ga[i] and pb[x[0]]==x[1] for i,x in enumerate(a)),k,'letra igual ou pontos diferentes')
    if regras:
        falta=[list(x) for x in regras];us=[por[x[0]] for x in a];i=0
        for s_,nv,qt,pt in regras:
            for q_ in range(qt):
                z=us[i];ok((s_ in('Qualquer',z[0])) and nv in('Qualquer',z[1]) and float(a[i][1].replace(',','.'))==pt,k,'regra',i+1);i+=1
    for v,gg in(('A',ga),('B',gb)):
        for x in gg:letras[v][x]+=1
    c=sum(x==y for x,y in zip(ga,gb));copia.append(c/n);ok(c<=n/3,k,'cópia',c,n);ok(str(c) in g['A24'].value,k,'frase da cópia');cods.add(w['Montar']['B18'].value);seg[k]=(ga,gb,[float(x[1].replace(',','.')) for x in a],[float(x[1].replace(',','.')) for x in b],w['Montar']['B18'].value,n)
for k,(m,_,_) in erros.items():
    w=ab(k);semerro(w,k);v=w['Montar']['B17'].value;ok(v.startswith(m),k,v);ok(not le(w,'A') and not le(w,'B') and not w['Gabarito']['B3'].value,k,'mostrou prova')
for k,(_,m) in bco.items():w=ab('b'+k);semerro(w,k);v=w['Banco']['J2'].value;ok(v.startswith(m),k,v)
# correção: refaz as contas fora da planilha
os.makedirs(T+'/in2',exist_ok=True);esp={}
for k in list(seg)[:12]+['max']:
    ga,gb,pa,pb,cod,n=seg[k];wb=load_workbook(f'{T}/in/{k}.xlsx');c=wb['Corrigir'];c['B2']=cod;l=[]
    for i in range(38):
        v=R.choice('AB');gg,pp=(ga,pa) if v=='A' else (gb,pb);rr=''.join(x if R.random()<.6 else R.choice('ABCD-') for x in gg);t=rr if i%4 else (' '.join(rr.lower()) if i%8 else rr.replace('-','.'))
        for j,x in enumerate((f'C{i}',v,t)):c.cell(5+i,1+j,x)
        l.append(('Corrigida',sum(x==y for x,y in zip(rr,gg)),round(sum(p for x,y,p in zip(rr,gg,pp) if x==y),2),v,rr))
    for i,(x,m) in enumerate((((None,'A',ga),'Falta o código'),(('Z',None,ga),'Escolha'),(('Y','A',ga[:-1]),'São'),(('X','B','E'*n),'Use só'),(('W','A',None),'São 0'),(('C0','A',ga),'Código de aluno repetido'))):
        for j,z in enumerate(x):c.cell(43+i,1+j,z)
        l.append((m,None,None,None,None))
    l[0]=('Código de aluno repetido',None,None,None,None);wb.save(f'{T}/in2/c{k}.xlsx');esp[k]=(l,ga,gb)
wb=load_workbook(f'{T}/in2/cs0.xlsx');wb['Banco']['E2']=str(wb['Banco']['E2'].value)+'9';[wb['Banco'].cell(r,5,str(wb['Banco'].cell(r,5).value)+'9') for r in range(3,62) if wb['Banco'].cell(r,5).value];wb.save(f'{T}/in2/mudou.xlsx')
roda([f'{T}/in2/{f}' for f in sorted(os.listdir(T+'/in2'))])
for k,(l,ga,gb) in esp.items():
    w=ab('c'+k);semerro(w,'c'+k);c=w['Corrigir']
    for i,x in enumerate(l):
        o=[c.cell(5+i,j).value for j in(4,5,6)];ok(o[0].startswith(x[0]) and (o[1] or None,o[2] or None)==(x[1] or None,x[2] or None),'c'+k,i,o,x)
    va=[x for x in l if x[1] is not None];g=w['Gabarito'];n=len(ga)
    a,b=le(w,'A'),le(w,'B');eb={re.sub(r'  \(.*','',x[0]):i for i,x in enumerate(b)}
    for p in range(n):
        j=eb[re.sub(r'  \(.*','',a[p][0])];h=sum((x[4][p]==ga[p]) if x[3]=='A' else (x[4][j]==gb[j]) for x in va);ok(abs(g.cell(3+p,12).value-h/len(va))<1e-9,'c'+k,'quem acertou',p+1)
w=ab('mudou');ok(w['Corrigir']['C2'].value.startswith('Outra prova') and w['Corrigir']['D6'].value=='Confira o código da prova','mudou',w['Corrigir']['C2'].value)
w=ab('exemplo');semerro(w,'exemplo');print('exemplo',w['Montar']['B18'].value,[[w['Corrigir'].cell(r,x).value for x in(1,4,6)] for r in range(5,13)])
print(len(fs)+len(esp)+1,'planilhas,',nc,'conferências,',len(falhas),'falhas');[print('FALHA',*f) for f in falhas[:15]]
print('letras',letras,'| cópia média',round(sum(copia)/len(copia),3),'pior',round(max(copia),2),'| códigos diferentes',len(cods),'de',len(casos))
