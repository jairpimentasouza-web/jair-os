"""Mensagens para Responsáveis (kit): 40 mensagens prontas para preencher. Uso: python gerar.py PASTA"""
import sys,os,json
sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
from mensagens import TODAS,A,campos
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
aqui=os.path.dirname(os.path.abspath(__file__))
# palavras que pedem uma segunda leitura (saúde, rótulo, vida da família, documento)
CUIDADO=['laudo','diagnóstico','diagnostico','tdah','autis','dislexi','depressão','depressao','ansiedade','psicólog','psicolog','remédio','remedio','medicamento','preguiç','preguic','burr','mal-educ','mal educ','malcriad','irresponsáv','irresponsav','bagunceir','problemátic','problematic','terríve','terrive','péssim','pessim','relaxad','desleixad','culpa de vocês','divórcio','divorcio','separação dos pais','bolsa família','cpf']
QUEM={'T':'Turma toda: pode ir no grupo oficial','I':'Só para esta família: nunca no grupo'}
PEDIDO='Sou professor. Reescreva a mensagem que vou colar, para uma família, com um tom mais [acolhedor / direto / simples]. Mantenha todas as datas, horários, números e pedidos. Deixe [NOME] exatamente assim, sem “o” ou “a” antes. Não escreva saudação, despedida nem assinatura. Não invente fatos, não cite saúde nem comportamento que não esteja no texto e não prometa nada novo. Até [60] palavras, em um só parágrafo. Mensagem:'
VAZIA='A mensagem aparece aqui quando tudo estiver pronto.'
def gera(ex,arq,n=None,vals=None,rep=None,fixos=None):
    n=n if n is not None else (11 if ex else None)
    wb=Workbook();m=wb.active;m.title='Montar';p=wb.create_sheet('Mensagens');z=wb.create_sheet('Quando não escrever');a=wb.create_sheet('Ajustar com IA');h=wb.create_sheet('Como usar');k=wb.create_sheet('Contas')
    for i,(v,l) in enumerate((('Nº',7),('Situação',24),('Para quê',32),('Quem recebe',24),('Mensagem',90),('Confira antes de enviar',42),('Campo 1',18),('Campo 2',18),('Campo 3',18),('Campo 4',18))):cab(p,1,i+1,v);p.column_dimensions[LT(i+1)].width=l
    for q in TODAS:
        for i,v in enumerate([q['n'],q['area'],q['titulo'],QUEM[q['quem']],q['texto'],q['cuidado'],*(campos(q)+[None]*4)[:4]]):cel(p,q['n']+1,i+1,v,(CZ if i<3 else LR if i==3 and q['quem']=='I' else VD if i==3 else BR),'center' if i==0 else 'left',b=i in(0,2))
        p.row_dimensions[q['n']+1].height=62
    p.freeze_panes='D2';p.auto_filter.ref='A1:F41'
    for i,v in enumerate(CUIDADO):k.cell(i+1,1,v)
    k.sheet_state='hidden'
    # Montar
    for c,l in zip('ABC',(34,84,44)):m.column_dimensions[c].width=l
    m.merge_cells('A1:C1');cab(m,1,1,'Monte a sua mensagem');m['A1'].font=Font(name='Arial',size=15,bold=True,color='FFFFFF')
    N='$B$6';V=f'AND(ISNUMBER({N}),{N}>=1,{N}<=40,{N}=INT(IF(ISNUMBER({N}),{N},0)))';I=lambda c:f'INDEX(Mensagens!${c}$2:${c}$41,{N})'
    cab(m,2,1,'1. Meus dados');cab(m,2,2,'Escreva aqui (serve para todas)');cab(m,2,3,'Situação')
    fx=fixos or (('Boa tarde','7º A','Prof. de Ciências, Escola Modelo') if ex else (None,)*3)
    for i,(t,v) in enumerate(zip(('Saudação','Turma','Como eu assino'),fx)):
        r=3+i;cel(m,r,1,t,CZ,b=True);cel(m,r,2,v,AM).number_format='@';cel(m,r,3,f'=IF(TRIM(B{r}&"")="","Falta preencher","Pronto")')
    cel(m,6,1,'2. Número da mensagem (1 a 40)',CZ,b=True);cel(m,6,2,n,AM,'center',14,True)
    cel(m,6,3,f'=IF({N}="","Escolha na aba Mensagens",IF({V},{I("C")},"Escreva um número de 1 a 40"))',b=True)
    cab(m,7,1,'3. Campos desta mensagem');cab(m,7,2,'Escreva aqui');cab(m,7,3,'Situação')
    q=TODAS[n-1] if ex and isinstance(n,int) and 1<=n<=40 else None;vv=vals if vals is not None else ([q['ex'][c] for c in campos(q)] if q else [])
    for i in range(4):
        r=8+i;col='GHIJ'[i];cel(m,r,1,f'=IF({V},IF({I(col)}="","",{I(col)}),"")',CZ,b=True);cel(m,r,2,vv[i] if i<len(vv) else None,AM).number_format='@'
        cel(m,r,3,f'=IF(A{r}="",IF(TRIM(B{r}&"")="","","Apague: esta mensagem não usa"),IF(TRIM(B{r}&"")="","Falta preencher","Pronto"))')
    cel(m,12,1,'4. Preencheu tudo? Repita o número',CZ,b=True);cel(m,12,2,rep if rep is not None else (n if ex else None),AM,'center',14,True)
    falta='(COUNTIF(C3:C5,"Falta preencher")+COUNTIF(C8:C11,"Falta preencher"))'
    cel(m,12,3,f'=IF(NOT({V}),"",IF({falta}>0,"Faltam campos: "&{falta},IF(COUNTIF(C8:C11,"Apague*")>0,"Apague o campo que sobrou",IF(B12=B6,"Pode copiar","Repita o número da mensagem"))))',b=True)
    s=I('E')
    for i in range(4):r=8+i;s=f'SUBSTITUTE({s},IF(A{r}="","[sem campo {i}]","["&A{r}&"]"),TRIM(B{r}&""))'
    ok='$C$12="Pode copiar"'
    cab(m,13,1,'5. Copie as 3 células ao lado');cab(m,13,2,'Sua mensagem');cab(m,13,3,'Antes de enviar')
    cel(m,14,1,'Saudação',CZ,b=True);cel(m,14,2,f'=IF({ok},TRIM(B3&"")&IF(LEFT({I("D")},1)="T",", famílias da turma "&TRIM(B4&"")&"!",", família de [NOME]!"),"")')
    cel(m,15,1,'Mensagem',CZ,b=True);cel(m,15,2,f'=IF({ok},{s},"{VAZIA}")',va='top')
    cel(m,16,1,'Assinatura',CZ,b=True);cel(m,16,2,f'=IF({ok},TRIM(B5&""),"")')
    cel(m,14,3,f'=IF({V},{I("D")},"")',b=True);cel(m,15,3,f'=IF({V},{I("F")},"")',b=True)
    cel(m,16,3,f'=IF({ok},IF(ISNUMBER(SEARCH("[NOME]",B14&B15)),"Troque [NOME] só na hora de enviar","Pronta para enviar"),"")')
    tx='$B$8&" | "&$B$9&" | "&$B$10&" | "&$B$11';nl=len(CUIDADO);rg=f'Contas!$A$1:$A${nl}'
    cel(m,17,1,'Palavra que pede cuidado',CZ,b=True);m.merge_cells('B17:C17')
    cel(m,17,2,f'=IF(SUMPRODUCT(--ISNUMBER(SEARCH({rg},{tx})))=0,"Nenhuma da nossa lista. Leia a mensagem inteira mesmo assim.","Releia: achei “"&INDEX({rg},SUMPRODUCT(MAX(ISNUMBER(SEARCH({rg},{tx}))*ROW({rg}))))&"”. Saúde, rótulo, documento ou vida da família não vão por mensagem.")');cel(m,17,3)
    for r in range(1,18):m.row_dimensions[r].height=27
    m.row_dimensions[1].height=32;m.row_dimensions[15].height=112;m.row_dimensions[17].height=34
    for v,c in (('Pronto',VD),('Pronta',VD),('Pode copiar',VD),('Turma toda',VD),('Só para',LR),('Falta',LR),('Apague',LR),('Repita',LR),('Escreva',LR),('Troque [NOME]',LR)):m.conditional_formatting.add('C3:C16',FormulaRule(formula=[f'LEFT($C3,{len(v)})="{v}"'],fill=F(c)))
    m.conditional_formatting.add('B17',FormulaRule(formula=['LEFT($B$17,6)="Releia"'],fill=F(LR)))
    dv=DataValidation(type='whole',operator='between',formula1='1',formula2='40',allow_blank=True,showErrorMessage=True,error='Escreva um número de 1 a 40.');m.add_data_validation(dv);dv.add('B6');dv.add('B12')
    ds=DataValidation(type='list',formula1='"Bom dia,Boa tarde,Boa noite"',allow_blank=True,showErrorMessage=False);m.add_data_validation(ds);ds.add('B3')
    # Quando não escrever
    z.column_dimensions['A'].width=46;z.column_dimensions['B'].width=84
    cab(z,1,1,'Se a situação for esta');cab(z,1,2,'Faça isto, em vez de mandar mensagem')
    for i,(x,y) in enumerate([
     ('Suspeita ou relato de violência, abuso, castigo físico ou negligência','Não escreva para a família nem investigue. Fale com a direção no mesmo dia. Pela lei, suspeitas de castigo físico e maus-tratos são comunicadas ao Conselho Tutelar.'),
     ('O estudante falou em se machucar','Não deixe a pessoa sozinha. Chame a direção na hora. Quem fala com a família é a escola, por voz, não por mensagem. Em emergência, SAMU 192.'),
     ('Machucado ou mal-estar na escola','Siga a regra da escola para socorro. O contato com a família é por telefone.'),
     ('Briga entre estudantes ou caso de bullying','Leve à coordenação. Converse com cada família em separado, sem citar o outro estudante.'),
     ('Faltas repetidas sem explicação','Avise a coordenação. Pela lei, faltas injustificadas repetidas são comunicadas ao Conselho Tutelar pela direção, depois que a escola tentou os seus recursos.'),
     ('Laudo, remédio ou suspeita sobre saúde','Só pessoalmente, com a coordenação. Professor descreve o que vê na aula e não dá diagnóstico.'),
     ('Você está com raiva','Escreva em um papel e espere até amanhã. A mensagem enviada não volta.')]):
        cel(z,i+2,1,x,CZ,b=True);cel(z,i+2,2,y);z.row_dimensions[i+2].height=52
    cel(z,10,1,'De onde vem a parte da lei',CZ,b=True);cel(z,10,2,'Estatuto da Criança e do Adolescente (Lei 8.069/1990), artigos 13 e 56, lido em planalto.gov.br em 27/12/2026. A regra da sua escola ou rede também vale: pergunte à direção.');z.row_dimensions[10].height=52
    # IA
    a.column_dimensions['A'].width=115
    for i,(v,al,b) in enumerate([('Ajustar uma mensagem com a IA (opcional)',30,1),('Use quando quiser outro tom. Copie o pedido, cole na IA e, logo depois, cole só a célula Mensagem, ainda com [NOME]. Troque o que está entre colchetes no tom e no número de palavras.',40,0),(PEDIDO,92,0),('Depois, compare: a data, a hora e o pedido continuam iguais? A IA colocou alguma promessa? Se colocou, apague. Num teste, ela acrescentou “Conte com a gente!”.',34,1),('Nunca cole na IA o nome do estudante, a resposta da família ou uma conversa inteira.',30,1)]):
        x=cel(a,i+1,1,v,AM if i==2 else BR,t=14 if i==0 else 11,b=bool(b));a.row_dimensions[i+1].height=al
    h.column_dimensions['A'].width=115
    T=['Como usar as Mensagens para Responsáveis','1. Aba Mensagens: filtre pela situação e escolha um número.','2. Aba Montar: escreva os seus dados uma vez. Eles ficam para as próximas mensagens.','3. Escreva o número. A planilha mostra quais campos preencher.','4. Repita o número. Isso evita misturar uma mensagem nova com os campos da antiga.','5. Selecione as 3 células da mensagem (saudação, texto e assinatura), copie e cole no canal da escola.','6. Troque [NOME] só na hora de enviar. Não escreva nome de estudante nesta planilha.','7. Olhe a cor em Antes de enviar. Laranja quer dizer: só para aquela família, nunca no grupo.','8. Confira para quem vai antes de apertar enviar. Esse é o erro mais comum e o mais difícil de desfazer.','Use o canal que a escola permite. Se a escola não permite WhatsApp pessoal, a mensagem vai pela agenda ou pelo sistema.','Uma ideia: mande também notícia boa. As mensagens 6 a 10 existem para isso.','Quer guardar o que foi combinado? Use a Ficha de Registros do kit, com código no lugar do nome.','Limites: a planilha não envia a mensagem, não confere se a data existe e só acha as palavras de uma lista curta. Quem decide se a mensagem é boa é você.','Os textos são modelos escritos para este curso. A sua escola pode ter um modelo próprio: o dela vem primeiro.']
    for i,v in enumerate(T):x=h.cell(i+1,1,v);x.font=Font(name='Arial',size=14 if i==0 else 11,bold=i==0);x.alignment=Alignment(wrap_text=True,vertical='center');h.row_dimensions[i+1].height=36
    for x in wb:
        x.sheet_view.showGridLines=False;x.page_setup.orientation='landscape';x.page_setup.fitToWidth=1;x.page_setup.fitToHeight=0;x.sheet_properties.pageSetUpPr.fitToPage=True
    wb.save(arq)
if __name__=='__main__':
    p=sys.argv[1] if len(sys.argv)>1 else aqui;gera(1,p+'/Mensagens-para-Responsaveis-exemplo.xlsx');gera(0,p+'/Mensagens-para-Responsaveis-limpo.xlsx')
