"""Painel da Semana (aula 20): cada etapa nasce da anterior e só abre depois de conferida. Uso: python gerar.py PASTA"""
import sys
from openpyxl import Workbook
from openpyxl.styles import Font,PatternFill,Alignment,Border,Side
from openpyxl.worksheet.datavalidation import DataValidation
from openpyxl.formatting.rule import FormulaRule
AZ,AM,CZ,VD,LR='1F3A5F','FFF8E1','E8EDF5','D5EDDB','FFE0C2';L=Side(style='thin',color='C9D1DC');BD=Border(left=L,right=L,top=L,bottom=L)
F=lambda c:PatternFill('solid',start_color=c,end_color=c)
def cel(w,r,c,v=None,f=AM,al='left',t=11,b=False,cor='000000'):
    x=w.cell(r,c,v);x.fill=F(f);x.font=Font(name='Arial',size=t,bold=b,color=cor);x.alignment=Alignment(horizontal=al,vertical='center',wrap_text=True);x.border=BD;return x
cab=lambda w,r,c,v:cel(w,r,c,v,AZ,'center',b=True,cor='FFFFFF')
def larg(w,ls):
    for i,l in enumerate(ls):w.column_dimensions[chr(65+i)].width=l
def cores(w,fx,ref,ok,ruim):
    for v in ok:w.conditional_formatting.add(fx,FormulaRule(formula=[f'LEFT({ref},{len(v)})="{v}"'],fill=F(VD)))
    for v in ruim:w.conditional_formatting.add(fx,FormulaRule(formula=[f'LEFT({ref},{len(v)})="{v}"'],fill=F(LR)))
DADOS=[('Disciplina','Português'),('Ano da turma','7º ano'),('Tema da semana','fato e opinião'),('Minutos de cada aula',50),('O que tenho na sala','quadro e caderno'),('Alunos que fizeram a prova',30),('Meu limite na semana, em minutos',150)]
ETAPAS=[('Segunda','Base da semana','Tema',40),('Terça','Prova curta','Base da semana',30),('Quarta','Acertos da turma','Prova curta',40),('Quinta','Retomada e recado','Acertos da turma',30),('Sexta','Guardar e fechar','Tudo conferido',10)]
AC=[27,25,12,11,22,24]
d={k:f"Dados!$B${i+2}" for i,k in enumerate(['dis','ano','tem','min','sal','alu','lim'])}
P1=[f'="Sou professor de "&{d["dis"]}&", "&{d["ano"]}&". Tema da semana: "&{d["tem"]}&"."',f'="Tenho 3 aulas de "&{d["min"]}&" minutos. Na sala: "&{d["sal"]}&"."','Monte a base da semana em uma tabela com 5 colunas: Aula, Objetivo, O que ensinar, Exemplo, Tarefa no caderno.','Uma linha por aula. Cada aula usa o que a anterior ensinou.','Frases curtas. Não invente fonte nem código da BNCC. Responda só com a tabela.']
P2=['Agora faça a prova curta desta semana, usando só o que está na tabela.','Responda só com uma tabela de 5 colunas: Número, Pergunta, Resposta certa, Por quê, De qual aula.','São 6 perguntas, 2 de cada aula, com exemplos novos.','Cada pergunta deve ter uma resposta só.','Se um assunto não está na tabela, não pergunte.']
P3=[f'="Corrigi a prova. Acertos em "&{d["alu"]}&" alunos:"',*[f'="Pergunta "&Acertos!A{r}&", aula "&Acertos!B{r}&": "&Acertos!C{r}' for r in range(2,8)],'Diga qual aula precisa voltar e por quê, em uma frase. Depois faça:','1. Uma retomada de 15 minutos só dessa aula, com exemplos novos e os minutos.','2. Um recado curto para a turma, sem nota e sem nome de aluno.']
def gera(ex,arq):
    wb=Workbook();s=wb.active;s.title='Semana';larg(s,[12,26,24,13,13,13,42])
    for i,v in enumerate(('Dia','Etapa','Nasce de','Minutos previstos','Minutos usados','Conferi?','Situação')):cab(s,1,i+1,v)
    s.row_dimensions[1].height=36
    for i,(a,b,c,p) in enumerate(ETAPAS):
        r=i+2;cel(s,r,1,a,CZ,b=True);cel(s,r,2,b,'FFFFFF',b=True);cel(s,r,3,c,'FFFFFF');cel(s,r,4,p if ex else None,al='center');cel(s,r,5,None,al='center');cel(s,r,6,None,al='center',b=True)
        ant='TRUE' if r==2 else f'F{r-1}="Sim"' if r==3 else f'COUNTIF(F$2:F{r-1},"Sim")={r-2}'
        falta='""' if r==2 else f'"Espere: confira "&B{r-1}'
        cel(s,r,7,f'=IF({ant},IF(F{r}="Sim","Pronta","Pode fazer"),{falta})' if r>2 else '=IF(F2="Sim","Pronta","Pode fazer")','FFFFFF','center',b=True);s.row_dimensions[r].height=38
    cel(s,7,1,'Total',CZ,b=True);cel(s,7,2,'','FFFFFF');cel(s,7,3,'','FFFFFF');cel(s,7,4,'=SUM(D2:D6)','FFFFFF','center',b=True);cel(s,7,5,'=SUM(E2:E6)','FFFFFF','center',b=True);cel(s,7,6,'','FFFFFF')
    cel(s,7,7,f'=IF(OR({d["lim"]}="",D7=0),"Escreva os minutos e o limite",IF(D7>{d["lim"]},"Passou do limite em "&(D7-{d["lim"]})&" min: corte algo","Cabe no seu limite"))','FFFFFF','center',b=True);s.row_dimensions[7].height=38
    dv=DataValidation(type='list',formula1='"Sim,Não"',allow_blank=True);s.add_data_validation(dv);dv.add('F2:F6');s.freeze_panes='A2'
    cores(s,'G2:G7','$G2',['Pronta','Cabe'],['Espere','Passou'])
    q=wb.create_sheet('Dados');larg(q,[36,46]);cab(q,1,1,'Campo');cab(q,1,2,'Escreva aqui')
    for i,(a,b) in enumerate(DADOS):cel(q,i+2,1,a,CZ,b=True);cel(q,i+2,2,b if ex else None);q.row_dimensions[i+2].height=27
    a=wb.create_sheet('Acertos');larg(a,[12,14,14,14,4,14,14,34])
    for i,v in enumerate(('Pergunta','De qual aula','Acertos','Quanto')):cab(a,1,i+1,v)
    for i in range(6):
        r=i+2;cel(a,r,1,i+1,CZ,'center',b=True);cel(a,r,2,i//2+1 if ex else None,al='center');cel(a,r,3,None,al='center')
        cel(a,r,4,f'=IF(OR(C{r}="",{d["alu"]}=""),"",IF(OR(NOT(ISNUMBER(C{r})),C{r}<0,C{r}>{d["alu"]}),"Confira",C{r}/{d["alu"]}))','FFFFFF','center').number_format='0%';a.row_dimensions[r].height=30
    for i,v in enumerate(('Aula','Média','O que fazer')):cab(a,1,i+6,v)
    for i in range(3):
        r=i+2;cel(a,r,6,i+1,CZ,'center',b=True);cel(a,r,7,f'=IF(OR(COUNTIF(D$2:D$7,"Confira")>0,COUNTIF(B$2:B$7,F{r})=0,COUNT(C$2:C$7)<6),"",AVERAGEIF(B$2:B$7,F{r},D$2:D$7))','FFFFFF','center').number_format='0%'
        cel(a,r,8,f'=IF(G{r}="","Faltam acertos",IF(G{r}<0.6,"Retomar esta aula","Pode seguir"))','FFFFFF','center',b=True)
    cores(a,'H2:H4','$H2',['Pode'],['Retomar']);a.conditional_formatting.add('D2:D7',FormulaRule(formula=['D2="Confira"'],fill=F(LR)))
    a.row_dimensions[1].height=30
    for n,ls in enumerate((P1,P2,P3),1):
        w=wb.create_sheet(f'Pedido {n}');w.column_dimensions['A'].width=125
        for i,v in enumerate(ls):x=w.cell(i+1,1,v);x.font=Font(name='Arial',size=11);x.fill=F(AM);w.row_dimensions[i+1].height=22
    h=wb.create_sheet('Como usar');h.column_dimensions['A'].width=115
    for i,v in enumerate(['Como usar o Painel da Semana','1. Aba Dados: escreva a matéria, o ano, o tema e o seu limite de minutos na semana.','2. Aba Pedido 1: copie a coluna A e cole em uma conversa nova. Confira a tabela com calma: o erro da segunda vai parar na sexta.','3. Aba Semana: marque Sim só depois de conferir. A etapa seguinte abre sozinha.','4. Na mesma conversa, use o Pedido 2. Resolva a prova antes de aplicar. Se achar duas respostas, troque a frase.','5. Aplique a prova. Na aba Acertos, escreva quantos alunos acertaram cada pergunta e de qual aula ela é. Só quantidade, nunca nome.','6. Na mesma conversa, use o Pedido 3. Confira se a aula escolhida é a mesma que a aba Acertos marcou.','7. Sem login, a conversa pode parar depois de três mensagens. São três pedidos. Se fechar antes, abra outra, cole a base conferida e continue.','8. Anote os minutos usados, contando a conferência. É assim que você descobre se valeu a pena.','Limite: a marca de 60% para retomar é uma escolha desta planilha, não uma regra oficial. Seis perguntas mostram um caminho, não uma certeza.']):
        x=h.cell(i+1,1,v);x.font=Font(name='Arial',size=14 if i==0 else 11,bold=i==0);x.alignment=Alignment(wrap_text=True,vertical='center');h.row_dimensions[i+1].height=36
    for x in wb:x.sheet_view.showGridLines=False
    wb.save(arq)
if __name__=='__main__':
    p=sys.argv[1] if len(sys.argv)>1 else '.';gera(1,p+'/Painel-da-Semana-exemplo.xlsx');gera(0,p+'/Painel-da-Semana-limpa.xlsx')
