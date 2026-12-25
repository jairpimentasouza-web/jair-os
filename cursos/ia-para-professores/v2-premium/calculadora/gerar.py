"""Gera a calculadora de tempo e custo da aula 13 (exemplo fictício e versão limpa). Uso: python gerar.py pasta_saida"""
import os, sys, importlib.util
from openpyxl import Workbook
from openpyxl.formatting.rule import FormulaRule
from openpyxl.styles import Alignment, Font
from openpyxl.worksheet.datavalidation import DataValidation
from openpyxl.worksheet.properties import PageSetupProperties
_s = importlib.util.spec_from_file_location('notas', os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'planilha', 'gerar.py')); nt = importlib.util.module_from_spec(_s); _s.loader.exec_module(nt)
cor, titulo, FINO, AZUL, CINZA, ENTRADA = nt.cor, nt.titulo, nt.FINO, nt.AZUL, nt.CINZA, nt.ENTRADA

N = 21  # linhas de tarefa; cabem três por dia
FIM = N + 1
# Tempos inventados, só para mostrar a conta
EX = [('Segunda', 'Plano de aula', 50, 5, 20), ('Terça', 'Lista em três níveis', 60, 5, 30), ('Quarta', 'Prova com gabarito', 90, 10, 40), ('Quinta', 'Recado para a família', 20, 3, 7), ('Sexta', 'Planilha de notas', 40, 15, 30)]
VER = [('Ganhou', 'D9EFE0', '14532D'), ('Empatou', 'E3E8EF', '1F2937'), ('Perdeu', 'F8D7DA', '7F1D1D'), ('Falta tempo', 'FDE9C9', '7C2D12'), ('Conferir', 'FFD60A', '111827')]

def formulas(r):
    n = f'C{r}:E{r}'; ruim = f'OR(COUNT({n})<COUNTA({n}),COUNTIF({n},"<0")+COUNTIF({n},">600")>0)'
    return {'F': f'=IF(B{r}="","",IF({ruim},"Conferir",IF(COUNT({n})<3,"Falta tempo",D{r}+E{r})))',
            'G': f'=IF(OR(B{r}="",ISTEXT(F{r})),"",C{r}-F{r})',
            'H': f'=IF(B{r}="","",IF(ISTEXT(F{r}),F{r},IF(G{r}>0,"Ganhou",IF(G{r}<0,"Perdeu","Empatou"))))'}

RUIM = 'OR(COUNT(B4:B7)<4,COUNTIF(B4:B7,"<0")>0)'
CONTA = [  # linha, texto, valor ou fórmula, formato, é entrada?
 (4, 'Semanas de trabalho no mês', 4, '0', 1), (5, 'Preço do plano por mês (R$)', 24.99, '0.00', 1), (6, 'Quantas vezes o limite do gratuito parou você na semana', 0, '0', 1), (7, 'Minutos perdidos em cada parada', 0, '0', 1),
 (10, 'Ganho na semana do teste (minutos)', f'=SUM(Teste!G2:G{FIM})', '0', 0), (11, 'Ganho por mês, se as semanas forem parecidas (horas)', f'=IF({RUIM},"Conferir",B10*B4/60)', '0.0', 0),
 (12, 'Horas a mais por mês, se o plano pago acabar com as paradas', f'=IF({RUIM},"Conferir",B6*B7*B4/60)', '0.0', 0), (13, 'Preço de cada hora a mais (R$)', '=IF(ISTEXT(B12),B12,IF(B12=0,"Nenhuma hora a mais",B5/B12))', '0.00', 0),
 (14, 'O que a conta mostra', f'=IF(COUNT(Teste!G2:G{FIM})=0,"Preencha o teste",IF(ISTEXT(B12),"Confira os números",IF(B10<=0,"Melhore os pedidos antes de pagar",IF(B12=0,"O gratuito está dando conta","Você decide se a hora vale esse preço"))))', '@', 0),
 (17, 'Onde a IA mais ajudou', f'=IF(COUNT(Teste!G2:G{FIM})=0,"",IF(MAX(Teste!G2:G{FIM})<=0,"Em nenhuma tarefa",INDEX(Teste!B2:B{FIM},MATCH(MAX(Teste!G2:G{FIM}),Teste!G2:G{FIM},0))))', '@', 0),
 (18, 'Onde ela mais atrapalhou', f'=IF(COUNT(Teste!G2:G{FIM})=0,"",IF(MIN(Teste!G2:G{FIM})>=0,"Em nenhuma tarefa",INDEX(Teste!B2:B{FIM},MATCH(MIN(Teste!G2:G{FIM}),Teste!G2:G{FIM},0))))', '@', 0)]

def gerar(dest, exemplo):
    wb = Workbook(); t = wb.active; t.title = 'Teste'; v = wb.create_sheet('Vale pagar'); cu = wb.create_sheet('Como usar'); fonte = Font(name='Arial', size=11)
    def val(ws, faixa, msg, tipo='decimal', maximo='600'):
        d = DataValidation(type=tipo, operator='between', formula1='0', formula2=maximo, allow_blank=True, showErrorMessage=True, errorStyle='stop', errorTitle='Confira o valor', error=msg); ws.add_data_validation(d); d.add(faixa)
    for k, (x, w) in enumerate([('Dia', 12), ('Tarefa', 27), ('Sem IA', 11), ('Pedir', 11), ('Conferir', 11), ('Com IA', 13), ('Diferença', 12), ('Resultado', 15)], 1): titulo(t.cell(1, k, x)); t.column_dimensions['ABCDEFGH'[k - 1]].width = w
    t.row_dimensions[1].height = 30; t.freeze_panes = 'A2'
    for i in range(N):
        r = i + 2; dado = EX[i] if exemplo and i < len(EX) else (None,) * 5
        for c, x in zip('ABCDE', dado): t[f'{c}{r}'] = x
        for c, x in formulas(r).items(): t[f'{c}{r}'] = x
        for c in 'ABCDEFGH': d = t[f'{c}{r}']; d.font = fonte; d.border = FINO; d.alignment = Alignment(horizontal='left' if c in 'AB' else 'center'); d.fill = cor(ENTRADA if c in 'ABCDE' else CINZA)
    val(t, f'C2:E{FIM}', 'Escreva só os minutos, de 0 a 600. Exemplo: 25.')
    for x, f, l in VER: t.conditional_formatting.add(f'H2:H{FIM}', FormulaRule(formula=[f'H2="{x}"'], fill=cor(f), font=Font(color=l, bold=True)))
    v['A1'] = 'Vale pagar?'; v['A2'] = 'Mude só as células amarelas. O ganho da semana vem da aba Teste.'; v['A3'] = 'Você preenche'; v['A9'] = 'A conta'; v['A16'] = 'As tarefas'
    for c in ('A1', 'A3', 'A9', 'A16'): v[c].font = Font(name='Arial', size=16 if c == 'A1' else 12, bold=True, color=AZUL)
    v['A2'].font = fonte; v.column_dimensions['A'].width = 62; v.column_dimensions['B'].width = 40
    for r, x, y, fm, ent in CONTA:
        if exemplo and r == 6: y = 1
        if exemplo and r == 7: y = 15
        a, b = v.cell(r, 1, x), v.cell(r, 2, y); a.font = fonte; b.font = Font(name='Arial', size=11, bold=not ent); b.number_format = fm; b.fill = cor(ENTRADA if ent else CINZA); b.alignment = Alignment(horizontal='center'); a.border = b.border = FINO
    val(v, 'B4', 'Use de 0 a 5 semanas.', maximo='5'); val(v, 'B5', 'Escreva o preço em reais. Exemplo: 24,99.', maximo='10000'); val(v, 'B6', 'Escreva um número inteiro, de 0 a 50.', 'whole', '50'); val(v, 'B7', 'Escreva os minutos, de 0 a 600.')
    T = ['Como usar', '1. Na aba Teste, escreva uma tarefa por linha, durante sete dias. Dia de descanso fica sem tarefa.', '2. Em Sem IA, ponha o tempo de uma tarefa parecida, medido no relógio. Não use a memória.', '3. Em Pedir, conte escrever o pedido e esperar. Em Conferir, conte ler, refazer as contas, corrigir e formatar.', '4. Na aba Vale pagar, anote quantas vezes o limite do gratuito parou você e quanto tempo perdeu.',
         'Antes de decidir', 'Uma semana é um teste curto. Se a semana foi fora do comum, repita.', 'O ganho por mês é uma estimativa: supõe que as outras semanas sejam parecidas.', 'A conta supõe que o plano pago acabe com todas as paradas. Se ele também tiver limite, o ganho será menor.', 'Preço em dólar muda com o câmbio e pode ter imposto. Use o valor final, em reais.', 'O preço que já vem escrito é o do Google AI Plus, lido em 25/12/2026. Confira o atual.', 'Não escreva nome, nota nem laudo de aluno na coluna Tarefa.']
    if exemplo: T.insert(1, 'Os tempos deste exemplo são inventados. Eles servem só para mostrar a conta.')
    for r, x in enumerate(T, 1): c = cu.cell(r, 1, x); cab = x in ('Como usar', 'Antes de decidir'); c.font = Font(name='Arial', size=16 if r == 1 else 12, bold=cab, color=AZUL if cab else '1F2937'); c.alignment = Alignment(wrap_text=True, vertical='center')
    cu.column_dimensions['A'].width = 105
    for ws in (v, cu): ws.sheet_view.showGridLines = False
    for ws in wb: ws.page_setup.orientation = 'landscape'; ws.sheet_properties.pageSetUpPr = PageSetupProperties(fitToPage=True); ws.page_setup.fitToHeight = 0
    wb.save(dest)

if __name__ == '__main__':
    os.makedirs(sys.argv[1], exist_ok=True)
    gerar(os.path.join(sys.argv[1], 'Calculadora de Tempo e Custo - exemplo com tempos inventados.xlsx'), True); gerar(os.path.join(sys.argv[1], 'Calculadora de Tempo e Custo - limpa.xlsx'), False)
