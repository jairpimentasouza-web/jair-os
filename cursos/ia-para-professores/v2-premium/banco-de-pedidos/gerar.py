"""Banco de 100 Pedidos (kit): escolha o número, preencha os campos e copie o pedido pronto. Uso: python gerar.py PASTA"""
import sys,os,json
sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
from pedidos import TODOS,B,FIXOS,campos
from openpyxl import Workbook
from openpyxl.styles import Font,PatternFill,Alignment,Border,Side
from openpyxl.worksheet.datavalidation import DataValidation
from openpyxl.formatting.rule import FormulaRule
from openpyxl.utils import get_column_letter as LT
AZ,AM,CZ,VD,LR,BR='1F3A5F','FFF8E1','E8EDF5','D5EDDB','FFE0C2','FFFFFF';L=Side(style='thin',color='C9D1DC');BD=Border(left=L,right=L,top=L,bottom=L)
F=lambda c:PatternFill('solid',start_color=c,end_color=c)
def cel(w,r,c,v=None,f=BR,al='left',t=11,b=False,cor='000000',va='center'):
    x=w.cell(r,c,v);x.fill=F(f);x.font=Font(name='Arial',size=t,bold=b,color=cor);x.alignment=Alignment(horizontal=al,vertical=va,wrap_text=True);x.border=BD;return x
cab=lambda w,r,c,v:cel(w,r,c,v,AZ,'center',b=True,cor='FFFFFF')
ROT={'disciplina':'Disciplina','ano':'Ano da turma','minutos':'Minutos de cada aula','recursos':'O que tenho na sala'}
aqui=os.path.dirname(os.path.abspath(__file__));tj=os.path.join(aqui,'testes.json');TESTE=json.load(open(tj,encoding='utf-8')) if os.path.exists(tj) else {}
def uso(q):
    if q['seq']:return f"Use na mesma conversa do pedido {q['seq']}, logo depois dele."
    return 'Conversa nova. Depois do pedido, cole o seu texto no fim. Nada de aluno: nem código, nem resposta.' if q['cola'] else 'Conversa nova.'
def gera(ex,arq):
    wb=Workbook();m=wb.active;m.title='Montar';p=wb.create_sheet('Pedidos');h=wb.create_sheet('Como usar')
    # Pedidos: A nº, B área, C título, D pedido, E como usar, F confira, G teste, H.. campos (4)
    for i,(v,l) in enumerate((('Nº',7),('Área',22),('Para quê',30),('Pedido',95),('Como usar',30),('Confira antes de usar',38),('Teste',34),('Campo 1',18),('Campo 2',18),('Campo 3',18),('Campo 4',18))):cab(p,1,i+1,v);p.column_dimensions[LT(i+1)].width=l
    for q in TODOS:
        r=q['n']+1;ps=[c for c in campos(q) if c not in FIXOS]
        for i,v in enumerate([q['n'],q['area'],q['titulo'],q['pedido'],uso(q),q['confira'],TESTE.get(str(q['n']),''),*(ps+[None]*4)[:4]]):cel(p,r,i+1,v,CZ if i<3 else BR,'center' if i==0 else 'left',b=i in(0,2))
        p.row_dimensions[r].height=max(34,15*(len(q['pedido'])//88+1)+6)
    p.freeze_panes='D2';p.auto_filter.ref='A1:G101'
    # Montar
    for c,l in zip('ABC',(34,58,62)):m.column_dimensions[c].width=l
    m.merge_cells('A1:C1');cab(m,1,1,'Monte o seu pedido');m['A1'].font=Font(name='Arial',size=15,bold=True,color='FFFFFF');m.row_dimensions[1].height=32
    n='$B$2';V=f'AND(ISNUMBER({n}),{n}>=1,{n}<=100,{n}=INT(IF(ISNUMBER({n}),{n},0)))';I=lambda c:f'INDEX(Pedidos!${c}$2:${c}$101,{n})'
    EX=TODOS[10];cel(m,2,1,'1. Número do pedido (1 a 100)',CZ,b=True);cel(m,2,2,EX['n'] if ex else None,AM,'center',14,True)
    cel(m,2,3,f'=IF({n}="","Escolha na aba Pedidos",IF({V},{I("C")},"Escreva um número de 1 a 100"))',b=True)
    cab(m,3,1,'2. Meus dados');cab(m,3,2,'Escreva aqui (serve para todos)');cab(m,3,3,'Este pedido usa?')
    ped=I('D')
    for i,c in enumerate(FIXOS):
        r=4+i;cel(m,r,1,ROT[c],CZ,b=True);cel(m,r,2,{'disciplina':'Matemática','ano':'6º ano','minutos':50,'recursos':'quadro e caderno'}[c] if ex else None,AM)
        cel(m,r,3,f'=IF({V},IF(ISNUMBER(SEARCH("[{c}]",{ped})),IF(TRIM(B{r}&"")="","Falta preencher","Pronto"),"Não usa"),"")')
    cab(m,8,1,'3. Campos deste pedido');cab(m,8,2,'Escreva aqui');cab(m,8,3,'Situação');ps=[c for c in campos(EX) if c not in FIXOS]
    for i in range(4):
        r=9+i;col='HIJK'[i];cel(m,r,1,f'=IF({V},IF({I(col)}="","",{I(col)}),"")',CZ,b=True);cel(m,r,2,(EX['ex'][ps[i]] if i<len(ps) else None) if ex else None,AM)
        cel(m,r,3,f'=IF(A{r}="",IF(TRIM(B{r}&"")="","","Apague: este pedido não usa"),IF(TRIM(B{r}&"")="","Falta preencher","Pronto"))')
    cel(m,13,1,'4. Preencheu tudo? Repita o número',CZ,b=True);cel(m,13,2,EX['n'] if ex else None,AM,'center',14,True)
    falta='COUNTIF(C4:C12,"Falta preencher")';cel(m,13,3,f'=IF(NOT({V}),"",IF({falta}>0,"Faltam campos: "&{falta},IF(B13=B2,"Pode copiar","Repita o número do pedido")))',b=True)
    s=ped
    for i,c in enumerate(FIXOS):s=f'SUBSTITUTE({s},"[{c}]",TRIM(B{4+i}&""))'
    for i in range(4):r=9+i;s=f'SUBSTITUTE({s},IF(A{r}="","[sem campo {i}]","["&A{r}&"]"),TRIM(B{r}&""))'
    cab(m,14,1,'5. Copie a célula ao lado');m.merge_cells('B14:C14');cel(m,14,2,f'=IF(C13="Pode copiar",{s},"O pedido aparece aqui quando estiver tudo pronto.")',BR,va='top');cel(m,14,3)
    m.row_dimensions[14].height=190
    cel(m,15,1,'Como usar',CZ,b=True);m.merge_cells('B15:C15');cel(m,15,2,f'=IF({V},{I("E")},"")');cel(m,15,3)
    cel(m,16,1,'Confira antes de usar',CZ,b=True);m.merge_cells('B16:C16');cel(m,16,2,f'=IF({V},{I("F")},"")',b=True);cel(m,16,3)
    for r in [*range(2,14),15,16]:m.row_dimensions[r].height=27
    for v,c in (('Pronto',VD),('Pode copiar',VD),('Falta',LR),('Apague',LR),('Repita',LR),('Escreva',LR)):m.conditional_formatting.add('C2:C13',FormulaRule(formula=[f'LEFT($C2,{len(v)})="{v}"'],fill=F(c)))
    dv=DataValidation(type='whole',operator='between',formula1='1',formula2='100',allow_blank=True,showErrorMessage=True,error='Escreva um número de 1 a 100.');m.add_data_validation(dv);dv.add('B2');dv.add('B13')
    h.column_dimensions['A'].width=115
    T=['Como usar o Banco de 100 Pedidos','1. Aba Pedidos: filtre pela área e escolha um número.','2. Aba Montar: escreva o número. A planilha mostra quais campos esse pedido usa.','3. Preencha os campos amarelos. Os seus dados ficam guardados para os próximos pedidos.','4. Repita o número. Isso evita copiar um pedido novo com os campos do pedido antigo.','5. Copie a célula do pedido e cole na IA. Se pedir um texto no fim, cole o texto depois dele, já sem nomes e sem nada de um aluno específico.','6. Faça a conferência da última linha. O pedido bom ajuda, mas quem garante a aula é você.','Cuidado: não cole nada de um aluno: nem nome, nem código, nota, falta, saúde, família, laudo, resposta ou redação. Trocar o nome por um código não resolve. Fale do assunto, da dificuldade ou da turma toda.','Colchetes em letra maiúscula, como [NOME] e [DATA], ficam no recado. Troque só depois, fora da IA.','O que a coluna Teste quer dizer: cada pedido foi usado uma vez no Gemini gratuito, sem login, com dados inventados. Uma vez mostra que funciona; não garante todas as respostas.','No fim da resposta, a IA costuma oferecer mais coisas. Apague essa parte antes de imprimir.','Limites: respostas mudam de um dia para outro e de uma IA para outra. Pedidos longos podem parar no meio; escreva continue.','As áreas: '+'; '.join(f'{a} ({i*10+1} a {i*10+10})' for i,a in enumerate(B))+'.']
    for i,v in enumerate(T):x=h.cell(i+1,1,v);x.font=Font(name='Arial',size=14 if i==0 else 11,bold=i==0);x.alignment=Alignment(wrap_text=True,vertical='center');h.row_dimensions[i+1].height=52 if len(v)>200 else 36
    for x in wb:x.sheet_view.showGridLines=False
    wb.save(arq)
if __name__=='__main__':
    p=sys.argv[1] if len(sys.argv)>1 else aqui;gera(1,p+'/Banco-de-100-Pedidos-exemplo.xlsx');gera(0,p+'/Banco-de-100-Pedidos-limpo.xlsx')
