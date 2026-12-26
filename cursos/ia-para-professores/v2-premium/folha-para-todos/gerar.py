"""Gera a Folha para Todos (aula 16): exemplo e modelo limpo. Dados inventados."""
import os, sys
import matplotlib; matplotlib.use('Agg')
import matplotlib.pyplot as plt
from PIL import Image
from docx import Document
from docx.shared import Pt, Cm, RGBColor
from docx.oxml.ns import qn
from docx.oxml import OxmlElement
AQUI = os.path.dirname(os.path.abspath(__file__))
IMG = sys.argv[1] if len(sys.argv) > 1 else AQUI
DIAS = ['Segunda', 'Terça', 'Quarta', 'Quinta', 'Sexta']
LITROS = [120, 150, 90, 180, 110]
CALOR = [False, True, False, True, False]
VERM, VERDE = '#C62828', '#2E7D32'
ALT_DEPOIS = ('Gráfico de barras sobre o consumo de água de uma casa, em litros. Segunda-feira: 120 litros, frio. '
              'Terça-feira: 150 litros, calor. Quarta-feira: 90 litros, frio. Quinta-feira: 180 litros, calor. Sexta-feira: 110 litros, frio.')
plt.rcParams['font.family'] = 'DejaVu Sans'

def grafico(nome, novo):
    fig, ax = plt.subplots(figsize=(8, 4.4), dpi=150)
    if novo:
        cores = ['#1F3A5F' if c else '#FFFFFF' for c in CALOR]
        b = ax.bar(DIAS, LITROS, color=cores, edgecolor='black', linewidth=2, width=.62)
        for r, v, c in zip(b, LITROS, CALOR):
            if not c: r.set_hatch('//')
            ax.text(r.get_x() + r.get_width() / 2, v + 4, f'{v}\n{"calor" if c else "frio"}', ha='center', fontsize=15, fontweight='bold')
        ax.set_ylim(0, 235)
        ax.set_title('Consumo de água de uma casa, em litros', fontsize=16, fontweight='bold')
    else:
        b = ax.bar(DIAS, LITROS, color=[VERM if c else VERDE for c in CALOR], width=.62)
        ax.set_ylim(0, 200)
    ax.tick_params(labelsize=14)
    for s in ('top', 'right'): ax.spines[s].set_visible(False)
    fig.tight_layout(); p = os.path.join(IMG, nome); fig.savefig(p); plt.close(fig); return p

def documento():
    d = Document(); s = d.sections[0]
    s.page_width, s.page_height = Cm(21), Cm(29.7)
    s.left_margin = s.right_margin = s.top_margin = s.bottom_margin = Cm(2)
    for n, t in (('Normal', 14), ('Heading 1', 22), ('Heading 2', 17), ('List Number', 14), ('List Bullet', 14)):
        e = d.styles[n]; e.font.name = 'Arial'; e.font.size = Pt(t); e.font.color.rgb = RGBColor(0, 0, 0)
        r = e.element.get_or_add_rPr(); f = r.find(qn('w:rFonts'))
        for a in list(f.attrib):
            if 'Theme' in a: del f.attrib[a]
        for a in ('w:ascii', 'w:hAnsi', 'w:cs', 'w:eastAsia'): f.set(qn(a), 'Arial')
        e.paragraph_format.line_spacing = 1.5 if t == 14 else 1.15
        e.paragraph_format.space_after = Pt(8)
    l = OxmlElement('w:lang'); l.set(qn('w:val'), 'pt-BR'); d.styles['Normal'].element.get_or_add_rPr().append(l)
    return d

def figura(d, p, alt, cm=15.5):
    par = d.add_paragraph(); par.add_run().add_picture(p, width=Cm(cm))
    dp = par._p.find('.//' + qn('wp:docPr'))
    dp.attrib.pop('descr', None)
    if alt: dp.set('descr', alt)

def itens(d, tx, estilo='List Number'):
    for t in tx: d.add_paragraph(t, style=estilo)

CONFERE = ['As perguntas são as mesmas da folha original?', 'A dificuldade continua igual?', 'Nenhuma resposta escapou, nem na descrição da imagem?',
           'Cada item pede uma tarefa só?', 'Dá para entender em preto e branco?', 'Nada depende de "ao lado" ou "acima"?',
           'Toda imagem importante tem descrição?', 'O aluno pode responder de mais de um jeito, com o mesmo critério?', 'A folha não fala de aluno, diagnóstico ou laudo?']

def conferencia(d):
    d.add_page_break(); d.add_heading('Conferência do professor (não imprimir para a turma)', 1)
    for t in CONFERE: d.add_paragraph('☐ ' + t)
    d.add_paragraph('Esta lista ajuda na primeira revisão. Ela não substitui o plano individual do estudante nem a equipe da escola. O melhor teste é perguntar a quem vai usar a folha.')

def exemplo(antigo, cinza, novo):
    d = documento()
    d.add_heading('Antes: a folha original', 1)
    d.add_paragraph('Observe com atenção o gráfico ao lado, no qual as barras vermelhas representam os dias de calor e as verdes os dias de frio, e, considerando o que foi discutido em aula, determine em que dia houve o maior consumo de água, calcule a diferença entre o maior e o menor consumo e justifique essa diferença, não deixando de citar uma atitude que não desperdice água.')
    figura(d, antigo, 'Gráfico da folha original, com barras vermelhas e verdes e sem legenda.', 11)
    d.add_heading('O mesmo gráfico na cópia em preto e branco', 2)
    figura(d, cinza, 'O mesmo gráfico em tons de cinza. As barras ficam quase da mesma cor.', 11)
    d.add_page_break()
    d.add_heading('Consumo de água', 1)
    d.add_paragraph('Leia o gráfico "Consumo de água de uma casa". Depois, responda.')
    figura(d, novo, ALT_DEPOIS)
    itens(d, ['Em que dia houve o maior consumo de água?', 'Calcule a diferença entre o maior e o menor consumo.', 'Explique por que existe essa diferença.', 'Escreva uma atitude para economizar água.'])
    d.add_paragraph('Você pode responder escrevendo, falando ou desenhando.')
    conferencia(d); d.core_properties.title = 'Folha para Todos (exemplo)'; d.core_properties.author = 'IA para Professores'
    d.save(os.path.join(AQUI, 'Folha para Todos (exemplo).docx'))

def limpo():
    d = documento(); d.add_heading('[Título da atividade]', 1)
    d.add_paragraph('Leia [o texto ou a figura, pelo nome]. Depois, responda.')
    d.add_paragraph('[Coloque aqui a figura. Escreva os rótulos nela e coloque a descrição no texto alternativo.]')
    itens(d, ['[Uma tarefa só]', '[Uma tarefa só]', '[Uma tarefa só]'])
    d.add_paragraph('Você pode responder [escrevendo, falando ou desenhando].')
    conferencia(d); d.core_properties.title = 'Folha para Todos'; d.core_properties.author = 'IA para Professores'
    d.save(os.path.join(AQUI, 'Folha para Todos.docx'))

if __name__ == '__main__':
    a = grafico('antes.png', False); c = os.path.join(IMG, 'antes-cinza.png'); Image.open(a).convert('L').save(c)
    n = grafico('depois.png', True); exemplo(a, c, n); limpo()
    f = lambda h: round(sum(int(h[i:i+2], 16) * p for i, p in ((1, .299), (3, .587), (5, .114))))
    print('cinza da vermelha', f(VERM), 'cinza da verde', f(VERDE), 'palavras da descrição', len(ALT_DEPOIS.split()))
