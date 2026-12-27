"""Painel de Desempenho e Frequência do ano (kit). Uso: python gerar.py PASTA"""
import sys,os
from openpyxl import Workbook
from openpyxl.styles import Font,PatternFill,Alignment,Border,Side
from openpyxl.worksheet.datavalidation import DataValidation
from openpyxl.formatting.rule import FormulaRule
from openpyxl.chart import BarChart,Reference
from openpyxl.chart.label import DataLabelList
from openpyxl.chart.shapes import GraphicalProperties
from openpyxl.drawing.line import LineProperties
AZ,AM,CZ,VD,LR,RS,BR='1F3A5F','FFF8E1','E8EDF5','D5EDDB','FFE0C2','F8D7DA','FFFFFF';L=Side(style='thin',color='C9D1DC');BD=Border(left=L,right=L,top=L,bottom=L)
F=lambda c:PatternFill('solid',start_color=c,end_color=c)
def cel(w,r,c,v=None,f=BR,al='left',t=11,b=False,cor='000000',nf=None):
    x=w.cell(r,c,v);x.fill=F(f);x.font=Font(name='Arial',size=t,bold=b,color=cor);x.alignment=Alignment(horizontal=al,vertical='center',wrap_text=True);x.border=BD
    if nf:x.number_format=nf
    return x
cab=lambda w,r,c,v:cel(w,r,c,v,AZ,'center',b=True,cor='FFFFFF')
N=45;U=N+1;PER=['1º período','2º período','3º período','4º período']
MIN,FMIN,PARC,MUD,NP,PREV,AULAS,LIM,AVI=('Regras!$B$4','Regras!$B$5','Regras!$B$6','Regras!$B$7','Regras!$B$8','Regras!$B$9','Regras!$B$12:$E$12','Regras!$B$15','Regras!$B$16')
RG=dict(media=6,fmin=.75,parc=.3,mud=1,np=4,prev=160,aulas=(40,42,38,None))
EX=[('A01',(8,8.5,9,None),(1,0,1,None)),('A02',(5,6,6.5,None),(2,1,0,None)),('A03',(7,6,4.5,None),(3,5,7,None)),('A04',(4,5,4,None),(14,13,15,None)),('A05',(8,7,5.5,None),(0,1,1,None)),('A06',(3,4.5,6,None),(2,2,1,None)),
 ('A07',(9,None,8,None),(4,6,1,None)),('A08',(6,6,6,None),(1,2,0,None)),('A09',(4,3.5,2,None),(5,4,6,None)),('A10',(10,9.5,10,None),(0,0,0,None)),('A11',(5.5,5.5,5,None),(0,0,2,None)),('A12',(7,7.5,8,None),(6,4,4,None))]
# sinal: (cor, texto para a aba Aluno, pergunta para conversar)
SN={'Em dia':(VD,'A média até agora está dentro do que a escola pede.','O que está ajudando? Vale manter.'),
 'Caiu':(LR,'A média ainda passa, mas a última nota caiu.','O que mudou no último período?'),
 'Abaixo, mas subindo':(LR,'A média está abaixo, mas a última nota subiu.','O que funcionou agora e pode continuar?'),
 'Abaixo da média':(LR,'A média até agora está abaixo do que a escola pede.','Em qual conteúdo está a maior dificuldade?'),
 'Abaixo e caindo':(RS,'A média está abaixo e a última nota caiu.','O que mudou, e que apoio cabe nesta semana?'),
 'Sem notas':(CZ,'Ainda não há nota lançada.','Falta lançar ou o estudante não fez?'),
 'Conferir nota':('FFD60A','Há uma nota com erro de digitação ou em período que a escola não usa.','Corrija na aba Dados.'),
 'Código repetido':('FFD60A','Este código aparece mais de uma vez.','Corrija na aba Dados.'),
 'Falta o código':('FFD60A','Há dados em uma linha sem código.','Corrija na aba Dados.')}
SF={'Em dia':(VD,'As faltas estão dentro do esperado até aqui.','Vale reconhecer a presença.'),
 'Olhar de perto':(LR,'A presença até agora está abaixo da mínima, mas o ano ainda permite recuperar.','Há alguma dificuldade para chegar ou ficar?'),
 'Avisar a direção':(LR,'As faltas nas suas aulas passaram do ponto em que a escola precisa olhar o caso.','A direção já sabe? Leve o seu registro.'),
 'Passou do limite':(RS,'As faltas nas suas aulas passaram do limite calculado para o ano.','Leve hoje à coordenação. Quem decide é a escola.'),
 'Sem faltas lançadas':(CZ,'As faltas ainda não foram lançadas.','Escreva 0 para quem não faltou.'),
 'Conferir faltas':('FFD60A','Há falta digitada errada, maior que as aulas dadas ou em período que a escola não usa.','Corrija nas abas Dados e Regras.')}
def fx(r):
    n,f,q=f'$B{r}:$E{r}',f'$F{r}:$I{r}',f'(COLUMN($B{r}:$E{r})-1)'
    return {
    'J':f'=IF(OR(A{r}="",U{r}<>1,COUNT({n})=0),"",ROUND(AVERAGE({n}),6))',
    'K':f'=IF(J{r}="","",IF(R{r}=0,"Uma nota só",IF(ROUND(INDEX({n},1,Q{r})-INDEX({n},1,R{r}),6)>={MUD},"Subiu",IF(ROUND(INDEX({n},1,R{r})-INDEX({n},1,Q{r}),6)>={MUD},"Caiu","Estável"))))',
    'L':f'=IF(OR(A{r}="",V{r}<>1,COUNT({f})=0),"",SUM({f}))',
    'M':f'=IF(L{r}="","",IF(SUMPRODUCT(({f}<>"")*{AULAS})=0,"",1-L{r}/SUMPRODUCT(({f}<>"")*{AULAS})))',
    'N':f'=IF(L{r}="","",IF(ISNUMBER({LIM}),MAX(0,{LIM}-L{r}),""))',
    'O':f'=IF(A{r}="",IF(COUNTA($B{r}:$I{r})>0,"Falta o código",""),IF(U{r}=2,"Código repetido",IF(U{r}<>1,"Conferir nota",IF(J{r}="","Sem notas",IF(J{r}<{MIN},IF(K{r}="Caiu","Abaixo e caindo",IF(K{r}="Subiu","Abaixo, mas subindo","Abaixo da média")),IF(K{r}="Caiu","Caiu","Em dia"))))))',
    'P':f'=IF(A{r}="","",IF(V{r}<>1,"Conferir faltas",IF(L{r}="","Sem faltas lançadas",IF(AND(ISNUMBER({LIM}),L{r}>{LIM}),"Passou do limite",IF(AND(ISNUMBER({AVI}),L{r}>{AVI}),"Avisar a direção",IF(M{r}="","Em dia",IF(ROUND(M{r},6)<{FMIN},"Olhar de perto","Em dia")))))))',
    'Q':f'=SUMPRODUCT(MAX(({n}<>"")*{q}))','R':f'=SUMPRODUCT(MAX(({n}<>"")*({q}<Q{r})*{q}))',
    'S':f'=IF(OR(O{r}="Falta o código",O{r}="Código repetido",O{r}="Conferir nota",P{r}="Conferir faltas"),100,IF(P{r}="Passou do limite",40,IF(P{r}="Avisar a direção",30,IF(P{r}="Olhar de perto",10,0)))+IF(O{r}="Abaixo e caindo",20,IF(O{r}="Abaixo da média",12,IF(O{r}="Abaixo, mas subindo",8,IF(O{r}="Caiu",6,0)))))',
    'T':f'=IF(S{r}>0,COUNTIF($S$2:$S${U},">"&S{r})+COUNTIF($S$2:S{r},S{r}),"")',
    'U':f'=IF(A{r}="",0,IF(SUMPRODUCT(--($A$2:$A${U}=A{r}))>1,2,IF(OR(COUNT({n})<COUNTA({n}),COUNTIF({n},"<0")+COUNTIF({n},">10")>0,SUMPRODUCT(({n}<>"")*({q}>{NP}))>0),3,1)))',
    'V':f'=IF(A{r}="",0,IF(COUNT({f})<COUNTA({f}),3,IF(OR(COUNTIF({f},"<0")>0,SUMPRODUCT(--({f}<>INT({f})))>0,SUMPRODUCT(({f}<>"")*({f}>{AULAS}))>0,SUMPRODUCT(({f}<>"")*({q}>{NP}))>0),3,1)))'}
def pinta(w,faixa,c,S):
    for k,(co,*_) in S.items():w.conditional_formatting.add(faixa,FormulaRule(formula=[f'{c}="{k}"'],fill=F(co)))
def graf(w,pos,tit,cols,l0,l1,mx,fmt,cores,leg):
    g=BarChart();g.type='col';g.title=tit;g.height=7.6;g.width=12.3;g.gapWidth=70;g.overlap=-8 if len(cols)>1 else 0
    for c,k in zip(cols,cores):
        g.add_data(Reference(w,min_col=c,min_row=l0-1,max_row=l1),titles_from_data=True);s=g.series[-1];s.graphicalProperties.solidFill=k;s.graphicalProperties.line.solidFill=k
        s.dLbls=DataLabelList();s.dLbls.showVal=True;s.dLbls.numFmt=fmt
        for a in('showSerName','showCatName','showLegendKey','showPercent'):setattr(s.dLbls,a,False)
    g.set_categories(Reference(w,min_col=1,min_row=l0,max_row=l1));g.y_axis.scaling.min=0;g.y_axis.scaling.max=mx;g.y_axis.number_format=fmt.split(';')[0];g.y_axis.delete=False;g.x_axis.delete=False
    g.y_axis.majorGridlines.spPr=GraphicalProperties(ln=LineProperties(solidFill='E3E7ED',w=6350));g.y_axis.majorUnit=mx/5
    if leg:g.legend.position='b'
    else:g.legend=None
    w.add_chart(g,pos)
def apoio(w,r0,l0,cols):
    # cópia numérica atrás dos gráficos: sem dado vira 0, para o gráfico nunca ficar sem série
    for i in range(5):
        for c in(1,*cols):
            x=w.cell(r0+i,c,(None if c==1 else w.cell(l0-1,c).value) if i==0 else f'={w.cell(l0-1+i,c).coordinate}' if c==1 else f'=N({w.cell(l0-1+i,c).coordinate})');x.font=Font(name='Arial',size=6,color='FFFFFF')
            if c>1 and i:x.number_format='0%;;' if '%' in w.cell(l0,c).number_format else '0.0;;'
def gera(ex,arq,rg=None,dados=None,alvo=None):
    rg=rg or (RG if ex else {**RG,'prev':None,'aulas':(None,)*4});dados=dados if dados is not None else (EX if ex else [])
    wb=Workbook();p=wb.active;p.title='Painel';a=wb.create_sheet('Aluno');d=wb.create_sheet('Dados');g=wb.create_sheet('Regras');h=wb.create_sheet('Como usar')
    # Regras
    for c,l in zip('ABCDEF',(62,16,16,16,16,44)):g.column_dimensions[c].width=l
    g.merge_cells('A1:F1');cab(g,1,1,'Regras da sua escola');g['A1'].font=Font(name='Arial',size=15,bold=True,color='FFFFFF')
    cab(g,3,1,'Regra');cab(g,3,2,'Valor');g.merge_cells('C3:F3');cab(g,3,3,'De onde vem')
    for i,(t,v,o,nf) in enumerate((('Média para passar',rg['media'],'Regimento da sua escola.','0.0#'),('Frequência mínima',rg['fmin'],'Lei: 75% no Fundamental e no Médio; 60% na pré-escola.','0%'),('Parte das faltas permitidas que já pede aviso',rg['parc'],'Lei: acima de 30% do permitido, a escola informa o Conselho Tutelar.','0%'),('Quantos pontos contam como subir ou cair',rg['mud'],'Escolha sua. Sugestão: 1 ponto.','0.0#'),('Quantos períodos tem o ano (2, 3 ou 4)',rg['np'],'4 = bimestres; 3 = trimestres; 2 = semestres.','0'),('Aulas previstas no ano, só da sua disciplina',rg['prev'],'Aulas por semana vezes semanas letivas. Pergunte à secretaria.','0'))):
        r=4+i;cel(g,r,1,t,CZ,b=True);cel(g,r,2,v,AM,'center',nf=nf);g.merge_cells(f'C{r}:F{r}');cel(g,r,3,o)
    for i,x in enumerate(PER):cab(g,11,2+i,x);cel(g,12,2+i,rg['aulas'][i],AM,'center',nf='0')
    cab(g,11,1,'Aulas já dadas');cel(g,12,1,'Escreva quantas aulas você deu em cada período',CZ,b=True)
    cab(g,14,1,'Conta automática (não mexa)');cab(g,14,2,'Faltas')
    okp='AND(ISNUMBER(B9),N(B9)>0,ISNUMBER(B5),N(B9)>=SUM(B12:E12))'
    cel(g,15,1,'Limite de faltas no ano, nas suas aulas',CZ,b=True);cel(g,15,2,f'=IF({okp},INT(ROUND(B9*(1-B5),6)),"")',al='center')
    cel(g,16,1,'Avisar a direção acima de',CZ,b=True);cel(g,16,2,f'=IF({okp},ROUND(B9*(1-B5)*B6,6),"")',al='center',nf='0.0')
    cel(g,17,1,'Situação das regras',CZ,b=True);g.merge_cells('B17:F17')
    cel(g,17,2,'=IF(COUNT(B4:B8)<5,"Falta preencher uma regra",IF(OR(B4<0,B4>10,B5<=0,B5>=1,B6<=0,B6>1,B7<=0,AND(B8<>2,B8<>3,B8<>4)),"Confira as regras: há um valor fora do possível",IF(B9="","Falta escrever as aulas previstas",IF(NOT(ISNUMBER(B9)),"Aulas previstas precisa ser um número",IF(B9<SUM(B12:E12),"As aulas dadas passaram das previstas: corrija",IF(COUNT(B12:E12)=0,"Falta escrever as aulas já dadas","Tudo certo"))))))',b=True)
    g.conditional_formatting.add('B17',FormulaRule(formula=['$B$17="Tudo certo"'],fill=F(VD)));g.conditional_formatting.add('B17',FormulaRule(formula=['$B$17<>"Tudo certo"'],fill=F(LR)))
    for r in range(1,18):g.row_dimensions[r].height=25
    def val(w,faixa,msg,**k):v=DataValidation(allow_blank=True,showErrorMessage=True,errorTitle='Confira o valor',error=msg,**k);w.add_data_validation(v);v.add(faixa)
    val(g,'B4','Use um número de 0 a 10.',type='decimal',operator='between',formula1='0',formula2='10');val(g,'B5:B6','Escreva com o sinal de porcentagem, como 75%.',type='decimal',operator='between',formula1='0.01',formula2='1');val(g,'B8','Escreva 2, 3 ou 4.',type='whole',operator='between',formula1='2',formula2='4');val(g,'B9','Escreva um número inteiro de aulas.',type='whole',operator='between',formula1='1',formula2='2000');val(g,'B12:E12','Escreva um número inteiro de aulas.',type='whole',operator='between',formula1='0',formula2='600')
    # Dados
    for i,(t,l) in enumerate([('Código',10),*[(f'Nota {k}',9) for k in range(1,5)],*[(f'Faltas {k}',9) for k in range(1,5)],('Média até agora',11),('Última nota',13),('Total de faltas',10),('Presença até agora',12),('Faltas que ainda cabem',13),('Sinal da nota',23),('Sinal das faltas',21),*[(x,8) for x in('últ.','ant.','prior.','ordem','nota ok','falta ok')]]):
        cab(d,1,i+1,t);d.column_dimensions[d.cell(1,i+1).column_letter].width=l
    for c in 'QRSTUV':d.column_dimensions[c].hidden=True
    d.row_dimensions[1].height=44;d.freeze_panes='B2'
    for i in range(N):
        r=i+2;x=dados[i] if i<len(dados) else (None,(None,)*4,(None,)*4)
        for c,v in enumerate((x[0],*x[1],*x[2])):cel(d,r,c+1,v,AM,'center',nf='@' if c==0 else '0.0#' if c<5 else '0')
        for c,v in fx(r).items():cel(d,r,'ABCDEFGHIJKLMNOPQRSTUV'.index(c)+1,v,BR,'center',nf={'J':'0.00','M':'0%'}.get(c))
    val(d,f'B2:E{U}','A nota vai de 0 a 10. Se não houve nota, deixe vazio.',type='decimal',operator='between',formula1='0',formula2='10');val(d,f'F2:I{U}','Escreva o número de faltas, inteiro. Quem não faltou recebe 0.',type='whole',operator='between',formula1='0',formula2='600')
    pinta(d,f'O2:O{U}','$O2',SN);pinta(d,f'P2:P{U}','$P2',SF)
    # Painel
    for c,l in zip('ABCDEFG',(22,22,22,22,22,22,22)):p.column_dimensions[c].width=l
    p.merge_cells('A1:F1');cab(p,1,1,'Painel da turma no ano');p['A1'].font=Font(name='Arial',size=15,bold=True,color='FFFFFF');p.row_dimensions[1].height=32
    D=lambda c:f'Dados!${c}$2:${c}${U}'
    for i,(t,v,nf) in enumerate((('Estudantes',f'=SUMPRODUCT(--({D("A")}<>""))','0'),('Média da turma',f'=IF(COUNT({D("J")})=0,"",AVERAGE({D("J")}))','0.0'),('Presença da turma',f'=IF(COUNT({D("M")})=0,"",AVERAGE({D("M")}))','0%'),('Nota abaixo da média',f'=SUMPRODUCT(--(LEFT({D("O")},6)="Abaixo"))','0'),('Aviso de faltas',f'=COUNTIF({D("P")},"Avisar a direção")+COUNTIF({D("P")},"Passou do limite")','0'),('Para olhar primeiro',f'=COUNT({D("T")})','0'))):
        cel(p,3,i+1,t,CZ,'center',b=True);cel(p,4,i+1,v,BR,'center',18,True,AZ,nf)
    p.row_dimensions[3].height=24;p.row_dimensions[4].height=38
    p.merge_cells('A5:F5');cel(p,5,1,'=IF(Regras!B17="Tudo certo","Regras conferidas. Tudo aqui vem da aba Dados: não digite nada nesta aba.","Antes de usar: "&Regras!B17&" (aba Regras).")');p.row_dimensions[5].height=24
    p.conditional_formatting.add('A5',FormulaRule(formula=['LEFT($A$5,5)="Antes"'],fill=F(LR)))
    for i,t in enumerate(('Período','Média','Abaixo da média','Presença')):cab(p,7,i+1,t)
    for i in range(4):
        r=8+i;n,f=D('BCDE'[i]),D('FGHI'[i]);au=f'Regras!${"BCDE"[i]}$12';cel(p,r,1,PER[i],CZ,b=True)
        cel(p,r,2,f'=IF(COUNTIFS({D("U")},1,{n},">=0")=0,"",SUMIFS({n},{D("U")},1)/COUNTIFS({D("U")},1,{n},">=0"))',al='center',nf='0.0')
        cel(p,r,3,f'=IF(B{r}="","",SUMPRODUCT(({D("U")}=1)*({n}<>"")*({n}<{MIN})))',al='center',nf='0')
        cel(p,r,4,f'=IF(OR(N({au})=0,COUNTIFS({D("V")},1,{f},">=0")=0),"",1-SUMIFS({f},{D("V")},1)/(COUNTIFS({D("V")},1,{f},">=0")*{au}))',al='center',nf='0%')
    apoio(p,16,8,(2,4));graf(p,'A13','Média da turma em cada período',[2],17,20,10,'0.0;;;',['2A78D6'],0);graf(p,'D13','Presença da turma em cada período',[4],17,20,1,'0%;;;',['2A78D6'],0)
    L0=30
    for i,t in enumerate(('Olhar primeiro','Sinal da nota','Sinal das faltas','Média até agora','Presença até agora','Faltas que ainda cabem')):cab(p,L0,i+1,t)
    for k in range(N):
        r=L0+1+k;m=f'MATCH({k+1},{D("T")},0)'
        for i,(c,nf) in enumerate((('A','@'),('O',None),('P',None),('J','0.00'),('M','0%'),('N','0'))):
            e=f'INDEX({D(c)},{m})';cel(p,r,i+1,f'=IFERROR(IF({e}="",{chr(34)+"sem código"+chr(34) if i==0 else chr(34)*2},{e}),"")',al='center',b=i==0,nf=nf)
    pinta(p,f'B{L0+1}:B{L0+N}',f'$B{L0+1}',SN);pinta(p,f'C{L0+1}:C{L0+N}',f'$C{L0+1}',SF);p.print_title_rows='1:1'
    for r in [*range(7,12),*range(L0,L0+N+1)]:p.row_dimensions[r].height=30 if r==L0 else 20
    # Aluno
    for c,l in zip('ABCDEF',(28,22,22,22,22,22)):a.column_dimensions[c].width=l
    a.merge_cells('A1:F1');cab(a,1,1,'Um estudante de cada vez');a['A1'].font=Font(name='Arial',size=15,bold=True,color='FFFFFF');a.row_dimensions[1].height=32
    M=f'MATCH($B$3,{D("A")},0)';ok=f'AND($B$3<>"",SUMPRODUCT(--({D("A")}=$B$3))=1)'
    cel(a,3,1,'Código do estudante',CZ,b=True);cel(a,3,2,alvo if alvo is not None else ('A03' if ex else None),AM,'center',14,True,nf='@');a.merge_cells('C3:F3')
    cel(a,3,3,f'=IF($B$3="","Escolha um código da aba Dados",IF({ok},"Código encontrado",IF(SUMPRODUCT(--({D("A")}=$B$3))>1,"Código repetido na aba Dados","Código não encontrado na aba Dados")))',b=True)
    val(a,'B3','Escolha um código da lista.',type='list',formula1=f'Dados!$A$2:$A${U}')
    for i,t in enumerate(('Período','Nota do estudante','Média da turma','Faltas','Aulas dadas','Presença')):cab(a,5,i+1,t)
    for i in range(4):
        r=6+i;n,f=f'INDEX({D("BCDE"[i])},{M})',f'INDEX({D("FGHI"[i])},{M})';un,uf=f'INDEX({D("U")},{M})=1',f'INDEX({D("V")},{M})=1'
        cel(a,r,1,PER[i],CZ,b=True);cel(a,r,2,f'=IF({ok},IF({un},IF({n}="","",{n}),""),"")',al='center',nf='0.0#');cel(a,r,3,f'=Painel!B{8+i}',al='center',nf='0.0')
        cel(a,r,4,f'=IF({ok},IF({uf},IF({f}="","",{f}),""),"")',al='center',nf='0');cel(a,r,5,f'=IF(Regras!{"BCDE"[i]}12="","",Regras!{"BCDE"[i]}12)',al='center',nf='0')
        cel(a,r,6,f'=IF(OR(D{r}="",N(E{r})=0),"",1-D{r}/E{r})',al='center',nf='0%')
    apoio(a,14,6,(2,3,6));graf(a,'A11','Notas: estudante e turma',[2,3],15,18,10,'0.0;;;',['2A78D6','EB6834'],1);graf(a,'D11','Presença do estudante',[6],15,18,1,'0%;;;',['2A78D6'],0)
    for r in range(5,10):a.row_dimensions[r].height=20
    I=lambda c:f'INDEX({D(c)},{M})';cad=lambda S,k,x:''.join(f'IF({x}="{s}","{v[k]}",' for s,v in S.items())+'""'+')'*len(S)
    cab(a,28,1,'O que os números mostram');a.merge_cells('B28:D28');cab(a,28,2,'Em palavras');a.merge_cells('E28:F28');cab(a,28,5,'Uma pergunta para começar')
    for r,c,S,t in((29,'O',SN,'Nota'),(30,'P',SF,'Faltas')):
        cel(a,r,1,f'=IF({ok},"{t}: "&{I(c)},"{t}")',CZ,b=True);a.merge_cells(f'B{r}:D{r}');a.merge_cells(f'E{r}:F{r}');cel(a,r,2,f'=IF({ok},{cad(S,1,I(c))},"")');cel(a,r,5,f'=IF({ok},{cad(S,2,I(c))},"")');a.row_dimensions[r].height=44
    cel(a,31,1,'Resumo do ano',CZ,b=True);a.merge_cells('B31:F31')
    cel(a,31,2,f'=IF({ok},"Média até agora: "&IF({I("J")}="","sem nota",FIXED({I("J")},1))&". Total de faltas: "&IF({I("L")}="","não lançado",{I("L")})&". Presença: "&IF({I("M")}="","não calculada",ROUND({I("M")}*100,0)&"%")&IF({I("N")}="",".",". Ainda cabem no ano: "&{I("N")}&" faltas."),"")');a.row_dimensions[31].height=34
    cel(a,32,1,'Lembre',CZ,b=True);a.merge_cells('B32:F32');cel(a,32,2,'Os números não contam o motivo. Ouça o estudante antes de concluir. Não mostre esta tela para outra família.');a.row_dimensions[32].height=34
    # Como usar
    h.column_dimensions['A'].width=115
    T=['Como usar o Painel de Desempenho e Frequência','1. Aba Regras: escreva a média, as aulas previstas no ano e as aulas já dadas. A linha Situação das regras precisa ficar verde.','2. Aba Dados: preencha só o amarelo. Uma linha por estudante, com código, nunca com nome.','3. Nota que não existe fica vazia. Falta é diferente: quem não faltou recebe 0. Vazio quer dizer que você ainda não lançou.','4. Aba Painel: veja a turma e a lista Olhar primeiro. Ela já vem em ordem: dados para corrigir, depois faltas e notas.','5. Aba Aluno: escolha um código e veja o ano dele. Use antes de uma conversa.','De onde vem a nota: use a nota final de cada período, já com a recuperação. Pode sair da Planilha de Notas do kit.','A média do painel é simples: soma as notas lançadas e divide. Se a sua escola usa peso por período, a média oficial é outra.','Passou do limite: as faltas nas suas aulas passaram do que cabe no ano. Na lei, a conta é sobre todas as horas do ano, não só as suas. Quem fecha essa conta é a secretaria.','Avisar a direção: a escola deve informar ao Conselho Tutelar os estudantes com faltas acima de 30% do permitido. Exemplo com 160 aulas: permitido 40, aviso a partir de 13. Quem comunica é a escola, não você.','Fonte das regras: LDB, Lei 9.394/1996, artigos 12 (VIII), 24 (VI) e 31 (IV), lidos em planalto.gov.br em 27/12/2026. A sua rede pode ter regras próprias.','Se a turma for de EJA, a distância ou de curso livre, pergunte à secretaria qual regra vale antes de usar os avisos.','Cabem 45 estudantes. Para outra turma, faça uma cópia da versão limpa.','Limites: o painel não sabe se a falta foi justificada, não prevê reprovação e não explica o motivo. Ele só mostra para onde olhar.','O código esconde o nome, mas não garante anonimato. Não compartilhe com link aberto e não cole estes dados em uma IA.']
    if ex:T.insert(1,'Os estudantes deste exemplo são inventados.')
    for i,v in enumerate(T):x=h.cell(i+1,1,v);x.font=Font(name='Arial',size=14 if i==0 else 11,bold=i==0);x.alignment=Alignment(wrap_text=True,vertical='center');h.row_dimensions[i+1].height=36
    for w in wb:
        w.sheet_view.showGridLines=False;w.page_setup.orientation='landscape';w.page_setup.fitToWidth=1;w.page_setup.fitToHeight=0;w.sheet_properties.pageSetUpPr.fitToPage=True
    a.page_setup.fitToHeight=1;d.print_area=f'A1:P{U}';wb.save(arq)
if __name__=='__main__':
    q=sys.argv[1] if len(sys.argv)>1 else os.path.dirname(os.path.abspath(__file__));gera(1,q+'/Painel-de-Desempenho-exemplo.xlsx');gera(0,q+'/Painel-de-Desempenho-limpo.xlsx')
