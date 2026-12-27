"""Confere a aba Montar no LibreOffice: os 100 pedidos com os exemplos, mais os casos de erro. Uso: python testar.py PASTA_TEMP"""
import sys,os,subprocess
sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
from concurrent.futures import ThreadPoolExecutor
from openpyxl import load_workbook
from pedidos import TODOS,FIXOS,campos
import gerar
T=sys.argv[1];os.makedirs(T+'/in',exist_ok=True);os.makedirs(T+'/out',exist_ok=True);gerar.gera(0,T+'/base.xlsx')
def grava(nome,n,vals,rep):
    wb=load_workbook(T+'/base.xlsx');m=wb['Montar'];m['B2']=n;m['B13']=rep;[m.__setitem__(k,v) for k,v in vals.items()];wb.save(f'{T}/in/{nome}.xlsx')
def vals(q):
    ps=[c for c in campos(q) if c not in FIXOS];d={f'B{4+i}':q['ex'].get(c,'x') for i,c in enumerate(FIXOS)};d.update({f'B{9+i}':q['ex'][c] for i,c in enumerate(ps)});return d
casos={}
for q in TODOS:
    esp=q['pedido']
    for c in campos(q):esp=esp.replace(f'[{c}]',q['ex'][c])
    casos[f"p{q['n']}"]=(q['n'],vals(q),q['n'],esp,'Pode copiar')
A='O pedido aparece aqui quando estiver tudo pronto.';q=TODOS[10];v=vals(q)
casos.update(vazio=(None,{},None,A,None),fora=(101,v,101,A,None),quebrado=(2.5,v,2.5,A,None),texto=('onze',v,'onze',A,None),zero=(0,v,0,A,None),falta=(11,{**v,'B9':None},11,A,'Faltam campos: 1'),espaco=(11,{**v,'B9':'  '},11,A,'Faltam campos: 1'),semrepetir=(11,v,None,A,'Repita o número do pedido'),trocou=(1,v,11,A,None),sobra=(12,v,12,TODOS[11]['pedido'],'Pode copiar'),fixo=(11,{**v,'B4':None},11,A,'Faltam campos: 1'))
for k,(n,vs,rep,*_) in casos.items():grava(k,n,vs,rep)
fs=[f'{T}/in/{k}.xlsx' for k in casos]
def conv(i):subprocess.run(['soffice',f'-env:UserInstallation=file://{T}/perfil{i}','--headless','--convert-to','xlsx','--outdir',T+'/out',*fs[i::3]],check=True,capture_output=True)
with ThreadPoolExecutor(3) as e:list(e.map(conv,range(3)))
ruim=0
for k,(n,vs,rep,esp,sit) in casos.items():
    m=load_workbook(f'{T}/out/{k}.xlsx',data_only=True)['Montar'];o,s=m['B14'].value,m['C13'].value
    err=[c.coordinate for l in m['A1:C16'] for c in l if isinstance(c.value,str) and c.value.startswith('#')]
    if o!=esp or (sit and s!=sit) or err:ruim+=1;print('FALHA',k,s,err,repr(o)[:200])
print(len(casos),'casos,',ruim,'falhas')
