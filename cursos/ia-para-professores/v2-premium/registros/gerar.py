"""Ficha de Registros: junta os fatos do bimestre para você escrever o relatório. Uso: python gerar.py PASTA"""
import sys,os,datetime as dt
from openpyxl import Workbook
from openpyxl.styles import Font,PatternFill,Alignment,Border,Side
from openpyxl.worksheet.datavalidation import DataValidation
from openpyxl.formatting.rule import FormulaRule
AZ,AM,CZ=[PatternFill('solid',fgColor=c) for c in ('1F3A5F','FFF8E1','EDF0F7')]
VD,VM,LA=[PatternFill('solid',bgColor=c) for c in ('D9EFDE','F8D3D6','FFE5C4')]
fi=Border(*[Side(style='thin',color='D0D5DD')]*4);N=200;M=30
T=['Avanço','Dificuldade','O que foi tentado','Presença']
def cab(w,cs,ls):
    for i,(c,l) in enumerate(zip(cs,ls),1):
        x=w.cell(1,i,c);x.fill=AZ;x.font=Font(name='Arial',bold=True,color='FFFFFF',size=11);x.alignment=Alignment(horizontal='center',vertical='center',wrap_text=True);w.column_dimensions[chr(64+i)].width=l
    w.row_dimensions[1].height=30;w.freeze_panes='A2'
def cel(w,r,c,v=None,f=AM,al='center'):
    x=w.cell(r,c,v);x.fill=f;x.border=fi;x.font=Font(name='Arial',size=11);x.alignment=Alignment(horizontal=al,vertical='center',wrap_text=True);return x
def gera(ex,arq):
    wb=Workbook();w=wb.active;w.title='Registros'
    cab(w,['Data','Código','O que aconteceu (só o que você viu)','Tipo','Conferência'],[11,10,78,20,28])
    for r in range(2,N+2):
        v=ex[r-2] if ex and r-2<len(ex) else [None]*4
        for c in range(1,5):cel(w,r,c,v[c-1],al='left' if c==3 else 'center')
        w.cell(r,1).number_format='dd/mm'
        cel(w,r,5,f'=IF(COUNTA(A{r}:D{r})=0,"",IF(COUNTA(A{r}:D{r})<4,"Falta preencher",IF(LEN(B{r})>4,"Use só o código",IF(SUMPRODUCT((Palavras!$A$2:$A$31<>"")*ISNUMBER(SEARCH(Palavras!$A$2:$A$31,C{r})))>0,"É fato ou palpite?","Pronto"))))',CZ)
        x=w.cell(r,6,f'=IF(AND(E{r}="Pronto",B{r}=\'Fatos por aluno\'!$B$1),COUNTIFS(B$2:B{r},B{r},E$2:E{r},"Pronto")&") "&TEXT(DAY(A{r}),"00")&"/"&TEXT(MONTH(A{r}),"00")&": "&C{r},"")')
    w.column_dimensions['F'].hidden=True
    for f,p in [('E2="Pronto"',VD),('E2="Falta preencher"',LA),('OR(E2="Use só o código",E2="É fato ou palpite?")',VM)]:w.conditional_formatting.add(f'E2:E{N+1}',FormulaRule(formula=[f],fill=p))
    d=DataValidation(type='list',formula1='"'+','.join(T)+'"',allow_blank=True,showErrorMessage=True,errorTitle='Escolha o tipo',error='Escolha uma opção da lista.');w.add_data_validation(d);d.add(f'D2:D{N+1}')
    d=DataValidation(type='date',operator='greaterThan',formula1='36526',allow_blank=True,showErrorMessage=True,errorTitle='Confira a data',error='Escreva uma data, como 12/05/2026.');w.add_data_validation(d);d.add(f'A2:A{N+1}')
    k=wb.create_sheet('Conselho');cab(k,['Código']+T+['Antes do conselho'],[11,11,13,14,12,40])
    cod=[] 
    for l in ex or []:
        if l[1] not in cod:cod.append(l[1])
    for r in range(2,M+2):
        cel(k,r,1,cod[r-2] if r-2<len(cod) else None)
        for c in range(2,6):cel(k,r,c,f'=IF($A{r}="","",COUNTIFS(Registros!$B$2:$B${N+1},$A{r},Registros!$D$2:$D${N+1},{chr(64+c)}$1,Registros!$E$2:$E${N+1},"Pronto"))',CZ)
        cel(k,r,6,f'=IF(A{r}="","",IF(SUM(B{r}:E{r})=0,"Sem registros prontos",IF(B{r}=0,"Falta um avanço",IF(C{r}=0,"Falta a dificuldade",IF(D{r}=0,"Falta o que foi tentado","Dá para escrever")))))',CZ)
    k.conditional_formatting.add(f'F2:F{M+1}',FormulaRule(formula=['F2="Dá para escrever"'],fill=VD));k.conditional_formatting.add(f'F2:F{M+1}',FormulaRule(formula=['AND(F2<>"",F2<>"Dá para escrever")'],fill=LA))
    t=wb.create_sheet('Fatos por aluno');t.column_dimensions['A'].width=22;t.column_dimensions['B'].width=110
    cel(t,1,1,'Escreva o código',CZ,'left').font=Font(name='Arial',bold=True,size=11);cel(t,1,2,cod[0] if cod else None,al='left')
    cel(t,2,1,'Fatos em ordem (não cole na IA)',CZ,'left').font=Font(name='Arial',bold=True,size=11);x=cel(t,2,2,f'=IF(B1="","",_xlfn.TEXTJOIN(CHAR(10),TRUE,Registros!F2:F{N+1}))',CZ,'left');x.alignment=Alignment(vertical='top',wrap_text=True);t.row_dimensions[2].height=150
    for i,l in enumerate(['O que já sabe','A dificuldade','O que foi tentado','A presença','O próximo passo'],3):
        cel(t,i,1,l,CZ,'left').font=Font(name='Arial',bold=True,size=11);cel(t,i,2,REL[i-3] if ex else None,al='left');t.row_dimensions[i].height=22
    p=wb.create_sheet('Palavras');cab(p,['Palavra que pede releitura'],[34])
    P=['preguiç','desinteress','desleix','bagunceir','relapso','problemátic','não quer nada','incapaz','fraco','fraca','coitad','imatur','diagnóstic','laudo','TDAH','autis','remédio','separação dos pais']
    for r in range(2,32):cel(p,r,1,P[r-2] if r-2<len(P) else None,al='left')
    u=wb.create_sheet('Como usar');u.column_dimensions['A'].width=110
    for i,s in enumerate(['Ficha de Registros','1. Na aba Registros, escreva uma linha por acontecimento: data, código, o que você viu e o tipo.','2. Comece a frase por quem fez: "A7 explicou...", "O professor ofereceu...". Assim ninguém troca os papéis.','3. "É fato ou palpite?" avisa que a frase tem uma palavra da aba Palavras. Releia e escreva o que você viu.','4. Na aba Conselho, escreva os códigos e veja o que ainda falta registrar.','5. Na aba Fatos por aluno, escreva um código e veja os fatos em ordem. Só saem as linhas com "Pronto".','6. Peça à IA só o modelo em branco (pedido 44 do Banco). Preencha aqui mesmo, linha por linha, com estes fatos e o número de cada um.','7. Mudou o código em B1? Apague as cinco linhas do relatório e comece de novo.','Cuidados','Use só códigos, como A7. Nunca escreva nome, saúde, família ou laudo nesta planilha.','Não cole estes registros na IA, nem com código. Quem tem a lista sabe quem é o aluno, e o dado continua pessoal.','A planilha procura palavras. Ela não sabe se o registro é verdadeiro nem percebe todo palpite.','O relatório que vale é o que você leu, corrigiu e assinou, no modelo da sua escola.','O exemplo é inventado: não há aluno real nesta planilha.'],1):
        g=s in('Ficha de Registros','Cuidados');x=u.cell(i,1,s);x.font=Font(name='Arial',size=16 if i==1 else 11,bold=g,color='1F3A5F' if g else '000000');x.alignment=Alignment(wrap_text=True,vertical='top')
    wb.save(arq)
d=lambda a,m:dt.date(2026,m,a)
EX=[(d(5,5),'A7','A7 acertou 3 de 10 contas da lista de frações e errou as somas com denominadores diferentes.',T[1]),
(d(12,5),'A7','A7 explicou no quadro, para a turma, a soma com denominadores iguais.',T[0]),
(d(12,5),'A3','A3 está desinteressado.',T[1]),
(d(19,5),'A7','A7 não entregou a segunda lista.',T[1]),
(d(26,5),'A7','A7 tirou 4,5 na prova: acertou todas as somas com denominadores iguais e nenhuma com denominadores diferentes.',T[1]),
(d(26,5),'A3','A3 deixou em branco 4 das 10 questões da prova.',T[1]),
(d(29,5),'A7','O professor ofereceu monitoria e A7 foi.',T[2]),
(d(2,6),'A7','Na monitoria, com desenho, A7 acertou 2 de 3 somas com denominadores diferentes.',T[0]),
(d(9,6),'A7','A7 tem 4 faltas em 20 aulas no bimestre.',T[3])]
REL=['Em 12/05, A7 explicou no quadro a soma com denominadores iguais (2).','Na prova de 26/05, A7 não acertou nenhuma soma com denominadores diferentes (4).','O professor ofereceu monitoria e A7 foi (5).','A7 teve 4 faltas em 20 aulas no bimestre (7).','Treinar com desenho, que funcionou em 2 de 3 contas na monitoria (6).']
if __name__=='__main__':
    p=sys.argv[1];os.makedirs(p,exist_ok=True);gera(EX,p+'/Ficha-de-Registros-exemplo.xlsx');gera(None,p+'/Ficha-de-Registros-limpo.xlsx')
