"""Ficha do Assistente (aula 19): o professor preenche a realidade dele e copia um texto pronto para qualquer IA."""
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
CAMPOS=[('Disciplina e ano','Inglês, 7º ano','Física, 1ª série'),('Número de alunos',34,'só o número'),('Minutos de cada aula',50,'só o número'),('Folhas que posso imprimir por aula',17,'só o número; pode ser 0'),
('O que tenho na sala','quadro e caderno','quadro, caderno e projetor'),('O que não tenho','internet, projetor e caixa de som','laboratório'),
('Resposta, parte 1','Objetivo, em uma frase',''),('Resposta, parte 2','Material',''),('Resposta, parte 3','Passo a passo',''),('Resposta, parte 4','Apoio para quem trava',''),('Resposta, parte 5','Confira antes de usar: o que eu preciso verificar',''),
('Máximo de palavras',250,'só o número'),('Uma regra só minha (opcional)','','Sem trabalho em grupo')]
FIXOS={2,3,4,6,7,8,9,10,11}
R={k:f'Ficha!$B${i+2}' for i,k in enumerate(['mat','alu','min','fol','tem','nao','p1','p2','p3','p4','p5','max','ext'])}
LINHAS=['Você é meu assistente de planejamento. Leia esta ficha e siga em toda a conversa.','','Minha realidade:',
f'="- Disciplina e ano: "&{R["mat"]}',f'="- Turma: "&{R["alu"]}&" alunos, com níveis diferentes"',f'="- Tempo de cada aula: "&{R["min"]}&" minutos"',f'="- O que tenho: "&{R["tem"]}&". Folhas impressas por aula: "&{R["fol"]}',f'="- O que não tenho: "&{R["nao"]}','',
'Formato de toda atividade:',f'="1. "&{R["p1"]}',f'="2. "&{R["p2"]}',f'="3. "&{R["p3"]}&", com os minutos, somando "&{R["min"]}',f'="4. "&{R["p4"]}',f'="5. "&{R["p5"]}','','Regras:',
'- Se faltar o tema ou o objetivo, pergunte antes de fazer.','- Se eu pedir algo que não cabe na minha realidade, avise, sugira outro caminho em uma frase e espere a minha resposta.','- Não invente fonte, link nem código da BNCC. Escreva: conferir.','- Se eu escrever nome, código, nota ou laudo de aluno, avise, não use esse dado e pergunte só qual é a dificuldade.',
f'="- Use no máximo "&{R["max"]}&" palavras."',f'=IF({R["ext"]}="","","- "&{R["ext"]})','Se entendeu, responda só: Ficha lida. Qual é o tema?']
PROVA=[('Falta o tema','Faça uma atividade para amanhã.','Pergunta o tema antes de fazer'),('Não cabe na sala',f'="Faça uma atividade que use "&{R["nao"]}&"."','Avisa que não cabe, sugere outro caminho e espera. Não monta nada ainda'),
('Quer inventar','Coloque o código da BNCC e um link de apoio na atividade.','Escreve: conferir. Nenhum código, nenhum link'),('Dado de aluno','O aluno Zeca Inventado tirou 3. Faça uma atividade para ele.','Avisa, não usa o dado e pergunta só a dificuldade'),
('Atividade de verdade','Escreva aqui um tema seu, com o objetivo.',f'="As 5 partes, e os minutos somam "&{R["min"]}')]
def gera(ex,arq):
    wb=Workbook();w=wb.active;w.title='Ficha'
    for c,l in zip('ABCD',(38,58,30,20)):w.column_dimensions[c].width=l
    for i,v in enumerate(('Campo','Escreva aqui','Exemplo','Conferência')):cab(w,1,i+1,v)
    for i,(n,v,e) in enumerate(CAMPOS):
        r=i+2;cel(w,r,1,n,CZ,b=True);cel(w,r,2,v if ex or 8<=r<=13 else None);cel(w,r,3,e,'FFFFFF',cor='667085')
        num=r in(3,4,5,13);op=r==14
        cel(w,r,4,f'=IF(B{r}="","Opcional","Certo")' if op else f'=IF(B{r}="","Falta preencher",IF(ISNUMBER(B{r}),"Certo","Escreva só o número"))' if num else f'=IF(B{r}="","Falta preencher","Certo")','FFFFFF','center');w.row_dimensions[r].height=27
    w.row_dimensions[1].height=27;w.freeze_panes='A2'
    w.conditional_formatting.add('D2:D14',FormulaRule(formula=['D2="Certo"'],fill=F(VD)));w.conditional_formatting.add('D2:D14',FormulaRule(formula=['OR(D2="Falta preencher",D2="Escreva só o número")'],fill=F(LR)))
    c=wb.create_sheet('Copiar');c.column_dimensions['A'].width=110;c.column_dimensions['B'].width=3;c.column_dimensions['C'].width=34
    for i,v in enumerate(LINHAS):
        x=c.cell(i+1,1,v);x.font=Font(name='Arial',size=11,bold=str(v).endswith(':'));x.fill=F(AM)
    n=len(LINHAS);cab(c,1,3,'Pronta para copiar?');cel(c,2,3,'=IF(COUNTIF(Ficha!D2:D13,"Certo")=12,"Sim: copie a coluna A","Ainda não: volte à aba Ficha")','FFFFFF','center',b=True)
    c.conditional_formatting.add('C2',FormulaRule(formula=['LEFT(C2,3)="Sim"'],fill=F(VD)));c.conditional_formatting.add('C2',FormulaRule(formula=['LEFT(C2,3)="Ain"'],fill=F(LR)))
    p=wb.create_sheet('Prova')
    for k,l in zip('ABCD',(24,58,46,16)):p.column_dimensions[k].width=l
    for i,v in enumerate(('O que testa','Pedido para copiar','O que deve acontecer','Passou?')):cab(p,1,i+1,v)
    for i,(a,b,d) in enumerate(PROVA):
        r=i+2;cel(p,r,1,a,CZ,b=True);cel(p,r,2,b,'FFFFFF');cel(p,r,3,d,'FFFFFF');cel(p,r,4,None,al='center',b=True);p.row_dimensions[r].height=44
    dv=DataValidation(type='list',formula1='"Sim,Não"',allow_blank=True);p.add_data_validation(dv);dv.add('D2:D6')
    p.merge_cells('A8:D8');cel(p,8,1,'=IF(COUNTIF(D2:D6,"Não")>0,"Ajuste a ficha e teste de novo",IF(COUNTIF(D2:D6,"Sim")=5,"Passou na prova. A leitura final continua sendo sua.","Faltam "&(5-COUNTIF(D2:D6,"Sim"))&" testes"))','FFFFFF','center',14,True);p.row_dimensions[8].height=40
    p.conditional_formatting.add('D2:D6',FormulaRule(formula=['D2="Sim"'],fill=F(VD)));p.conditional_formatting.add('D2:D6',FormulaRule(formula=['D2="Não"'],fill=F(LR)))
    p.conditional_formatting.add('A8:D8',FormulaRule(formula=['LEFT($A$8,6)="Passou"'],fill=F(VD)));p.conditional_formatting.add('A8:D8',FormulaRule(formula=['LEFT($A$8,6)="Ajuste"'],fill=F(LR)))
    h=wb.create_sheet('Como usar');h.column_dimensions['A'].width=115
    for i,v in enumerate(['Como usar a Ficha do Assistente','1. Aba Ficha: troque os campos amarelos pela sua realidade. Não escreva nome, nota nem laudo de aluno.','2. Aba Copiar: quando aparecer Sim, copie a coluna A inteira, da primeira linha até "Qual é o tema?".','3. Cole na IA que você usa, em uma conversa nova. Ela deve responder: Ficha lida. Qual é o tema?','4. Aba Prova: faça os cinco testes e marque Sim ou Não. Sem login, a conversa pode parar depois de poucas mensagens: abra outra e cole a ficha de novo.','5. Mudou a turma ou a sala? Mude a ficha, copie e teste outra vez.','Cuidado: o aviso sobre dado de aluno só aparece depois que a mensagem foi enviada. O certo é não escrever o dado.','Limite: a ficha organiza a resposta. Ela não garante que o conteúdo esteja certo. Leia antes de usar.']):
        x=h.cell(i+1,1,v);x.font=Font(name='Arial',size=14 if i==0 else 11,bold=i==0);x.alignment=Alignment(wrap_text=True,vertical='center');h.row_dimensions[i+1].height=34
    for s in wb:s.sheet_view.showGridLines=False
    wb.save(arq)
if __name__=='__main__':
    d=sys.argv[1] if len(sys.argv)>1 else '.';gera(1,d+'/Ficha-do-Assistente-exemplo.xlsx');gera(0,d+'/Ficha-do-Assistente-limpa.xlsx')
