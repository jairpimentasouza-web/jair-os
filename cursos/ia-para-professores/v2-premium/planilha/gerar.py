"""Gera a planilha de notas do curso (exemplo fictício e versão limpa). Uso: python gerar.py pasta_saida"""
import os, sys
from openpyxl import Workbook
from openpyxl.chart import BarChart, Reference
from openpyxl.chart.label import DataLabelList
from openpyxl.chart.series import DataPoint
from openpyxl.formatting.rule import FormulaRule
from openpyxl.styles import Alignment, Border, Font, PatternFill, Side
from openpyxl.worksheet.datavalidation import DataValidation

N = 45  # alunos por turma
AZUL, CINZA, ENTRADA = '1F3A5F', 'EEF1F5', 'FFF8E1'
cor = lambda c: PatternFill('solid', start_color=c, end_color=c)
FINO = Border(*[Side(style='thin', color='D5DAE1')] * 4)
PES, MIN, PASSO, REC, MINREC, FIM, FAL, BASTA = ('Regras!$B$5:$D$5', 'Regras!$B$8', 'Regras!$B$9', 'Regras!$B$12', 'Regras!$B$13', 'Regras!$B$14', 'Regras!$B$17', 'Regras!$B$20')
arred = lambda x: f'IF({PASSO}>0,ROUND(ROUND(({x})/{PASSO},6),0)*{PASSO},ROUND({x},6))'

def formulas(r):
    n = f'B{r}:D{r}'
    ruim = f'COUNT({n})<COUNTA({n}),COUNTIF({n},"<0")+COUNTIF({n},">10")>0'
    faltam = f'SUMPRODUCT(({PES}>0)*({n}=""))'
    media = f'SUMPRODUCT({n},{PES})/SUM({PES})'
    peso_dado = f'SUMPRODUCT(({n}<>"")*{PES})'
    precisa = f'ROUND(({BASTA}*SUM({PES})-SUMPRODUCT({n},{PES}))/(SUM({PES})-{peso_dado}),6)'
    return {
     'E': f'=IF(A{r}="","",IF(OR({ruim}),"Conferir nota",IF({faltam}>0,"Falta nota",{arred(media)})))',
     'G': f'=IF(A{r}="","",IF(ISTEXT(E{r}),E{r},IF(OR(E{r}>={MIN},E{r}<{MINREC},F{r}="F"),E{r},IF(F{r}="","Aguardando",IF(ISTEXT(F{r}),"Conferir nota",IF(OR(F{r}<0,F{r}>10),"Conferir nota",IF({REC}="Vale a maior",MAX(E{r},F{r}),IF({REC}="Média das duas",{arred(f"(E{r}+F{r})/2")},F{r}))))))))',
     'H': f'=IF(A{r}="","",IF(ISTEXT(E{r}),E{r},IF(E{r}>={MIN},"Aprovado",IF(E{r}<{MINREC},"Reprovado",IF(F{r}="","Recuperação",IF(F{r}="F","Faltou à recuperação",IF(ISTEXT(G{r}),G{r},IF(G{r}>={FIM},"Aprovado","Reprovado"))))))))',
     'J': f'=IF(OR(A{r}="",E{r}<>"Falta nota",{peso_dado}=0),"",MAX(0,ROUNDUP({precisa}*10,0)/10))',
     'K': f'=IF(A{r}="","",IF(E{r}="Falta nota",IF(J{r}="","Sem notas ainda",IF(J{r}>10,"Só com recuperação",IF({precisa}>ROUND(SUMPRODUCT({n},{PES})/{peso_dado},6),"Ajuda agora","Em dia"))),IF(H{r}="Aprovado","Em dia",H{r})))',
     'L': f'=IF(OR(A{r}="",I{r}=""),"",IF(ISTEXT(I{r}),"Conferir faltas",IF(I{r}<0,"Conferir faltas",IF(I{r}>={FAL},"Ver faltas","Em dia"))))',
     'M': f'=IF(OR(AND(K{r}<>"",K{r}<>"Em dia",K{r}<>"Sem notas ainda"),L{r}="Ver faltas",L{r}="Conferir faltas"),MAX(M$1:M{r-1})+1,"")'}

EX = [('A01', 8, 7, 9, None, 1), ('A02', 5, 6, 4, 7, 2), ('A03', 6, 6, 5.9, None, 0), ('A04', 4, 5, 3, 5, 4), ('A05', 8, None, 7, None, 3), ('A06', 5, 4, 6, 'F', 6),
      ('A07', 4, 3, None, None, 8), ('A08', 2, 3, None, None, 1), ('A09', 10, 1, None, None, 0), ('A10', 6, 6, None, None, 7), ('A11', 5, 5, 6, None, 2), ('A12', 9, 8.5, None, None, 0)]
CORES = [('Aprovado', 'D9EFE0', '14532D'), ('Em dia', 'D9EFE0', '14532D'), ('Reprovado', 'F8D7DA', '7F1D1D'), ('Ajuda agora', 'F8D7DA', '7F1D1D'), ('Só com recuperação', 'F8D7DA', '7F1D1D'),
         ('Recuperação', 'FDE9C9', '7C2D12'), ('Faltou à recuperação', 'FDE9C9', '7C2D12'), ('Ver faltas', 'FDE9C9', '7C2D12'), ('Falta nota', 'E3E8EF', '1F2937'), ('Aguardando', 'E3E8EF', '1F2937'), ('Sem notas ainda', 'E3E8EF', '1F2937'),
         ('Conferir nota', 'FFD60A', '111827'), ('Conferir faltas', 'FFD60A', '111827')]

def titulo(c, tam=11): c.font = Font(name='Arial', bold=True, color='FFFFFF', size=tam); c.fill = cor(AZUL); c.alignment = Alignment(horizontal='center', vertical='center', wrap_text=True); c.border = FINO
def pinta(ws, faixa, cel):
    for t, f, l in CORES: ws.conditional_formatting.add(faixa, FormulaRule(formula=[f'{cel}="{t}"'], fill=cor(f), font=Font(color=l, bold=True)))

def gerar(dest, exemplo):
    wb = Workbook(); nt = wb.active; nt.title = 'Notas'; rg = wb.create_sheet('Regras'); pn = wb.create_sheet('Painel'); cu = wb.create_sheet('Como usar')
    fonte = Font(name='Arial', size=11)
    # --- Regras
    L = [(1, 'Regras da sua escola', None), (2, 'Mude só as células amarelas. A aba Notas recalcula sozinha.', None), (4, 'Peso de cada nota', ('Nota 1', 'Nota 2', 'Nota 3')), (5, 'Peso (iguais = média simples; 0 = a escola não usa essa nota)', (1, 1, 1)),
         (7, 'Média', None), (8, 'Média para passar', (6,)), (9, 'Arredondar de quanto em quanto (0 = não arredondar)', (0.1,)),
         (11, 'Recuperação', None), (12, 'Como a recuperação conta', ('Vale a maior',)), (13, 'Média mínima para ter direito (0 = todos têm)', (0,)), (14, 'Nota final para passar depois dela', (6,)),
         (16, 'Faltas', None), (17, 'Avisar a partir de quantas faltas', (5,)), (19, 'Conta automática (não mexa)', None), (20, 'Média antes do arredondamento que já basta para passar', None)]
    for r, t, v in L:
        c = rg.cell(r, 1, t); c.font = Font(name='Arial', size=16 if r == 1 else 11, bold=v is None and r != 2 or r == 4, color=AZUL if v is None and r != 2 else '1F2937'); c.alignment = Alignment(wrap_text=True, vertical='center')
        for k, x in enumerate(v or ()):
            d = rg.cell(r, 2 + k, x); d.font = fonte; d.alignment = Alignment(horizontal='center'); d.border = FINO
            if r == 4: titulo(d)
            else: d.fill = cor(ENTRADA)
    rg['B20'] = '=IF(B9>0,ROUND(ROUNDUP(ROUND(B8/B9,6),0)*B9-B9/2,6),B8)'; rg['B20'].font = fonte; rg['B20'].fill = cor(CINZA); rg['B20'].alignment = Alignment(horizontal='center')
    rg.column_dimensions['A'].width = 66
    for x in 'BCD': rg.column_dimensions[x].width = 18
    def val(ws, faixa, msg, **k): v = DataValidation(allow_blank=True, showErrorMessage=True, errorStyle='stop', errorTitle='Confira o valor', error=msg, **k); ws.add_data_validation(v); v.add(faixa)
    val(rg, 'B12', 'Escolha uma das três opções da lista.', type='list', formula1='"Vale a maior,Média das duas,Recuperação substitui"')
    val(rg, 'B5:D5', 'O peso é um número de 0 a 10.', type='decimal', operator='between', formula1='0', formula2='10')
    for f in ('B8', 'B13:B14'): val(rg, f, 'Use um número de 0 a 10.', type='decimal', operator='between', formula1='0', formula2='10')
    val(rg, 'B9', 'Use um número de 0 a 1. Exemplos: 0,1 ou 0,5.', type='decimal', operator='between', formula1='0', formula2='1')
    val(rg, 'B17', 'Use um número inteiro, de 1 a 200.', type='whole', operator='between', formula1='1', formula2='200')
    # --- Notas
    for k, (t, w) in enumerate([('Código', 10), ('Nota 1', 9), ('Nota 2', 9), ('Nota 3', 9), ('Média', 14), ('Recuperação', 17), ('Nota final', 14), ('Situação', 22), ('Faltas', 9), ('Quanto falta', 14), ('Sinal da nota', 22), ('Sinal das faltas', 18), ('Fila do painel', 10)], 1):
        titulo(nt.cell(1, k, t)); nt.column_dimensions['ABCDEFGHIJKLM'[k - 1]].width = w
    nt.row_dimensions[1].height = 30; nt.freeze_panes = 'B2'; nt.column_dimensions['M'].hidden = True
    for i in range(N):
        r = i + 2; dado = EX[i] if exemplo and i < len(EX) else (None,) * 6
        for col, x in zip('ABCDFI', dado): nt[f'{col}{r}'] = x
        for col, x in formulas(r).items(): nt[f'{col}{r}'] = x
        for col in 'ABCDEFGHIJKLM':
            c = nt[f'{col}{r}']; c.font = fonte; c.border = FINO; c.alignment = Alignment(horizontal='center'); c.fill = cor(ENTRADA if col in 'ABCDFI' else CINZA)
            if col in 'BCDEFGJ': c.number_format = '0.0#'
    ult = N + 1
    val(nt, f'B2:D{ult}', 'A nota vai de 0 a 10. Use vírgula, como em 7,5. Se o aluno não fez, deixe vazio.', type='decimal', operator='between', formula1='0', formula2='10')
    val(nt, f'F2:F{ult}', 'Digite uma nota de 0 a 10, ou F se o aluno faltou à recuperação.', type='custom', formula1='OR(F2="F",AND(ISNUMBER(F2),F2>=0,F2<=10))')
    val(nt, f'I2:I{ult}', 'Digite o número de faltas, inteiro.', type='whole', operator='between', formula1='0', formula2='250')
    for col in 'EGHKL': pinta(nt, f'{col}2:{col}{ult}', f'{col}2')
    # --- Painel
    pn['A1'] = 'Painel da turma'; pn['A1'].font = Font(name='Arial', size=16, bold=True, color=AZUL)
    pn['A2'] = 'Tudo aqui vem da aba Notas. Não digite nada nesta aba.'; pn['A2'].font = fonte
    titulo(pn['A4']); pn['A4'] = 'Situação'; titulo(pn['B4']); pn['B4'] = 'Alunos'
    sit = ['Aprovado', 'Recuperação', 'Faltou à recuperação', 'Reprovado', 'Falta nota', 'Conferir nota']; sin = [('Ajuda agora', 'K'), ('Só com recuperação', 'K'), ('Ver faltas', 'L')]
    for k, t in enumerate(sit): pn.cell(5 + k, 1, t); pn.cell(5 + k, 2, f'=COUNTIF(Notas!$H$2:$H${ult},A{5+k})')
    pn['A11'] = 'Total de alunos'; pn['B11'] = f'=COUNTA(Notas!$A$2:$A${ult})'
    titulo(pn['A13']); pn['A13'] = 'Sinais'; titulo(pn['B13']); pn['B13'] = 'Alunos'
    for k, (t, c) in enumerate(sin): pn.cell(14 + k, 1, t); pn.cell(14 + k, 2, f'=COUNTIF(Notas!${c}$2:${c}${ult},A{14+k})')
    for r in [*range(5, 12), *range(14, 17)]:
        for c in 'AB': pn[f'{c}{r}'].font = Font(name='Arial', size=11, bold=r == 11); pn[f'{c}{r}'].border = FINO; pn[f'{c}{r}'].alignment = Alignment(horizontal='left' if c == 'A' else 'center')
    pinta(pn, 'A5:A16', 'A5')
    for k, (t, w) in enumerate([('Quem olhar primeiro', 22), ('Quanto falta', 14), ('Sinal da nota', 24), ('Sinal das faltas', 18)]):
        titulo(pn.cell(4, 4 + k, t)); pn.column_dimensions['DEFG'[k]].width = w
    pn.column_dimensions['A'].width = 26; pn.column_dimensions['B'].width = 10; pn.column_dimensions['C'].width = 4
    for k in range(N):
        r = 5 + k; m = f'MATCH({k+1},Notas!$M$2:$M${ult},0)'
        for c, o in zip('DEFG', 'AJKL'): d = pn[f'{c}{r}']; d.value = f'=IFERROR(INDEX(Notas!${o}$2:${o}${ult},{m}),"")'; d.font = fonte; d.alignment = Alignment(horizontal='center'); d.number_format = '0.0#'
    pinta(pn, f'F5:G{4+N}', 'F5')
    g = BarChart(); g.type = 'bar'; g.style = 10; g.title = 'Alunos por situação'; g.legend = None; g.gapWidth = 60; g.height = 8.5; g.width = 15
    g.add_data(Reference(pn, min_col=2, min_row=5, max_row=10)); g.set_categories(Reference(pn, min_col=1, min_row=5, max_row=10)); g.series[0].graphicalProperties.solidFill = '2F6DB5'
    g.dataLabels = DataLabelList(); g.dataLabels.showVal = True; g.x_axis.scaling.orientation = 'maxMin'; g.x_axis.delete = False; g.y_axis.delete = True; g.y_axis.majorGridlines = None
    for a in ('showSerName', 'showCatName', 'showLegendKey', 'showPercent'): setattr(g.dataLabels, a, False)
    pn.add_chart(g, 'I4')
    # --- Como usar
    T = ['Como usar', '1. Faça uma cópia da planilha para cada turma e bimestre.', '2. Na aba Regras, ajuste os pesos, a média e a recuperação da sua escola.', '3. Na aba Notas, preencha só as colunas amarelas: código, notas, recuperação e faltas.', '4. Use códigos, como A01. A lista que liga código e nome fica só com você, em outro lugar.',
         '5. Nota que ainda não existe fica vazia. Zero é nota zero, e entra na conta.', '6. Quem faltou à recuperação recebe F na coluna Recuperação. A escola decide o que acontece depois.', '7. “Quanto falta” é a nota que o aluno precisa tirar em cada avaliação que ainda não fez.', '8. “Ajuda agora” aparece quando ele precisa tirar mais do que a média que vem tirando.', '9. “Só com recuperação” aparece quando nem um 10 resolve.',
         'Antes de lançar no sistema da escola', 'Confira três alunos na mão: um que passa fácil, um da recuperação e um no limite.', 'A coluna Situação olha só a nota. A frequência mínima é outra regra: confira na secretaria.', 'O código esconde o nome, mas não garante anonimato. Não compartilhe a planilha com link aberto.', 'O sinal avisa que vale conversar. Ele não explica o motivo e não decide nada sobre o aluno.']
    if exemplo: T.insert(1, 'Os alunos deste exemplo são inventados.')
    for r, t in enumerate(T, 1): c = cu.cell(r, 1, t); cab = t in ('Como usar', 'Antes de lançar no sistema da escola'); c.font = Font(name='Arial', size=16 if r == 1 else 12, bold=cab, color=AZUL if cab else '1F2937'); c.alignment = Alignment(wrap_text=True, vertical='center')
    cu.column_dimensions['A'].width = 100
    for ws in (rg, pn, cu): ws.sheet_view.showGridLines = False
    wb.save(dest)

if __name__ == '__main__':
    os.makedirs(sys.argv[1], exist_ok=True)
    gerar(os.path.join(sys.argv[1], 'Planilha de Notas - exemplo com alunos fictícios.xlsx'), True); gerar(os.path.join(sys.argv[1], 'Planilha de Notas - limpa.xlsx'), False)
