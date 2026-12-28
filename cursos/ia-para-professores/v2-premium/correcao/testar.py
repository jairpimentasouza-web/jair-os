"""Confere as fórmulas com uma segunda conta, em Python. Uso: python testar.py PASTA_TEMPORARIA (precisa do LibreOffice)"""
import sys,os,random,subprocess,glob
from fractions import Fraction as Q
from openpyxl import load_workbook
sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)));import gerar as g
p=sys.argv[1];os.makedirs(p,exist_ok=True);random.seed(15);g.gera(g.EX,p+'/ex.xlsx');g.gera(None,p+'/limpo.xlsx');casos={}
for t in range(12):
    wb=load_workbook(p+'/limpo.xlsx');k=wb['Critérios'];w=wb['Teste dos critérios'];nc=random.randint(1,4);mx=[random.choice([.5,1,1.5,2,2.5]) if i<nc else None for i in range(4)];esp=[]
    for i,m in enumerate(mx):k.cell(i+2,3).value=m
    for r in range(2,g.N+2):
        z=random.random()
        if z<.08:esp.append('');continue
        v=[random.choice([0,m/2,m,.1 if m>.1 else 0]) if m else None for m in mx];s=float(sum(Q(str(x)) for x in v if x is not None));h=random.choice([s,s,None,min(s+.5,sum(m or 0 for m in mx)),0]);e=None
        if z>.94:v=[None]*4;s=None;h=random.choice([0,.5]);e='Faltam os pontos da IA'
        elif z<.16:v[random.randrange(nc)]=None;e='Falta ponto da IA'
        elif z<.24:v[random.randrange(nc)]=3;e='Ponto fora do critério'
        elif z<.28:v[random.randrange(nc)]=-1;e='Ponto fora do critério'
        elif z<.34:s=None;e='Falta o total da IA'
        elif z<.42:s=s+random.choice([.1,.5,1]);e='A soma não bate'
        elif z<.46 and nc<4:v[3]=1;e='Ponto fora do critério'
        e=e or('Falta a sua nota' if h is None else 'Bateu' if Q(str(h))==Q(str(s)) else 'Releia')
        for c,x in enumerate(['R%d'%(r-1)]+v+[s,'trecho',h],1):w.cell(r,c).value=x
        esp.append(e)
    f=p+f'/t{t:02}.xlsx';wb.save(f);casos[f]=(esp,sum(m or 0 for m in mx))
subprocess.run(['soffice','--headless','--convert-to','xlsx','--outdir',p+'/calc']+list(casos)+[p+'/ex.xlsx',p+'/limpo.xlsx'],check=True,capture_output=True,timeout=90)
n=err=0;visto={}
for f,(esp,tot) in casos.items():
    wb=load_workbook(p+'/calc/'+os.path.basename(f),data_only=True);w=wb['Teste dos critérios'];n+=1;err+=abs(wb['Critérios']['C6'].value-tot)>1e-9
    for r,e in enumerate(esp,2):
        n+=1;visto[e]=visto.get(e,0)+1
        if (w.cell(r,9).value or '')!=e:err+=1;print(f,r,[w.cell(r,c).value for c in range(1,10)],'esperado',e)
    for l,q in((3,'Bateu'),(4,'Releia')):n+=1;err+=w.cell(l,12).value!=esp.count(q)
for a in('ex','limpo'):
    w=load_workbook(p+f'/calc/{a}.xlsx',data_only=True)['Teste dos critérios'];q=load_workbook(p+f'/calc/{a}.xlsx',data_only=True)['Turma'];print('turma',[q.cell(r,6).value for r in range(2,6)]);print(a,[w.cell(r,9).value for r in range(2,8)],[w.cell(r,12).value for r in range(2,5)])
print(visto,'conferidos',n,'erros',err)
