"""Planilha de Jogos: 12 perguntas viram jogo em equipes (Painel) e cartelas de bingo. Uso: python gerar.py PASTA"""
import sys,os,random
from openpyxl import Workbook
from openpyxl.styles import Font,PatternFill,Alignment,Border,Side
from openpyxl.worksheet.datavalidation import DataValidation
from openpyxl.worksheet.pagebreak import Break
from openpyxl.formatting.rule import FormulaRule
AZ,AM,CZ,BR=[PatternFill('solid',fgColor=c) for c in ('1F3A5F','FFF8E1','EDF0F7','FFFFFF')]
VD,VM,LA=[PatternFill('solid',bgColor=c) for c in ('D9EFDE','F8D3D6','FFE5C4')]
fi=Border(*[Side(style='thin',color='D0D5DD')]*4);gr=Border(*[Side(style='medium',color='1F3A5F')]*4)
N=12;K=40;L='ABCD'
def cel(w,r,c,v=None,f=AM,al='center',t=11,b=False,cor='000000'):
    x=w.cell(r,c,v);x.fill=f;x.border=fi;x.font=Font(name='Arial',size=t,bold=b,color=cor);x.alignment=Alignment(horizontal=al,vertical='center',wrap_text=True);return x
def cab(w,r,c,v):return cel(w,r,c,v,AZ,b=True,cor='FFFFFF')
def larg(w,ls):
    for i,l in enumerate(ls):w.column_dimensions[chr(65+i)].width=l
def sorteio():
    """Letra certa: 3 vezes cada, sem 3 iguais seguidas. Cartelas: 40 conjuntos diferentes de 9 respostas."""
    r=random.Random(18)
    while 1:
        ls=[0,1,2,3]*3;r.shuffle(ls)
        if all(not ls[i]==ls[i+1]==ls[i+2] for i in range(N-2)):break
    o=[]
    for p in ls:
        e=[3,4,5];r.shuffle(e);e.insert(p,2);o.append(e)
    vis=set();c=[]
    while len(c)<K:
        s=r.sample(range(1,N+1),9)
        if frozenset(s) not in vis:vis.add(frozenset(s));c.append(s)
    return ls,o,c
def gera(ex,arq,conferidas=0):
    ls,ordem,cart=sorteio();wb=Workbook();w=wb.active;w.title='Perguntas';u=N+1
    for i,c in enumerate(['Pergunta','Resposta certa','Errada 1','Errada 2','Errada 3','Por quê','Conferência','Eu conferi'],1):cab(w,1,i,c)
    larg(w,[46,19,19,19,19,46,24,12]);w.row_dimensions[1].height=28;w.freeze_panes='A2'
    for r in range(2,u+1):
        v=ex[r-2] if ex else [None]*6;w.row_dimensions[r].height=32
        for c in range(1,7):cel(w,r,c,v[c-1],al='left' if c in(1,6) else 'center')
        cel(w,r,7,f'=IF(COUNTA(A{r}:F{r})=0,"",IF(COUNTA(A{r}:F{r})<6,"Falta preencher",IF(COUNTIF(B$2:B${u},B{r})>1,"Resposta repetida",IF(SUMPRODUCT(COUNTIF(B{r}:E{r},B{r}:E{r}))>4,"Alternativas iguais",IF(ISNUMBER(SEARCH(B{r},A{r})),"A pergunta entrega a resposta",IF(LEN(B{r})>30,"Resposta longa",IF(H{r}="Sim","Pronta","Leia e marque")))))))',CZ)
        cel(w,r,8,'Sim' if r-2<conferidas else None)
    d=DataValidation(type='list',formula1='"Sim"',allow_blank=True,showErrorMessage=True,errorTitle='Eu conferi',error='Escolha Sim depois de ler a linha inteira.');w.add_data_validation(d);d.add(f'H2:H{u}')
    for f,p in [('G2="Pronta"',VD),('G2="Leia e marque"',LA),('AND(G2<>"",G2<>"Pronta",G2<>"Leia e marque")',VM)]:w.conditional_formatting.add(f'G2:G{u}',FormulaRule(formula=[f],fill=p))
    # Sorteio: posição das alternativas (fixo, para a letra certa não mudar durante o jogo)
    z=wb.create_sheet('Sorteio')
    for i,c in enumerate(['Letra certa','A','B','C','D'],1):cab(z,1,i,c)
    for r in range(N):
        for c,v in enumerate([L[ls[r]]]+ordem[r],1):cel(z,r+2,c,v,CZ)
    z.sheet_state='hidden'
    # Painel: a pergunta à esquerda e o placar à direita
    p=wb.create_sheet('Painel',1);larg(p,[9,66,2,12]+[5]*N+[9]);p.sheet_view.showGridLines=False;fim=chr(68+N);tot=chr(69+N)
    q=lambda c:f'INDEX(Perguntas!${c}$2:${c}${u},$A$2)'
    cab(p,1,1,'Nº');cab(p,1,2,'Escreva o número da pergunta na célula amarela').alignment=Alignment(horizontal='left',vertical='center')
    cel(p,2,1,1 if conferidas else None,t=20,b=True)
    cel(p,2,2,f'=IF($A$2="","",IF({q("G")}="Pronta",{q("A")},"Esta pergunta ainda não está pronta"))',BR,'left',16,True,'1F3A5F')
    for i in range(4):
        cel(p,3+i,1,L[i],CZ,t=18,b=True);cl=chr(66+i)
        cel(p,3+i,2,f'=IF($A$2="","",IF({q("G")}="Pronta",INDEX(Perguntas!$A$2:$F${u},$A$2,INDEX(Sorteio!${cl}$2:${cl}${u},$A$2)),""))',BR,'left',18)
    cel(p,7,1,None,t=20,b=True)
    cel(p,7,2,f'=IF($A$2="","",IF($A$7<>$A$2,"Para ver a resposta, repita o número na célula amarela ao lado",IF({q("G")}="Pronta",INDEX(Sorteio!$A$2:$A${u},$A$2)&") "&{q("B")}&". "&{q("F")},"")))',CZ,'left',13)
    p.row_dimensions[1].height=22;p.row_dimensions[2].height=54;p.row_dimensions[7].height=60
    for r in range(3,7):p.row_dimensions[r].height=33
    p.conditional_formatting.add('A3:B6',FormulaRule(formula=[f'AND($A$2<>"",$A$7=$A$2,$A3=INDEX($E$8:${fim}$8,$A$2))'],fill=VD))
    p.merge_cells(f'D1:{tot}1');cab(p,1,4,'Placar: depois da resposta, escreva a letra que cada equipe mostrou')
    cab(p,2,4,'Pergunta');cab(p,2,5+N,'Pontos');cel(p,7,4,'Depois do jogo',CZ,b=True);cel(p,7,5+N,None,CZ)
    for t in range(4):
        cel(p,3+t,4,f'Equipe {t+1}',AM,b=True);cel(p,3+t,5+N,f'=SUMPRODUCT((E{3+t}:{fim}{3+t}<>"")*(E{3+t}:{fim}{3+t}=E$8:{fim}$8))',CZ,t=18,b=True)
        for n in range(N):cel(p,3+t,5+n,t=14,b=True)
    for n in range(N):
        c=chr(69+n);cab(p,2,5+n,n+1);p.cell(8,5+n,f'=Sorteio!A{n+2}')
        x=cel(p,7,5+n,f'=IF(COUNTA({c}3:{c}6)=0,"",IF(2*COUNTIF({c}3:{c}6,{c}8)<=COUNTA({c}3:{c}6),"Retomar","Foi bem"))',CZ,t=11,b=True);x.alignment=Alignment(textRotation=90,horizontal='center',vertical='center')
    p.row_dimensions[8].hidden=True
    p.conditional_formatting.add(f'E3:{fim}6',FormulaRule(formula=['AND(E3<>"",E3=E$8)'],fill=VD));p.conditional_formatting.add(f'E3:{fim}6',FormulaRule(formula=['AND(E3<>"",E3<>E$8)'],fill=VM));p.conditional_formatting.add(f'E7:{fim}7',FormulaRule(formula=['E7="Retomar"'],fill=LA))
    d=DataValidation(type='whole',operator='between',formula1='1',formula2=str(N),allow_blank=True,showErrorMessage=True,errorTitle='Número da pergunta',error='Escreva um número de 1 a 12.');p.add_data_validation(d);d.add('A2');d.add('A7')
    d=DataValidation(type='list',formula1='"A,B,C,D"',allow_blank=True,showDropDown=True,showErrorMessage=True,errorTitle='Letra da equipe',error='Escreva A, B, C ou D.');p.add_data_validation(d);d.add(f'E3:{fim}6')
    # Bingo: 4 cartelas por folha A4
    b=wb.create_sheet('Bingo',2);larg(b,[17,17,17,4,17,17,17]);b.sheet_view.showGridLines=False
    for k,s in enumerate(cart):
        r0=1+(k//2)*6;c0=1+(k%2)*4
        b.merge_cells(start_row=r0,start_column=c0,end_row=r0,end_column=c0+2);cab(b,r0,c0,f'Bingo da revisão · cartela {k+1}\nMarque a resposta de cada pergunta. Encheu a cartela? Explique três respostas.');b.row_dimensions[r0].height=70 # alto de propósito: o próximo título não cabe na folha e as cartelas não são cortadas
        cel(b,r0+4,c0,'Nome:',BR,'left',10);b.merge_cells(start_row=r0+4,start_column=c0,end_row=r0+4,end_column=c0+2);b.row_dimensions[r0+4].height=26;b.row_dimensions[r0+5].height=30
        for j,n in enumerate(s):
            x=cel(b,r0+1+j//3,c0+j%3,f'=IF(Perguntas!$G${n+1}="Pronta",Perguntas!$B${n+1},"")',BR,t=12,b=True);x.border=gr;b.row_dimensions[r0+1+j//3].height=88
        if k%4==3 and k<K-1:b.row_breaks.append(Break(id=r0+5))
    b.page_setup.paperSize=9;b.page_setup.fitToWidth=1;b.page_setup.fitToHeight=0;b.sheet_properties.pageSetUpPr.fitToPage=True;b.print_options.horizontalCentered=True
    b.page_margins.left=b.page_margins.right=.4;b.page_margins.top=b.page_margins.bottom=.5
    h=wb.create_sheet('Como usar');h.column_dimensions['A'].width=115
    T=['Planilha de Jogos','1. Peça as 12 perguntas à IA com o pedido da aula. Copie a tabela dela e cole na célula A1 da aba Perguntas.','2. A coluna Conferência avisa: falta preencher, resposta repetida, alternativas iguais, pergunta que entrega a resposta e resposta longa.','3. Leia cada linha. Procure uma errada que também poderia estar certa. Corrija e só então escolha Sim em Eu conferi.','Jogo em equipes (aba Painel, no projetor)','4. Cada equipe tem quatro papéis: A, B, C e D. Escreva o número da pergunta e leia em voz alta. No sinal, todas levantam a letra juntas.','5. Repita o número na célula amarela de baixo: a resposta aparece com a explicação. Depois, escreva a letra de cada equipe no placar.','6. Retomar aparece quando metade das equipes, ou mais, errou. É o assunto para voltar antes da prova.','Bingo (aba Bingo, no papel)','7. Imprima só a aba Bingo, em folha A4, com a escala Ajustar à largura e as margens Normal: saem 4 cartelas por folha. São 40 cartelas diferentes.','8. Sorteie um número de 1 a 12 e leia a pergunta, nunca a resposta. Quem tem a resposta marca. Ganha quem encher a cartela e explicar três respostas, à escolha da turma.','Cuidados','A planilha confere palavras iguais. Ela não sabe se o conteúdo está certo nem percebe sinônimos: isso é com você.','Não escreva nome de aluno na planilha: use Equipe 1, Equipe 2. O nome vai só na cartela de papel.','Nas 12 linhas prontas, o jogo fica completo. Linha que não está pronta aparece vazia na cartela.']
    for i,t in enumerate(T,1):
        g=t in('Planilha de Jogos','Cuidados') or t.startswith(('Jogo em','Bingo (')) ;x=h.cell(i,1,t);x.font=Font(name='Arial',size=16 if i==1 else 11,bold=g,color='1F3A5F' if g else '000000');x.alignment=Alignment(wrap_text=True,vertical='top')
    wb.save(arq)
# Tabela da conversa gravada na aula 18, com as quatro correções do professor
EX=[
('Qual rio tornou possível a agricultura no deserto egípcio?', 'Rio Nilo', 'Rio Tigre', 'Rio Jordão', 'Rio Indo', 'As cheias anuais do Nilo fertilizavam as margens e permitiam o cultivo.'),
('Como era chamado o governante máximo do Egito Antigo?', 'Faraó', 'Vizir', 'Escriba', 'Sacerdote', 'O faraó concentrava poderes políticos, militares e religiosos.'),
('Qual sistema de escrita usava desenhos e símbolos sagrados?', 'Hieróglifos', 'Escrita cuneiforme', 'Alfabeto fenício', 'Runas nórdicas', 'Os egípcios combinavam sinais figurativos e fonéticos em templos e túmulos.'),
('Com que planta do Nilo os egípcios faziam folhas para escrever?', 'Papiro', 'Bambu', 'Oliveira', 'Trigo', 'As fibras do caule do papiro eram prensadas para formar folhas de escrita.'),
('Qual grande monumento servia de túmulo real para faraós?', 'Pirâmide', 'Zigurate', 'Coliseu', 'Acrópole', 'As pirâmides protegiam o corpo do faraó e seus bens para a vida após a morte.'),
('Como se chamava o processo de conservar corpos para o além?', 'Mumificação', 'Cremação', 'Fossilização', 'Incineração', 'A mumificação evitava a decomposição e preservava o corpo para a alma.'),
('Qual deus egípcio era associado ao sol e à criação?', 'Rá', 'Anúbis', 'Osíris', 'Thoth', 'Rá representava o sol que percorria o céu todos os dias.'),
('Qual deus com cabeça de chacal guiava almas no julgamento?', 'Anúbis', 'Ísis', 'Seth', 'Bastet', 'Anúbis acompanhava a pesagem do coração no tribunal de Osíris.'),
('Qual grupo social registrava impostos, leis e colheitas?', 'Escribas', 'Camponeses', 'Artesãos', 'Soldados', 'Poucos dominavam a escrita, o que tornava os escribas essenciais ao Estado.'),
('Qual pedra ajudou a decifrar os hieróglifos egípcios?', 'Pedra de Roseta', 'Estela de Hamurabi', 'Disco de Festos', 'Pedra da Lua', 'Ela trazia o mesmo texto em três escritas, incluindo grego antigo.'),
('Que liga de cobre e estanho era usada em ferramentas e armas?', 'Bronze', 'Alumínio', 'Titânio', 'Platina', 'A liga de cobre e estanho era mais resistente que o cobre puro.'),
('Qual era o principal alimento básico dos trabalhadores egípcios?', 'Pão', 'Batata', 'Milho', 'Arroz', 'O pão de trigo ou cevada acompanhava cerveja na dieta diária.')]
if __name__=='__main__':
    a=sys.argv[1];os.makedirs(a,exist_ok=True);gera(EX,a+'/Planilha-de-Jogos-exemplo.xlsx',12);gera(None,a+'/Planilha-de-Jogos-limpa.xlsx')
