"""Planejador BNCC: gera exemplo (Geografia, 6º ano) e versão limpa. Uso: python gerar.py PASTA"""
import json,sys,os
from openpyxl import Workbook
from openpyxl.styles import Font,PatternFill,Alignment,Border,Side
from openpyxl.worksheet.datavalidation import DataValidation
from openpyxl.formatting.rule import FormulaRule
aqui=os.path.dirname(os.path.abspath(__file__));H=json.load(open(aqui+'/bncc-fundamental.json'));K=sorted(H);N=len(K)+1
AZ,AM,CZ=PatternFill('solid',fgColor='1F3A5F'),PatternFill('solid',fgColor='FFF8E1'),PatternFill('solid',fgColor='EDF0F7')
VD,VM,LA=[PatternFill('solid',bgColor=c) for c in ('D9EFDE','F8D3D6','FFE5C4')]
fi=Border(*[Side(style='thin',color='D0D5DD')]*4);MAXN=max(int(k[6:]) for k in K)
def folha(wb,nome,cab,larg):
    w=wb.create_sheet(nome)
    for i,(c,l) in enumerate(zip(cab,larg),1):
        x=w.cell(1,i,c);x.fill=AZ;x.font=Font(name='Arial',bold=True,color='FFFFFF',size=11);x.alignment=Alignment(horizontal='center',vertical='center',wrap_text=True);w.column_dimensions[chr(64+i)].width=l
    w.row_dimensions[1].height=30;w.freeze_panes='A2';return w
def cel(w,r,c,v=None,f=AM,al='left'):
    x=w.cell(r,c,v);x.fill=f;x.border=fi;x.font=Font(name='Arial',size=11);x.alignment=Alignment(horizontal=al,vertical='center',wrap_text=True);return x
def cor(w,faixa,cond): 
    for f,p in cond:w.conditional_formatting.add(faixa,FormulaRule(formula=[f],fill=p))
LIN=16
def gera(ex,arq):
    wb=Workbook();wb.remove(wb.active)
    a=folha(wb,'Ano',['Bimestre','Tema','Códigos da BNCC','Conteúdo','Avaliação','Recuperação','Total','Aulas que tenho','Conferência'],[11,36,34,11,12,16,9,13,18])
    for r in range(2,6):
        v=ex['ano'][r-2] if ex else [f'{r-1}º',None,None,None,None,None,None,None]
        for c in range(1,9):cel(a,r,c,v[c-1],AM,'left' if c in(2,3) else 'center')
        cel(a,r,9,f'=IF(COUNT(D{r}:F{r})=0,"",IF(COUNT(D{r}:H{r})<5,"Falta número",IF(SUM(D{r}:F{r})<>G{r},"A soma não bate",IF(G{r}=H{r},"Fechou",IF(G{r}<H{r},"Sobram "&(H{r}-G{r}),"Passou "&(G{r}-H{r}))))))',CZ,'center');a.row_dimensions[r].height=34
    cor(a,'I2:I5',[('I2="Fechou"',VD),('AND(I2<>"",I2<>"Fechou")',VM)])
    dv=DataValidation(type='whole',operator='between',formula1='0',formula2='200',allow_blank=True,showErrorMessage=True,errorTitle='Confira o valor',error='Escreva só o número de aulas, de 0 a 200.');a.add_data_validation(dv);dv.add('D2:H5')
    for b in range(1,5):
        w=folha(wb,f'Bim {b}',['Semana','Assunto','Código','Atividade','Aulas','Texto oficial da BNCC','Combina?'],[9,32,13,38,8,54,12])
        for r in range(2,LIN+2):
            v=ex['sem'][r-2] if ex and b==1 and r-2<len(ex['sem']) else [None]*5
            for c in range(1,6):cel(w,r,c,v[c-1],AM,'left' if c in(2,4) else 'center')
            cod=f'SUBSTITUTE(SUBSTITUTE(TRIM(C{r}),"(",""),")","")'
            cel(w,r,6,f'=IF(TRIM(C{r})="","",IF(LEN({cod})<>8,"Escreva um código só, como EF06GE01",IFERROR(INDEX(BNCC!$B$2:$B${N},MATCH({cod},BNCC!$A$2:$A${N},0)),"Este código não existe na BNCC do Ensino Fundamental")))',CZ)
            cel(w,r,7,(v[5] if len(v)>5 else None),AM,'center')
        cor(w,f'F2:F{LIN+1}',[('OR(LEFT(F2,11)="Este código",LEFT(F2,10)="Escreva um")',VM)]);cor(w,f'G2:G{LIN+1}',[('G2="Sim"',VD),('G2="Não"',VM)])
        dv=DataValidation(type='list',formula1='"Sim,Não"',allow_blank=True,showErrorMessage=True,errorTitle='Confira o valor',error='Escolha Sim ou Não.');w.add_data_validation(dv);dv.add(f'G2:G{LIN+1}')
        dv=DataValidation(type='whole',operator='between',formula1='0',formula2='60',allow_blank=True,showErrorMessage=True,errorTitle='Confira o valor',error='Escreva só o número de aulas, de 0 a 60.');w.add_data_validation(dv);dv.add(f'E2:E{LIN+1}')
        r=LIN+2;cel(w,r,4,'Aulas no bimestre',CZ,'right').font=Font(name='Arial',size=11,bold=True);cel(w,r,5,f'=SUM(E2:E{LIN+1})',CZ,'center')
        cel(w,r,6,f'=IF(E{r}=0,"",IF(N(Ano!H{b+1})=0,"Preencha as aulas na aba Ano",IF(E{r}=Ano!H{b+1},"Fechou com a aba Ano",IF(E{r}<Ano!H{b+1},"Sobram "&(Ano!H{b+1}-E{r}),"Passou "&(E{r}-Ano!H{b+1})))))',CZ)
    c=folha(wb,'Cobertura',['Código','No plano do ano','Nas semanas','Situação','Texto oficial da BNCC'],[13,12,12,22,90])
    c['G1']='Ano e disciplina';c['G1'].font=Font(name='Arial',bold=True,size=11);cel(c,2,7,'EF06GE' if ex else None,AM,'center');c.column_dimensions['G'].width=20;c['G3']='As 6 primeiras letras do código. Exemplo: EF06GE';c['G3'].alignment=Alignment(wrap_text=True,vertical='top');c['G3'].font=Font(name='Arial',size=10)
    for r in range(2,MAXN+2):
        n=r-1;cd=f'UPPER(TRIM($G$2))&TEXT({n},"00")'
        cel(c,r,1,f'=IF(COUNTIF(BNCC!$A$2:$A${N},{cd})=0,"",{cd})',CZ,'center')
        cel(c,r,2,f'=IF(A{r}="","",COUNTIF(Ano!$C$2:$C$5,"*"&A{r}&"*"))',CZ,'center')
        cel(c,r,3,f'=IF(A{r}="","",'+'+'.join(f"COUNTIF('Bim {b}'!$C$2:$C${LIN+1},\"*\"&A{r}&\"*\")" for b in range(1,5))+')',CZ,'center')
        cel(c,r,4,f'=IF(A{r}="","",IF(B{r}=0,"Falta no ano",IF(B{r}>1,"Repetida no ano",IF(C{r}=0,"Falta nas semanas","Tudo certo"))))',CZ,'center')
        cel(c,r,5,f'=IF(A{r}="","",INDEX(BNCC!$B$2:$B${N},MATCH(A{r},BNCC!$A$2:$A${N},0)))',CZ)
    cor(c,f'D2:D{MAXN+1}',[('D2="Tudo certo"',VD),('D2="Falta no ano"',VM),('OR(D2="Repetida no ano",D2="Falta nas semanas")',LA)])
    b=folha(wb,'BNCC',['Código','Texto oficial','Página do PDF'],[13,110,12])
    for r,k in enumerate(K,2):
        for i,v in enumerate((k,H[k]['texto'],H[k]['pagina']),1):
            x=b.cell(r,i,v);x.font=Font(name='Arial',size=10);x.alignment=Alignment(wrap_text=True,vertical='top')
    u=wb.create_sheet('Como usar');u.column_dimensions['A'].width=110
    T=['Planejador BNCC','1. Na aba Ano, escreva quantas aulas você tem em cada bimestre e cole a tabela do ano que a IA montou.','2. Na aba Cobertura, escreva as 6 primeiras letras do código (exemplo: EF06GE) e veja o que faltou ou repetiu.','3. Nas abas Bim 1 a Bim 4, cole a tabela das semanas. Use Ctrl+Shift+V (no Mac, Command+Shift+V) para colar sem estragar as cores.','4. Leia o texto oficial ao lado do assunto e marque Sim ou Não em Combina?. Essa parte é sua: a planilha não julga.','5. Escreva só nas células amarelas. As azuladas fazem a conta sozinhas.','Limites','A aba BNCC traz as habilidades do Ensino Fundamental (EF). Não traz Educação Infantil nem Ensino Médio.','Sua rede pode ter currículo próprio, com habilidades a mais. Ele vale junto com a BNCC: confira com a coordenação.','Em Língua Portuguesa, Arte, Educação Física e Inglês há códigos que valem para mais de um ano (exemplos: EF69LP, EF15AR). Confira um grupo de cada vez.','Fonte: BNCC, documento do MEC (arquivo BNCC_EI_EF_110518_versaofinal_site.pdf), lido em 26/12/2026. A coluna Página do PDF ajuda a conferir no original.']
    for i,t in enumerate(T,1):
        x=u.cell(i,1,t);x.font=Font(name='Arial',size=16 if i==1 else 11,bold=t in('Planejador BNCC','Limites'),color='1F3A5F' if t in('Planejador BNCC','Limites') else '000000');x.alignment=Alignment(wrap_text=True,vertical='top')
    wb.save(arq)
EX={'ano':[['1º','Paisagens, sociedades e trabalho','EF06GE01, EF06GE02, EF06GE06, EF06GE07',16,2,2,20,20],['2º','Cartografia, escalas e dinâmica atmosférica','EF06GE03, EF06GE08, EF06GE09',14,2,2,18,18],['3º','Ciclo da água, solos, relevo e vegetação','EF06GE04, EF06GE05, EF06GE10',16,2,2,20,20],['4º','Biodiversidade, águas urbanas e clima','EF06GE11, EF06GE12, EF06GE13',14,2,2,18,18]],
'sem':[['1','Identidade e pertencimento espacial','EF06GE01','Desenho de mapa mental do trajeto casa-escola com pontos de referência',2,'Sim'],['2','Lugar, paisagem e mudanças ao longo do tempo','EF06GE01','Comparação de fotos ou desenhos de um mesmo ponto do bairro em épocas distintas',2,'Sim'],['3','Povos originários e a transformação da paisagem','EF06GE02','Leitura de texto curto impresso e quadro comparativo no caderno',2,'Sim'],['4','Paisagens modificadas por diferentes sociedades','EF06GE02','Classificação de imagens impressas ou recortes de revistas',2,'Sim'],['5','Agropecuária e a paisagem do campo','EF06GE06','Rastreamento em caderno da origem de alimentos do cotidiano',2,'Sim'],['6','Indústria e a paisagem da cidade','EF06GE06','Tabela comparativa de profissões e serviços típicos do campo e da cidade',2,'Sim'],['7','Surgimento das cidades e novas relações com a natureza','EF06GE07','Desenho comparativo de uma área natural e uma área urbana com recursos retirados da natureza',2,'Sim'],['8','Impactos ambientais das cidades na água, no solo e no ar','EF06GE07','Mapeamento no caderno de problemas ambientais do bairro ligados ao crescimento urbano',2,'Sim'],['9','Avaliação do 1º bimestre',None,'Prova escrita ou produção cartográfica avaliativa em sala',2],['10','Recuperação do 1º bimestre',None,'Retomada dos temas com exercícios dirigidos e nova verificação de aprendizagem',2]]}
if __name__=='__main__':
    p=sys.argv[1];os.makedirs(p,exist_ok=True);gera(EX,p+'/Planejador-BNCC-exemplo.xlsx');gera(None,p+'/Planejador-BNCC-limpo.xlsx');print('codigos',len(K),'max',MAXN)
