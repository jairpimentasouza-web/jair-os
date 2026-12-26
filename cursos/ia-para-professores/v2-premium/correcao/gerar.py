"""Conferência de Correção: compara a nota sugerida pela IA com a do professor. Uso: python gerar.py PASTA"""
import sys,os
from openpyxl import Workbook
from openpyxl.styles import Font,PatternFill,Alignment,Border,Side
from openpyxl.worksheet.datavalidation import DataValidation
from openpyxl.formatting.rule import FormulaRule
AZ,AM,CZ=[PatternFill('solid',fgColor=c) for c in ('1F3A5F','FFF8E1','EDF0F7')]
VD,VM,LA=[PatternFill('solid',bgColor=c) for c in ('D9EFDE','F8D3D6','FFE5C4')]
fi=Border(*[Side(style='thin',color='D0D5DD')]*4);N=60
def cab(w,cs,ls):
    for i,(c,l) in enumerate(zip(cs,ls),1):
        x=w.cell(1,i,c);x.fill=AZ;x.font=Font(name='Arial',bold=True,color='FFFFFF',size=11);x.alignment=Alignment(horizontal='center',vertical='center',wrap_text=True);w.column_dimensions[chr(64+i)].width=l
    w.row_dimensions[1].height=30;w.freeze_panes='A2'
def cel(w,r,c,v=None,f=AM,al='center'):
    x=w.cell(r,c,v);x.fill=f;x.border=fi;x.font=Font(name='Arial',size=11);x.alignment=Alignment(horizontal=al,vertical='center',wrap_text=True);return x
def num(w,faixa,msg,mx):
    d=DataValidation(type='decimal',operator='between',formula1='0',formula2=mx,allow_blank=True,showErrorMessage=True,errorTitle='Confira o valor',error=msg);w.add_data_validation(d);d.add(faixa)
def gera(ex,arq):
    wb=Workbook();k=wb.active;k.title='Critérios'
    cab(k,['Critério','O que a resposta precisa ter','Vale'],[11,70,10])
    for i in range(4):
        cel(k,i+2,1,'ABCD'[i],CZ);cel(k,i+2,2,ex['cri'][i] if ex else None,al='left');cel(k,i+2,3,1 if ex else None);k.row_dimensions[i+2].height=32
    cel(k,6,2,'A questão vale',CZ,'right').font=Font(name='Arial',bold=True,size=11);cel(k,6,3,'=SUM(C2:C5)',CZ);num(k,'C2:C5','Escreva só o valor do critério, de 0 a 100.','100')
    w=wb.create_sheet('Correção');cab(w,['Resposta','A','B','C','D','Total da IA','Trecho que a IA copiou','Sua nota','Conferência'],[11,7,7,7,7,10,62,10,26])
    for r in range(2,N+2):
        v=ex['res'][r-2] if ex and r-2<len(ex['res']) else [None]*8
        for c in range(1,9):cel(w,r,c,v[c-1],al='left' if c==7 else 'center')
        ac='OR('+','.join(f"N({c}{r})>N(Critérios!$C${i})" for i,c in enumerate('BCDE',2))+f',MIN(B{r}:F{r})<0)'
        cel(w,r,9,f'=IF(COUNTA(A{r}:F{r},H{r})=0,"",IF(COUNTA(B{r}:F{r})=0,"Cole a tabela da IA",IF(COUNT(B{r}:E{r})<COUNTIF(Critérios!$C$2:$C$5,">0"),"Falta ponto da IA",IF({ac},"Ponto fora do critério",IF(COUNT(F{r})=0,"Falta o total da IA",IF(ABS(SUM(B{r}:E{r})-F{r})>0.001,"A soma não bate",IF(COUNT(H{r})=0,"Falta a sua nota",IF(ABS(F{r}-H{r})<0.001,"Bateu","Releia"))))))))',CZ)
    for f,p in [('I2="Bateu"',VD),('OR(I2="Falta a sua nota",I2="Cole a tabela da IA")',LA),('AND(I2<>"",I2<>"Bateu",I2<>"Falta a sua nota",I2<>"Cole a tabela da IA")',VM)]:w.conditional_formatting.add(f'I2:I{N+1}',FormulaRule(formula=[f],fill=p))
    num(w,f'H2:H{N+1}','A sua nota vai de 0 até o valor da questão, na aba Critérios.','Critérios!$C$6')
    w.column_dimensions['K'].width=26;w.column_dimensions['L'].width=9
    for r,(t,f) in enumerate([('Com a sua nota',f'=COUNT(H2:H{N+1})'),('Bateram',f'=COUNTIF(I2:I{N+1},"Bateu")'),('Para reler',f'=COUNTIF(I2:I{N+1},"Releia")')],2):cel(w,r,11,t,CZ,'left');cel(w,r,12,f,CZ)
    u=wb.create_sheet('Como usar');u.column_dimensions['A'].width=110
    for i,t in enumerate(['Conferência de Correção','1. Na aba Critérios, escreva o que a resposta precisa ter e quanto vale cada critério (até quatro).','2. Corrija você mesmo algumas respostas antes de ver a nota da IA e escreva em Sua nota.','3. Cole a tabela da IA na aba Correção, a partir da coluna Resposta. Use Ctrl+Shift+V (no Mac, Command+Shift+V).','4. Onde aparecer Releia, leia a resposta de novo. O erro pode ser da IA, seu ou do critério.','5. A nota que vale é a sua.','Cuidados','Use só códigos, como R1 e R2. Nunca escreva nome, turma ou foto de aluno na IA.','"Bateu" quer dizer que as duas notas são iguais. Não quer dizer que estejam certas.','O exemplo é inventado: não há aluno real nesta planilha.'],1):
        g=t in('Conferência de Correção','Cuidados');x=u.cell(i,1,t);x.font=Font(name='Arial',size=16 if i==1 else 11,bold=g,color='1F3A5F' if g else '000000');x.alignment=Alignment(wrap_text=True,vertical='top')
    wb.save(arq)
EX={'cri':['Diz que as duas colheres estão na mesma temperatura','Diz que o calor sai da mão para a colher','Diz que o metal conduz melhor o calor que a madeira','Dá outro exemplo do dia a dia'],
'res':[['R1',1,1,1,1,4,'as duas tao na mesma temperatura (...) o metal puxa o calor da mao mais rapido, ele conduz melhor. igual a massaneta da porta',4],['R2',0,0,0,1,1,'O mesmo ocorre com uma panela de alumínio.',0],['R3',0,0,1,0,1,'O metal é bom condutor de calor e a madeira é isolante.',1],['R4',1,1,1,0,3,'As duas têm a mesma temperatura. O calor da mão passa para o metal mais depressa do que para a madeira',3],['R5',0,0,0,0,0,'Nenhum trecho atende aos critérios.',0]]}
if __name__=='__main__':
    p=sys.argv[1];os.makedirs(p,exist_ok=True);gera(EX,p+'/Conferencia-de-Correcao-exemplo.xlsx');gera(None,p+'/Conferencia-de-Correcao-limpo.xlsx')
