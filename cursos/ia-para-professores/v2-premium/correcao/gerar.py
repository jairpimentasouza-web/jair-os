"""Conferência de Correção: testa os critérios em respostas inventadas e guarda a correção feita à mão. Uso: python gerar.py PASTA"""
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
    w=wb.create_sheet('Teste dos critérios');cab(w,['Resposta','A','B','C','D','Total da IA','Resposta inventada','Sua nota','Conferência'],[11,7,7,7,7,10,62,10,26])
    for r in range(2,N+2):
        if r<7:w.row_dimensions[r].height=62 if r==2 else 46
        v=ex['res'][r-2] if ex and r-2<len(ex['res']) else [None]*8
        for c in range(1,9):cel(w,r,c,v[c-1],al='left' if c==7 else 'center')
        ac='OR('+','.join(f"N({c}{r})>N(Critérios!$C${i})" for i,c in enumerate('BCDE',2))+f',MIN(B{r}:F{r})<0)'
        cel(w,r,9,f'=IF(COUNTA(A{r}:F{r},H{r})=0,"",IF(COUNTA(B{r}:F{r})=0,"Faltam os pontos da IA",IF(COUNT(B{r}:E{r})<COUNTIF(Critérios!$C$2:$C$5,">0"),"Falta ponto da IA",IF({ac},"Ponto fora do critério",IF(COUNT(F{r})=0,"Falta o total da IA",IF(ABS(SUM(B{r}:E{r})-F{r})>0.001,"A soma não bate",IF(COUNT(H{r})=0,"Falta a sua nota",IF(ABS(F{r}-H{r})<0.001,"Bateu","Releia"))))))))',CZ)
    for f,p in [('I2="Bateu"',VD),('OR(I2="Falta a sua nota",I2="Faltam os pontos da IA")',LA),('AND(I2<>"",I2<>"Bateu",I2<>"Falta a sua nota",I2<>"Faltam os pontos da IA")',VM)]:w.conditional_formatting.add(f'I2:I{N+1}',FormulaRule(formula=[f],fill=p))
    num(w,f'H2:H{N+1}','A sua nota vai de 0 até o valor da questão, na aba Critérios.','Critérios!$C$6')
    w.column_dimensions['K'].width=26;w.column_dimensions['L'].width=9
    for r,(t,f) in enumerate([('Com a sua nota',f'=COUNT(H2:H{N+1})'),('Bateram',f'=COUNTIF(I2:I{N+1},"Bateu")'),('Para reler',f'=COUNTIF(I2:I{N+1},"Releia")')],2):cel(w,r,11,t,CZ,'left');cel(w,r,12,f,CZ)
    q=wb.create_sheet('Turma');cab(q,['Código','A','B','C','D','Nota','O que escrever ao aluno (à mão)'],[11,7,7,7,7,10,70])
    for r in range(2,N+2):
        if r<7:q.row_dimensions[r].height=34
        v=ex['tur'][r-2] if ex and r-2<len(ex['tur']) else [None]*6
        for c in range(1,8):cel(q,r,c,v[c-1] if c<6 else (v[5] if c==7 else None),al='left' if c==7 else 'center')
        ac='OR('+','.join(f"N({c}{r})>N(Critérios!$C${i})" for i,c in enumerate('BCDE',2))+f',MIN(B{r}:E{r})<0)'
        cel(q,r,6,f'=IF(COUNT(B{r}:E{r})=0,"",IF({ac},"Confira",IF(COUNT(B{r}:E{r})<COUNTIF(Critérios!$C$2:$C$5,">0"),"Falta ponto",SUM(B{r}:E{r}))))',CZ)
    q.conditional_formatting.add(f'F2:F{N+1}',FormulaRule(formula=['OR(F2="Confira",F2="Falta ponto")'],fill=VM))
    u=wb.create_sheet('Como usar');u.column_dimensions['A'].width=110
    for i,t in enumerate(['Conferência de Correção','1. Na aba Critérios, escreva o que a resposta precisa ter e quanto vale cada critério (até quatro).','2. Peça à IA respostas inventadas para a questão (pedido 32 do Banco). Dê a sua nota antes de olhar a dela e escreva em Sua nota.','3. Escreva os pontos da IA na aba Teste dos critérios, uma linha por resposta inventada.','4. Onde aparecer Releia, leia de novo. O erro pode ser da IA, seu ou do critério. Ajuste o critério.','5. Critério pronto? Leia as respostas da turma e corrija à mão na aba Turma. A soma sai sozinha.','6. A nota é sua. A IA não vê a resposta de nenhum aluno.','Cuidados','Não cole nem fotografe resposta de aluno para a IA, nem com código. Se a escola tiver uma ferramenta autorizada, siga a regra dela e leia tudo.','"Bateu" quer dizer que as duas notas são iguais. Não quer dizer que estejam certas.','O exemplo é inventado: não há aluno real nesta planilha.'],1):
        g=t in('Conferência de Correção','Cuidados');x=u.cell(i,1,t);x.font=Font(name='Arial',size=16 if i==1 else 11,bold=g,color='1F3A5F' if g else '000000');x.alignment=Alignment(wrap_text=True,vertical='top')
    wb.save(arq)
EX={'tur':[['A01',1,1,1,0,'Você disse que a temperatura é igual e comparou os materiais. De onde sai o calor quando a mão encosta no metal?'],['A02',0,1,0,0,'Você lembrou que o metal conduz bem o calor. As duas colheres estão na mesma temperatura?'],['A03',1,1,None,1,None]],
'cri':['Diz que as duas colheres estão na mesma temperatura','Diz que o metal conduz bem o calor','Diz que a madeira conduz mal o calor. Comparar com o metal já vale','Diz que o calor sai da mão, e mais rápido para o metal'],
'res':[['R1',1,1,1,1,4,'As duas estão na mesma gaveta, então têm a mesma temperatura. O metal conduz calor rápido e tira calor da minha mão mais depressa, enquanto a madeira é isolante e conduz pouco calor.',4],['R2',0,1,0,1,2,'Porque o metal é bom condutor de calor e puxa o calor da mão mais rápido do que a madeira.',3],['R3',0,0,1,0,1,'A madeira é um isolante térmico, então não troca calor direito com a mão.',1],['R4',0,0,0,0,0,'A colher de metal parece mais fria porque o metal absorve naturalmente o frio do ambiente e o transfere com facilidade para a pele ao encostarmos.',0],['R5',1,1,1,1,4,'as duas ta na mesma gaveta entao tem a mesma temperatura o metal passa o calor rapido da mao e a madeira naõ passa direito',4]]}
if __name__=='__main__':
    p=sys.argv[1];os.makedirs(p,exist_ok=True);gera(EX,p+'/Conferencia-de-Correcao-exemplo.xlsx');gera(None,p+'/Conferencia-de-Correcao-limpo.xlsx')
