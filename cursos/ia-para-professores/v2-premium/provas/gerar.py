"""Gerador de Provas A e B (kit): banco de questões, sorteio, duas versões, gabarito e correção. Uso: python gerar.py PASTA"""
import sys,os
from itertools import permutations
sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
from questoes import Q
from openpyxl import Workbook
from openpyxl.styles import Font,PatternFill,Alignment,Border,Side
from openpyxl.worksheet.datavalidation import DataValidation
from openpyxl.formatting.rule import FormulaRule
AZ,AM,CZ,VD,LR,BR='1F3A5F','FFF8E1','E8EDF5','D5EDDB','FFE0C2','FFFFFF';L=Side(style='thin',color='C9D1DC');BD=Border(left=L,right=L,top=L,bottom=L)
F=lambda c:PatternFill('solid',start_color=c,end_color=c)
def cel(w,r,c,v=None,f=BR,al='left',t=11,b=False,cor='000000',va='center',nf=None,bd=BD):
    x=w.cell(r,c,v);x.fill=F(f);x.font=Font(name='Arial',size=t,bold=b,color=cor);x.alignment=Alignment(horizontal=al,vertical=va,wrap_text=True)
    if bd:x.border=bd
    if nf:x.number_format=nf
    return x
cab=lambda w,r,c,v:cel(w,r,c,v,AZ,'center',b=True,cor='FFFFFF')
NB,NQ,NR,NA=60,20,6,45                      # questões no banco, na prova, linhas do pedido, alunos
U=NB+1
PERM=''.join(''.join(p) for p in permutations('ABCD'))
PEDIDO='Sou professor de [disciplina], [ano]. Crie [quantidade] questões de múltipla escolha sobre [assunto]. Responda só com uma tabela de 7 colunas, nesta ordem: assunto, nível, pergunta, resposta certa, errada 1, errada 2, errada 3. Na coluna assunto, escreva sempre: [assunto]. O nível é Fácil, Médio ou Difícil. Cada alternativa errada nasce de um erro comum de aluno. Só uma alternativa pode estar certa e nenhuma pode ter o mesmo valor de outra. As quatro têm tamanho parecido. Não escreva a letra das alternativas. Não use todas as anteriores nem nenhuma das anteriores. Escreva as contas em texto simples, em uma linha.'
def gera(ex,arq):
    wb=Workbook();m=wb.active;m.title='Montar';b,pa,pb,g,k,h,c=(wb.create_sheet(x) for x in('Banco','Prova A','Prova B','Gabarito','Corrigir','Como usar','Contas'))
    # ---------- Banco: A nº, B assunto, C nível, D pergunta, E certa, F-H erradas, I conferi, J situação
    for i,(v,l) in enumerate((('Nº',6),('Assunto',20),('Nível',11),('Pergunta',58),('Resposta certa',22),('Errada 1',20),('Errada 2',20),('Errada 3',20),('Resolvi e conferi',12),('Situação',30))):cab(b,1,i+1,v);b.column_dimensions['ABCDEFGHIJ'[i]].width=l
    for r in range(2,U+1):
        q=Q[r-2] if ex and r-2<len(Q) else None
        cel(b,r,1,r-1,CZ,'center',b=True)
        for i in range(7):cel(b,r,2+i,q[i] if q else None,AM,nf='@')
        cel(b,r,9,'Sim' if q else None,AM,'center')
        alt=[f'TRIM({x}{r}&"")' for x in 'EFGH'];dup='+'.join(f'({alt[i]}={alt[j]})' for i in range(4) for j in range(i+1,4))
        ruim='+'.join(f'ISNUMBER(SEARCH("anteriores",{x}{r}))+ISNUMBER(SEARCH("acima",{x}{r}))' for x in 'EFGH')
        cel(b,r,10,f'=IF(TRIM(B{r}&C{r}&D{r}&E{r}&F{r}&G{r}&H{r})="","",IF(MIN(LEN(TRIM(B{r}&"")),LEN(TRIM(D{r}&"")),{",".join(f"LEN({a})" for a in alt)})=0,"Falta preencher",IF(AND(TRIM(C{r}&"")<>"Fácil",TRIM(C{r}&"")<>"Médio",TRIM(C{r}&"")<>"Difícil"),"Nível: Fácil, Médio ou Difícil",IF({dup}>0,"Alternativa repetida",IF({ruim}>0,"Evite anteriores e acima",IF(SUMPRODUCT(--(TRIM(D$2:D${U}&"")=TRIM(D{r}&"")))>1,"Pergunta repetida",IF(TRIM(I{r}&"")="Sim","Pronta","Resolva e marque Sim")))))))',b=True)
        b.row_dimensions[r].height=32
    b.freeze_panes='E2'
    for rg,li in ((f'C2:C{U}','"Fácil,Médio,Difícil"'),(f'I2:I{U}','"Sim,Não"')):
        dv=DataValidation(type='list',formula1=li,allow_blank=True);b.add_data_validation(dv);dv.add(rg)
    b.conditional_formatting.add(f'J2:J{U}',FormulaRule(formula=['$J2="Pronta"'],fill=F(VD)));b.conditional_formatting.add(f'J2:J{U}',FormulaRule(formula=['AND($J2<>"",$J2<>"Pronta")'],fill=F(LR)))
    # ---------- Montar
    for x,l in zip('ABCDEF',(30,18,14,16,16,40)):m.column_dimensions[x].width=l
    m.merge_cells('A1:F1');cab(m,1,1,'Monte a sua prova');m['A1'].font=Font(name='Arial',size=15,bold=True,color='FFFFFF');m.row_dimensions[1].height=32
    D=[('Título da prova','Avaliação de Matemática'),('Escola','Escola Exemplo (fictícia)'),('Turma','7º ano A'),('Data','15/03/2027'),('Quanto a prova vale',10),('Número do sorteio (1 a 999)',7)]
    for i,(t,v) in enumerate(D):
        r=2+i;cel(m,r,1,t,CZ,b=True);m.merge_cells(f'B{r}:F{r}')
        for x in range(2,7):cel(m,r,x,v if x==2 and ex else None,AM,nf='@' if i<4 else None)
    cab(m,8,1,'O que eu quero na prova');[cab(m,8,i+2,v) for i,v in enumerate(('Nível','Quantas','Pontos de cada','Tem no banco','Situação'))]
    P=[('Frações','Fácil',2,1),('Frações','Médio',2,1),('Porcentagem','Fácil',1,1),('Porcentagem','Médio',2,1),('Área e perímetro','Qualquer',3,1)]
    for i in range(NR):
        r=9+i;v=P[i] if ex and i<len(P) else (None,)*4;cd='CDEFGH'[i];pk='IJKLMN'[i]
        for j in range(4):cel(m,r,1+j,v[j],AM,'left' if j==0 else 'center')
        cel(m,r,5,f'=IF(TRIM(A{r}&"")="","",COUNT(Contas!{cd}$2:{cd}${U}))',al='center')
        cel(m,r,6,f'=IF(TRIM(A{r}&B{r}&C{r}&D{r})="","",IF(TRIM(A{r}&"")="","Escreva o assunto",IF(AND(TRIM(B{r}&"")<>"Fácil",TRIM(B{r}&"")<>"Médio",TRIM(B{r}&"")<>"Difícil",TRIM(B{r}&"")<>"Qualquer"),"Escolha o nível",IF(NOT(ISNUMBER(C{r})),"Diga quantas",IF(OR(C{r}<1,C{r}<>INT(C{r})),"Quantas: número inteiro",IF(NOT(ISNUMBER(D{r})),"Diga os pontos",IF(D{r}<=0,"Diga os pontos",IF(E{r}<C{r},"Faltam "&(C{r}-E{r})&" questões no banco","Pronto"))))))))',b=True)
    cel(m,15,1,'Questões na prova',CZ,b=True);cel(m,15,2,'=SUM(C9:C14)',al='center',b=True);cel(m,16,1,'Soma dos pontos',CZ,b=True);cel(m,16,2,'=ROUND(SUMPRODUCT(N(+Contas!T2:T7),N(+Contas!U2:U7)),2)',al='center',b=True)
    m['B16']='=ROUND(SUMPRODUCT(Contas!T2:T7,Contas!U2:U7),2)'
    for r in (15,16):
        m.merge_cells(f'C{r}:F{r}');[cel(m,r,x) for x in range(3,7)]
    m['C15']=f'=IF(B15>{NQ},"No máximo {NQ} questões",IF(B15<2,"No mínimo 2 questões","Certo"))'
    m['C16']='=IF(NOT(ISNUMBER(B6)),"Escreva quanto a prova vale",IF(ROUND(B6-B16,2)=0,"Certo","A soma deu "&B16&" e a prova vale "&B6))'
    cab(m,17,1,'A prova está pronta?');m.merge_cells('B17:F17');[cel(m,17,x) for x in range(2,7)]
    pronto=[f'IF(NOT(ISNUMBER(B7)),"Escreva o número do sorteio"',f'IF(OR(B7<1,B7>999,B7<>INT(B7)),"Sorteio: número inteiro de 1 a 999"',f'IF(SUMPRODUCT((F9:F14<>"")*(F9:F14<>"Pronto"))>0,"Arrume a linha marcada em laranja"',f'IF(COUNTIF(F9:F14,"Pronto")=0,"Diga o que você quer na prova"',f'IF(C15<>"Certo",C15',f'IF(C16<>"Certo",C16']
    x='"Pronta. Veja as abas Prova A, Prova B e Gabarito."'
    for t in reversed(pronto):x=f'{t},{x})'
    m['B17']='='+x;m['B17'].font=Font(name='Arial',size=12,bold=True)
    cel(m,18,1,'Código desta prova',CZ,b=True);m.merge_cells('B18:F18');[cel(m,18,x) for x in range(2,7)];m['B18']='=IF(Contas!$X$2=1,Contas!$X$6,"")';m['B18'].alignment=Alignment(horizontal='left',vertical='center');m['B18'].font=Font(name='Arial',size=12,bold=True)
    for r in range(2,19):m.row_dimensions[r].height=27
    m.row_dimensions[17].height=34
    for rg,li in (('B9:B14','"Qualquer,Fácil,Médio,Difícil"'),('A9:A14',f'Banco!$B$2:$B${U}')):
        dv=DataValidation(type='list',formula1=li,allow_blank=True,showErrorMessage=rg[0]=='B');m.add_data_validation(dv);dv.add(rg)
    for rg,a in (('F9:F14','$F9'),('C15:F16','$C15'),('B17:F17','LEFT($B17,6)')):
        ok={'$F9':'"Pronto"','$C15':'"Certo"'}.get(a,'"Pronta"')
        m.conditional_formatting.add(rg,FormulaRule(formula=[f'{a}={ok}'],fill=F(VD)));m.conditional_formatting.add(rg,FormulaRule(formula=[f'AND({a}<>"",{a}<>{ok})'],fill=F(LR)))
    # ---------- Contas (não mexer)
    S='$X$3'
    for i,v in enumerate(['Pode usar','Sorteio']+[f'Serve {i}' for i in range(1,7)]+[f'Sai {i}' for i in range(1,7)]+['Linha','Ordem','Lugar na A','Marca do texto','','Quantas','Pontos','','','Valor']):
        if v:cab(c,1,i+1,v)
    for i in range(NR):c.cell(2+i,20,f'=IF(ISNUMBER(Montar!C{9+i}),Montar!C{9+i},0)');c.cell(2+i,21,f'=IF(ISNUMBER(Montar!D{9+i}),Montar!D{9+i},0)')
    for i,(t,f) in enumerate((('Prova pronta','=IF(LEFT(Montar!B17,6)="Pronta",1,0)'),('Sorteio','=IF(ISNUMBER(Montar!B7),INT(ABS(Montar!B7)),1)'),('N','=IF(X2=1,Montar!B15,0)'),('Troca de lugar na B','=INT(X4/2)'),('Código','=IF(X2=1,1000+MOD(SUMPRODUCT(R2:R%d,Q2:Q%d)+SUMPRODUCT(AC2:AC21,AH2:AH21)+X7*31+X3*17+ROUND(Montar!B16*100,0),8999),"")'%(U,U)),('Troca de letra na B','=IF(X2=1,IF(AND(X9<=X10,X9<=X11),1,IF(X10<=X11,2,3)),1)'),('','')
        ,*((f'Letras iguais com troca {d}',f'=SUMPRODUCT((AA2:AA21>0)*(AI2:AI21=MID("ABCDABCD",AK2:AK21+{d},1)))') for d in (1,2,3)))):
        c.cell(2+i,23,t or None);c.cell(2+i,24,f or None)
    for r in range(2,U+1):
        c.cell(r,1,f'=IF(Banco!J{r}="Pronta",1,0)');i=r-1
        c.cell(r,2,f'=IF(A{r}=1,MOD(({i}+13)*({i}+{S}*31)*7919+{S}*{S}*101+{i}*{i}*{i}*{S},9973)*100+{i},"")')
        for j in range(NR):
            cd,pk='CDEFGH'[j],'IJKLMN'[j];mr=9+j;antes='' if j==0 else f',SUM(I{r}:{"IJKLMN"[j-1]}{r})=0'
            c[f'{cd}{r}']=f'=IF(AND($A{r}=1,OR(TRIM(Montar!$A${mr}&"")=TRIM(Banco!$B{r}&""),TRIM(Montar!$A${mr}&"")="Qualquer"),OR(TRIM(Montar!$B${mr}&"")="Qualquer",TRIM(Montar!$B${mr}&"")=TRIM(Banco!$C{r}&"")){antes}),$B{r},"")'
            c[f'{pk}{r}']=f'=IF(ISNUMBER({cd}{r}),IF(COUNTIF({cd}$2:{cd}${U},"<"&{cd}{r})<$T${2+j},1,0),0)'
        c[f'O{r}']=f'=I{r}+2*J{r}+3*K{r}+4*L{r}+5*M{r}+6*N{r}'
        c[f'P{r}']=f'=IF(AND(O{r}>0,$X$2=1),O{r}*1000000+B{r},"")';c[f'Q{r}']=f'=IF(ISNUMBER(P{r}),COUNTIF(P$2:P${U},"<"&P{r})+1,0)'
        tx='&"|"&'.join(f'Banco!{x}{r}' for x in 'EFGHD')
        c[f'R{r}']=f'=IF(Q{r}>0,MOD(SUMPRODUCT(_xlfn.UNICODE(MID({tx}&REPT(" ",400),ROW($1:$400),1))*ROW($1:$400)),99991),0)'
    # por lugar p: Z lugar, AA linha do banco (A), AB letra A, AC nº letra A, AD certa; AE linha do banco (B), AF lugar na A, AG letra B, AH nº letra B; AI letra A; AK nº da letra A da questão que está neste lugar na B
    for i,v in enumerate(['Lugar','Linha A','','Nº letra A','Pontos A','Linha B','Lugar dela na A','Letra B','Nº letra B','Letra A','Pontos B','Nº letra A dela','Giro A','Giro B']):
        if v:cab(c,1,26+i,v)
    for p in range(1,NQ+1):
        r=p+1;c[f'Z{r}']=p;c[f'AA{r}']=f'=IF(Z{r}<=$X$4,MATCH(Z{r},$Q$2:$Q${U},0),0)'
        c[f'AI{r}']=f'=IF(AA{r}=0,"",MID("{PERM}",MOD({S}*7+INT((Z{r}-1)/4)*11+INT({S}/24)*5*INT((Z{r}-1)/4),24)*4+MOD(Z{r}-1,4)+1,1))'
        c[f'AC{r}']=f'=IF(AA{r}=0,0,FIND(AI{r},"ABCD"))';c[f'AD{r}']=f'=IF(AA{r}=0,0,INDEX($U$2:$U$7,INDEX($O$2:$O${U},AA{r})))'
        c[f'AF{r}']=f'=IF(AA{r}=0,0,MOD(Z{r}-1+$X$5,$X$4)+1)';c[f'AE{r}']=f'=IF(AF{r}=0,0,INDEX($AA$2:$AA$21,AF{r}))'
        c[f'AK{r}']=f'=IF(AF{r}=0,1,INDEX($AC$2:$AC$21,AF{r}))';c[f'AG{r}']=f'=IF(AF{r}=0,"",MID("ABCDABCD",AK{r}+$X$7,1))';c[f'AH{r}']=f'=IF(AF{r}=0,0,FIND(AG{r},"ABCD"))';c[f'AJ{r}']=f'=IF(AF{r}=0,0,INDEX($AD$2:$AD$21,AF{r}))'
        c[f'AL{r}']=f'=IF(AA{r}=0,0,MOD(INT(INDEX($B$2:$B${U},AA{r})/100),3))';c[f'AM{r}']=f'=IF(AF{r}=0,0,MOD(INDEX($AL$2:$AL$21,AF{r})+1,3))'
    c['A63']='Esta aba faz as contas da prova. Não mexa aqui.'
    # ---------- Provas
    nb=Border();fio=Border(bottom=Side(style='thin',color='000000'))
    for w,v,ln,nl,gi,pt in ((pa,'A','AA','AC','AL','AD'),(pb,'B','AE','AH','AM','AJ')):
        w.column_dimensions['A'].width=6;w.column_dimensions['B'].width=84
        T=[(f'=IF(Contas!$X$2=1,Montar!B2&"  |  Prova {v}","A prova aparece aqui quando a aba Montar disser Pronta.")',15,True),('=IF(Contas!$X$2=1,Montar!B3&"  |  "&Montar!B4&"  |  "&Montar!B5&"  |  Vale "&Montar!B6&"  |  Código "&Montar!B18,"")',11,False),('=IF(Contas!$X$2=1,"Nome: ____________________________________________________________","")',11,False),('=IF(Contas!$X$2=1,"Marque só uma letra em cada questão.","")',11,False)]
        for i,(f,t,bo) in enumerate(T):w.merge_cells(f'A{i+1}:B{i+1}');cel(w,i+1,1,f,t=t,b=bo,bd=nb);w.row_dimensions[i+1].height=(30,22,30,24)[i]
        for p in range(1,NQ+1):
            r=6+(p-1)*6;w.row_dimensions[r-1].height=9;L_=f'Contas!${ln}${p+1}';cel(w,r,1,f'=IF({L_}>0,"{p}.","")',b=True,al='right',va='top',bd=nb,t=12)
            cel(w,r,2,f'=IF({L_}>0,TRIM(INDEX(Banco!$D$2:$D${U},{L_})&"")&"  ("&Contas!${pt}${p+1}&IF(Contas!${pt}${p+1}>1,"\u00a0pontos)","\u00a0ponto)"),"")',va='top',bd=nb,t=12)
            for j in range(4):
                e=f'MOD(MOD({j+1}-Contas!${nl}${p+1}-1,4)+Contas!${gi}${p+1},3)+2'
                cel(w,r+1+j,1,f'=IF({L_}>0,"{"abcd"[j]})","")',al='right',va='top',bd=nb,t=12);cel(w,r+1+j,2,f'=IF({L_}>0,TRIM(INDEX(Banco!$E$2:$H${U},{L_},IF(Contas!${nl}${p+1}={j+1},1,{e}))&""),"")',va='top',bd=nb,t=12)
        w.print_area=f'A1:B{4+NQ*6}';w.page_setup.paperSize=9;w.page_setup.fitToWidth=1;w.page_setup.fitToHeight=0;w.sheet_properties.pageSetUpPr.fitToPage=True
        w.page_margins.left=w.page_margins.right=.6;w.page_margins.top=w.page_margins.bottom=.6
    # ---------- Gabarito
    for i,(v,l) in enumerate((('Lugar',9),('Prova A',11),('Prova B',11),('',3),('Nº no banco',13),('Assunto',24),('Está na A em',13),('Está na B em',13),('Letra na A',12),('Letra na B',12),('Pontos',10),('Quem acertou',16))):
        g.column_dimensions['ABCDEFGHIJKL'[i]].width=l
        if v:cab(g,2,i+1,v)
    g.merge_cells('A1:L1');cab(g,1,1,None);g['A1']='=IF(Contas!$X$2=1,"Gabarito  |  "&Montar!B2&"  |  Código "&Montar!B18,"O gabarito aparece quando a aba Montar disser Pronta.")';g.row_dimensions[1].height=30
    for p in range(1,NQ+1):
        r=p+2;R=p+1;ok=f'Contas!$AA${R}>0';lb=f'MATCH({p},Contas!$AF$2:$AF$21,0)'
        cel(g,r,1,f'=IF({ok},{p},"")',CZ,'center',b=True);cel(g,r,2,f'=IF({ok},Contas!AI{R},"")',al='center',b=True,t=13);cel(g,r,3,f'=IF({ok},Contas!AG{R},"")',al='center',b=True,t=13)
        cel(g,r,5,f'=IF({ok},Contas!AA{R},"")',al='center');cel(g,r,6,f'=IF({ok},INDEX(Banco!$B$2:$B${U},Contas!AA{R}),"")');cel(g,r,7,f'=IF({ok},{p},"")',al='center');cel(g,r,8,f'=IF({ok},{lb},"")',al='center');cel(g,r,9,f'=IF({ok},Contas!AI{R},"")',al='center');cel(g,r,10,f'=IF({ok},INDEX(Contas!$AG$2:$AG$21,{lb}),"")',al='center');cel(g,r,11,f'=IF({ok},Contas!AD{R},"")',al='center')
        cel(g,r,12,f'=IF({ok},IF(COUNT(Corrigir!$F$5:$F${NA+4})=0,"",SUMPRODUCT((Corrigir!$H$5:$H${NA+4}=1)*(MID(Corrigir!$G$5:$G${NA+4}&REPT(" ",30),IF(Corrigir!$B$5:$B${NA+4}="B",H{r},G{r}),1)=IF(Corrigir!$B$5:$B${NA+4}="B",J{r},I{r})))/COUNT(Corrigir!$F$5:$F${NA+4})),"")',al='center',nf='0%')
        A=f'(Corrigir!$H$5:$H${NA+4}=1)';M=f'Corrigir!$G$5:$G${NA+4}&REPT(" ",30)'
        g.cell(r,12).value=f'=IF({ok},IF(COUNT(Corrigir!$F$5:$F${NA+4})=0,"",SUMPRODUCT({A}*((Corrigir!$B$5:$B${NA+4}="A")*(MID({M},G{r},1)=I{r})+(Corrigir!$B$5:$B${NA+4}="B")*(MID({M},H{r},1)=J{r})))/COUNT(Corrigir!$F$5:$F${NA+4})),"")'
        g.row_dimensions[r].height=21
    g.merge_cells('A24:L24');cel(g,24,1,'=IF(Contas!$X$2=1,"Quem copiar todas as letras da prova do vizinho acerta "&SUMPRODUCT((Contas!AA2:AA21>0)*(Contas!AI2:AI21=Contas!AG2:AG21))&" de "&Contas!X4&".","")',CZ,b=True);g.row_dimensions[24].height=27
    # ---------- Corrigir
    for i,(v,l) in enumerate((('Código do aluno',17),('Prova (A ou B)',12),('Respostas em ordem',34),('Situação',34),('Acertos',11),('Nota',11),('Respostas limpas',3),('ok',3))):
        k.column_dimensions['ABCDEFGH'[i]].width=l;cab(k,4,i+1,v)
    k.column_dimensions['G'].hidden=k.column_dimensions['H'].hidden=True
    k.merge_cells('A1:F1');cab(k,1,1,'Corrija as duas versões');k['A1'].font=Font(name='Arial',size=15,bold=True,color='FFFFFF');k.row_dimensions[1].height=32
    cel(k,2,1,'Código impresso na prova',CZ,b=True);cel(k,2,2,None,AM,'center',b=True);k.merge_cells('C2:F2');[cel(k,2,x,b=True) for x in range(3,7)]
    k['C2']='=IF(Contas!$X$2=0,"Primeiro monte a prova",IF(B2="","Digite o código impresso no alto da prova",IF(B2=Montar!B18,"Certo, é esta prova","Outra prova: o banco ou o pedido mudou depois da impressão")))'
    k.merge_cells('A3:F3');cel(k,3,1,'Escreva as letras em ordem, juntas: ABDC. Questão em branco ou com duas marcas: use um traço.');k.row_dimensions[2].height=40;k.row_dimensions[3].height=30
    ALU=[('T01','A','ABDCCABDDC'),('T02','B','CDBBACDBAA'),('T03','A','ABDACABDBC'),('T04','B','CDABACABAA'),('T05','A','ABCCC-BDDC'),('T06','B','CABBACDBAC'),('T07','A','CDBBACDBAA'),('T08','B','CDBBA')] if ex else [];k['B2']=9897 if ex else None
    for i in range(NA):
        r=5+i;[cel(k,r,x,ALU[i][x-1] if i<len(ALU) else None,AM,'left' if x==3 else 'center',nf='@' if x in(1,3) else None) for x in (1,2,3)]
        cel(k,r,7,f'=UPPER(SUBSTITUTE(SUBSTITUTE(TRIM(C{r}&"")," ",""),".","-"))')
        lim=f'G{r}'
        for z in 'ABCD-':lim=f'SUBSTITUTE({lim},"{z}","")'
        cel(k,r,4,f'=IF(TRIM(A{r}&B{r}&C{r})="","",IF($C$2<>"Certo, é esta prova","Confira o código da prova",IF(TRIM(A{r}&"")="","Falta o código do aluno",IF(SUMPRODUCT(--(TRIM(A$5:A${NA+4}&"")=TRIM(A{r}&"")))>1,"Código de aluno repetido",IF(AND(B{r}<>"A",B{r}<>"B"),"Escolha a prova: A ou B",IF(LEN({lim})>0,"Use só A, B, C, D ou traço",IF(LEN(G{r})<>Contas!$X$4,"São "&LEN(G{r})&" respostas e a prova tem "&Contas!$X$4,"Corrigida")))))))',b=True)
        cel(k,r,8,f'=IF(D{r}="Corrigida",1,0)');base=f'(MID(G{r}&REPT(" ",30),Contas!$Z$2:$Z$21,1)=IF(B{r}="B",Contas!$AG$2:$AG$21,Contas!$AI$2:$AI$21))'
        cl=lambda x,pt='1':f'SUMPRODUCT((Contas!$Z$2:$Z$21<=Contas!$X$4)*(MID(G{r}&REPT(" ",30),Contas!$Z$2:$Z$21,1)=Contas!${x}$2:${x}$21)*{pt})'
        cel(k,r,5,f'=IF(H{r}=1,IF(B{r}="B",{cl("AG")},{cl("AI")}),"")',al='center');cel(k,r,6,f'=IF(H{r}=1,ROUND(IF(B{r}="B",{cl("AG","Contas!$AJ$2:$AJ$21")},{cl("AI","Contas!$AD$2:$AD$21")}),2),"")',al='center',b=True)
        k.row_dimensions[r].height=21
    dv=DataValidation(type='list',formula1='"A,B"',allow_blank=True);k.add_data_validation(dv);dv.add(f'B5:B{NA+4}');k.freeze_panes='A5'
    for a,rg,ok in (('$D5',f'D5:D{NA+4}','"Corrigida"'),('$C$2','C2:F2','"Certo, é esta prova"')):k.conditional_formatting.add(rg,FormulaRule(formula=[f'{a}={ok}'],fill=F(VD)));k.conditional_formatting.add(rg,FormulaRule(formula=[f'AND({a}<>"",{a}<>{ok})'],fill=F(LR)))
    # ---------- Como usar
    T=['Como usar o Gerador de Provas A e B','1. Aba Banco: escreva ou cole as suas questões. Cabem 60. Pode começar com 10.','2. Resolva cada questão. Só depois marque Sim em Resolvi e conferi. Sem o Sim, ela não entra na prova.','3. Aba Montar: preencha os campos amarelos e diga quantas questões quer de cada assunto e nível.','4. Mudou de ideia? Troque o número do sorteio. Saem outras questões, em outra ordem.','5. Abas Prova A e Prova B: selecione da primeira linha até a última questão e imprima só a seleção.','Antes de imprimir, olhe a prova inteira. Texto cortado: selecione as linhas e ajuste a altura aos dados. Questão partida entre duas páginas: aumente a linha vazia antes dela.','6. Imprima também o Gabarito. Guarde as provas em PDF antes de mudar qualquer coisa no banco.','7. Aba Corrigir: digite o código impresso na prova, a versão e as letras de cada aluno. A nota aparece ao lado.','O que muda da A para a B: a ordem das questões e a letra da resposta certa. As questões são as mesmas, então a dificuldade é igual.','Regra com assunto específico vem antes de regra com Qualquer. Assim, uma não pega a questão da outra.','Cuidado: use código de aluno, nunca nome, na aba Corrigir. O nome fica só no papel.',
       'Limites: até 20 questões, só múltipla escolha com 4 alternativas e sem imagem. Se a questão tem figura, cole a figura depois, nas duas provas.','A planilha vê alternativa repetida se o texto for igual. Ela não percebe que 1/2 e 2/4 valem o mesmo. Isso é com você.','Por que resolver antes: no nosso teste, a IA gratuita fez 16 questões e errou a resposta certa de uma. Ela disse que o quarto minguante vem 14 dias depois da lua nova. São cerca de 22 dias.','Para pedir questões à IA, copie o pedido abaixo, troque os colchetes e cole a tabela na aba Banco, a partir da coluna Assunto, sem a linha de títulos. Use colar especial, só valores.',PEDIDO]
    h.column_dimensions['A'].width=115
    for i,v in enumerate(T):x=h.cell(i+1,1,v);x.font=Font(name='Arial',size=14 if i==0 else 11,bold=i==0);x.alignment=Alignment(wrap_text=True,vertical='center');h.row_dimensions[i+1].height=100 if v==PEDIDO else 36
    h.cell(len(T),1).fill=F(CZ)
    for w in wb:w.sheet_view.showGridLines=False
    for w,cor in ((m,'F4A300'),(b,'F4A300'),(pa,'2E7D32'),(pb,'2E7D32'),(g,'2E7D32'),(k,'F4A300'),(h,'1F3A5F'),(c,'9E9E9E')):w.sheet_properties.tabColor=cor
    wb.save(arq)
if __name__=='__main__':
    p=sys.argv[1] if len(sys.argv)>1 else os.path.dirname(os.path.abspath(__file__));gera(1,p+'/Gerador-de-Provas-A-e-B-exemplo.xlsx');gera(0,p+'/Gerador-de-Provas-A-e-B-limpo.xlsx')
