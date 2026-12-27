"""Recalcula no LibreOffice e compara com o texto montado fora da planilha. Uso: python testar.py PASTA_TEMP"""
import sys,os,subprocess
sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
from concurrent.futures import ThreadPoolExecutor
from openpyxl import load_workbook
from mensagens import TODAS,campos
from gerar import gera,VAZIA,CUIDADO
T=sys.argv[1];[os.makedirs(f'{T}/{d}',exist_ok=True) for d in('in','out')]
FX=('Bom dia','6º B','Prof. de Artes');C={}
def caso(nome,n,vals,rep,fx=FX,**esp):gera(0,f'{T}/in/{nome}.xlsx',n,vals,rep,fx);C[nome]=esp
NADA=dict(b14=None,b15=VAZIA,b16=None)
for q in TODAS:
    v=[q['ex'][c] for c in campos(q)];t=q['texto']
    for c in campos(q):t=t.replace(f'[{c}]',q['ex'][c])
    caso(f"m{q['n']}",q['n'],v,q['n'],b14='Bom dia, famílias da turma 6º B!' if q['quem']=='T' else 'Bom dia, família de [NOME]!',b15=t,b16='Prof. de Artes',c12='Pode copiar',c14=('Turma' if q['quem']=='T' else 'Só'),c16='Pronta para enviar' if q['quem']=='T' else 'Troque [NOME] só na hora de enviar',b17='Nenhuma')
    caso(f"f{q['n']}",q['n'],v[:-1],q['n'],**NADA,c12='Faltam campos: 1')
v=[TODAS[10]['ex'][c] for c in campos(TODAS[10])]
caso('vazio',None,[],None,(None,)*3,**NADA);caso('fora',41,v,41,**NADA,c6='Escreva um número');caso('zero',0,v,0,**NADA);caso('quebrado',2.5,v,2.5,**NADA);caso('texto','onze',v,'onze',**NADA)
caso('semrepetir',11,v,12,**NADA,c12='Repita');caso('espaco',11,['  ',v[1]],11,**NADA,c12='Faltam campos: 1');caso('sobra',11,v+['resto'],11,**NADA,c12='Apague o campo');caso('semassinar',11,v,11,('Bom dia','6º B',None),**NADA,c12='Faltam campos: 1')
for i,w in enumerate(CUIDADO):caso(f'c{i}',11,['texto com '+w.upper()+' no meio',v[1]],11,c12='Pode copiar',b17=f'Releia: achei “')
caso('desculpa',39,['pedi desculpas à turma','o certo','avisei'],39,b17='Nenhuma')
fs=[f'{T}/in/{k}.xlsx' for k in C]
def conv(i):subprocess.run(['soffice',f'-env:UserInstallation=file://{T}/perfil{i}','--headless','--convert-to','xlsx','--outdir',T+'/out',*fs[i::4]],check=True,capture_output=True)
with ThreadPoolExecutor(4) as e:list(e.map(conv,range(4)))
ruim=nc=0
for k,esp in C.items():
    m=load_workbook(f'{T}/out/{k}.xlsx',data_only=True)['Montar'];er=[c.coordinate for l in m['A1:C17'] for c in l if isinstance(c.value,str) and c.value.startswith('#')]
    for c,x in esp.items():
        o=m[c.upper()].value;nc+=1;ok=(not o) if x is None else o==x if c in('b14','b15','b16') else str(o).startswith(x)
        if not ok or er:ruim+=1;print('FALHA',k,c,er,repr(o)[:160],'esperado',repr(x)[:160])
print(len(C),'planilhas,',nc,'conferências,',ruim,'falhas')
