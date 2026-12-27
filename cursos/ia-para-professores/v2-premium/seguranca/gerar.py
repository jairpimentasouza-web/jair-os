"""Guia de Segurança e Privacidade: guia com exemplo preenchido e fichas limpas. Dados inventados. Uso: python gerar.py [PASTA]"""
import os, sys
from docx import Document
from docx.shared import Pt, Cm, RGBColor
from docx.enum.table import WD_TABLE_ALIGNMENT
from docx.oxml.ns import qn
from docx.oxml import OxmlElement
from docx.opc.constants import RELATIONSHIP_TYPE as RT
DATA = '27/12/2026'
AZ, AM, CZ, VD, LA, VM = '1F3A5F', 'FFF8E1', 'E8EDF5', 'D5EDDB', 'FFE0C2', 'F8D7DA'
CNE = 'https://www.gov.br/mec/pt-br/cne/2026/novembro-2026/rcp001_26.pdf'
CRUB = 'https://www.crub.org.br/resolucao-cnecp-001-11nov26/'
LGPD = 'https://www.planalto.gov.br/ccivil_03/_ato2015-2018/2018/lei/l13709compilado.htm'
FONTES = [
    ('Resolução CNE/CP nº 1, de 11/11/2026 (IA na educação)', CNE, 'Artigos 13 a 15, 18, 21 a 23, 38, 40, 41, 46 e 47, e glossário 70 e 87. Lemos a íntegra na cópia abaixo. Confira no PDF oficial.'),
    ('Cópia da resolução no site do Conselho de Reitores (CRUB)', CRUB, 'Texto usado na nossa leitura.'),
    ('LGPD, Lei 13.709/2018', LGPD, 'Artigos 5º, 6º, 14, 18 e 48.'),
    ('ANPD: comunicação de incidente', 'https://www.gov.br/anpd/pt-br/canais_atendimento/agente-de-tratamento/comunicado-de-incidente-de-seguranca-cis', 'Prazo de três dias úteis e quando comunicar.'),
    ('ANPD: denúncia e petição do titular', 'https://www.gov.br/anpd/pt-br/canais_atendimento/cidadao-titular-de-dados/denuncia-peticao-de-titular-referente-lgpd', 'Como o cidadão reclama.'),
    ('ANPD: Radar Tecnológico nº 3, IA generativa (2024)', 'https://www.gov.br/anpd/pt-br/centrais-de-conteudo/documentos-tecnicos-orientativos/radar_tecnologico_ia_generativa_anpd.pdf', 'Riscos de dados pessoais no pedido.'),
    ('Google: Central de Privacidade dos apps do Gemini', 'https://support.google.com/gemini/answer/13594961?hl=pt-BR', 'Revisores, prazos e chat momentâneo.'),
    ('Google: histórico do Gemini', 'https://support.google.com/gemini/answer/13278892?hl=pt-BR', 'Como desativar e excluir.'),
    ('Google: links públicos do Gemini', 'https://support.google.com/gemini/answer/13743730?hl=pt-BR', 'Como excluir um link.'),
    ('Google: quem pode usar o Gemini', 'https://support.google.com/gemini/answer/13278668?hl=pt-BR', 'Idade mínima.'),
    ('Google: IA no Workspace (conta da escola)', 'https://knowledge.workspace.google.com/admin/gemini/generative-ai-in-google-workspace-privacy-hub?hl=pt-BR', 'Uso dos dados na conta institucional.'),
    ('OpenAI: controles de dados do ChatGPT', 'https://help.openai.com/pt-br/articles/7730893-data-controls-faq', 'Como desligar o treino.'),
    ('OpenAI: chat temporário', 'https://help.openai.com/en/articles/8914046-temporary-chat-faq', 'O que ele guarda.'),
    ('OpenAI: termos de uso', 'https://openai.com/policies/row-terms-of-use/', 'Idade mínima.'),
]

def sombra(c, cor):
    s = OxmlElement('w:shd'); s.set(qn('w:val'), 'clear'); s.set(qn('w:color'), 'auto'); s.set(qn('w:fill'), cor); c._tc.get_or_add_tcPr().append(s)

def novo(titulo):
    d = Document(); s = d.sections[0]
    s.page_width, s.page_height = Cm(21), Cm(29.7)
    s.left_margin = s.right_margin = s.top_margin = s.bottom_margin = Cm(2)
    for n, t in (('Normal', 12), ('Title', 24), ('Heading 1', 17), ('Heading 2', 13), ('List Number', 12), ('List Bullet', 12)):
        e = d.styles[n]; e.font.name = 'Arial'; e.font.size = Pt(t)
        e.font.color.rgb = RGBColor.from_string(AZ if n in ('Title', 'Heading 1', 'Heading 2') else '000000')
        f = e.element.get_or_add_rPr().find(qn('w:rFonts'))
        for a in list(f.attrib):
            if 'Theme' in a: del f.attrib[a]
        for a in ('w:ascii', 'w:hAnsi', 'w:cs', 'w:eastAsia'): f.set(qn(a), 'Arial')
        e.paragraph_format.line_spacing = 1.2; e.paragraph_format.space_after = Pt(6)
    l = OxmlElement('w:lang'); l.set(qn('w:val'), 'pt-BR'); d.styles['Normal'].element.get_or_add_rPr().append(l)
    b = d.styles['Title'].element.pPr.find(qn('w:pBdr'))
    if b is not None: d.styles['Title'].element.pPr.remove(b)
    d.core_properties.title = titulo; d.core_properties.author = 'IA para Professores'; d.core_properties.language = 'pt-BR'
    d.add_paragraph(titulo, style='Title'); return d

def rico(p, t):
    for i, x in enumerate(t.split('**')):
        if x: p.add_run(x).bold = i % 2 == 1
    return p
def par(d, t, estilo=None): return rico(d.add_paragraph(style=estilo), t)
def lista(d, tx, estilo='List Bullet'):
    for t in tx: par(d, t, estilo)
def passos(d, tx):
    """Numeração escrita, para recomeçar do 1 em cada lista também no Google."""
    for i, t in enumerate(tx, 1):
        p = par(d, f'{i}. {t}'); p.paragraph_format.left_indent = Cm(1); p.paragraph_format.first_line_indent = Cm(-.6)

def tabela(d, cab, linhas, larg, cores=None, tam=11):
    t = d.add_table(rows=0, cols=len(larg)); t.style = 'Table Grid'; t.alignment = WD_TABLE_ALIGNMENT.CENTER; t.autofit = False
    for k, l in enumerate(([cab] if cab else []) + linhas):
        r = t.add_row(); pr = r._tr.get_or_add_trPr(); pr.append(OxmlElement('w:cantSplit'))
        topo = bool(cab) and k == 0
        if topo: pr.append(OxmlElement('w:tblHeader'))
        for j, x in enumerate(l):
            c = r.cells[j]; c.width = Cm(larg[j]); p = rico(c.paragraphs[0], x); p.paragraph_format.space_after = Pt(3); p.paragraph_format.space_before = Pt(3)
            for u in p.runs:
                u.font.size = Pt(tam)
                if topo: u.bold = True; u.font.color.rgb = RGBColor(255, 255, 255)
            cor = AZ if topo else (cores[k - (1 if cab else 0)][j] if cores else None)
            if cor: sombra(c, cor)
    for g, l in zip(t._tbl.tblGrid.findall(qn('w:gridCol')), larg): g.set(qn('w:w'), str(int(l * 567)))
    f = d.add_paragraph().paragraph_format; f.space_after = Pt(0); f.line_spacing = .7; return t

def link(p, txt, url):
    h = OxmlElement('w:hyperlink'); h.set(qn('r:id'), p.part.relate_to(url, RT.HYPERLINK, is_external=True))
    r = OxmlElement('w:r'); pr = OxmlElement('w:rPr'); c = OxmlElement('w:color'); c.set(qn('w:val'), '0B57D0'); u = OxmlElement('w:u'); u.set(qn('w:val'), 'single')
    pr.append(c); pr.append(u); r.append(pr); t = OxmlElement('w:t'); t.text = txt; r.append(t); h.append(r); p._p.append(h)

PERGUNTAS = ['Tem nome, foto, voz, contato ou código de aluno?', 'Tem nota, falta, comportamento, saúde, laudo, religião ou família de alguém?',
             'Foi escrito por um aluno, por uma família ou por um colega?', 'É documento interno da escola?', 'Alguém da escola saberia de quem estou falando?']
COMBINADO = ['Quais ferramentas de IA a escola permite?', 'Qual conta eu devo usar: a minha ou a da escola?', 'Onde guardo as planilhas de notas e a lista de códigos?',
             'Como avisamos alunos e famílias sobre o uso de IA?', 'Quem cuida da proteção de dados e recebe avisos de problema?']
REGISTRO = ['Quando percebi', 'O que saiu e por onde', 'De quem eram os dados (só a quantidade e o tipo)', 'O que eu já fiz', 'Quem da escola eu avisei e quando']

def ficha1(d, material=None, resp=None, decisao=None):
    par(d, 'Responda antes de colar. **Um “sim” já basta para não colar.**')
    tabela(d, None, [['**O que eu quero colar**', material or '']], [5.5, 11.5], [[CZ, AM]])
    tabela(d, ['Pergunta', 'Sim ou não'], [[p, (resp[i] if resp else '')] for i, p in enumerate(PERGUNTAS)], [12.5, 4.5], [[None, AM]] * 5)
    tabela(d, None, [['**Decisão**', decisao or ''], ], [5.5, 11.5], [[CZ, AM]])
def ficha(d, itens, resp=None, cab=('Pergunta', 'Resposta')):
    tabela(d, list(cab), [[p, (resp[i] if resp else '\n\n')] for i, p in enumerate(itens)], [7.5, 9.5], [[None, AM]] * len(itens))

PEDIDOS = [
    ('No lugar de colar respostas de alunos', 'Peça os critérios e corrija você.',
     'Sou professor de [disciplina], [ano]. Vou corrigir à mão a questão: [questão]. Não vou colar respostas de alunos. Monte uma tabela com 4 critérios de 1 ponto, o que a resposta precisa dizer para ganhar cada ponto e um exemplo de resposta que não ganha. Frases curtas. Não invente fonte.'),
    ('No lugar de enviar trabalhos para comentar', 'Peça um banco de comentários e escolha o que serve para cada aluno.',
     'Sou professor de [disciplina], [ano]. Crie um banco de comentários para eu usar em trabalhos sobre [assunto]. Não vou enviar trabalhos de alunos. Faça uma tabela com 6 dificuldades comuns nesse tipo de trabalho, um comentário respeitoso de até 25 palavras e um próximo passo de 10 minutos para cada uma. Não dê nota.'),
    ('No lugar de falar de um aluno', 'Fale da dificuldade, não da pessoa.',
     'Sou professor de [disciplina], [ano]. Uma dificuldade comum nesta etapa é [dificuldade]. Crie uma atividade de 15 minutos para trabalhar essa dificuldade, só com papel e lápis, e 3 perguntas com resposta para eu saber se funcionou. Não peça dados de alunos.'),
    ('No lugar de colar a mensagem da família', 'Conte o assunto com as suas palavras, sem nada que identifique.',
     'Sou professor. Escreva uma resposta calma, de até 70 palavras, para uma família que [assunto, em poucas palavras]. Agradeça o contato, mostre que entendeu a preocupação e ofereça uma conversa. Deixe [data do aviso] e [horário] para eu preencher. Não prometa mudar a nota e não invente nada.'),
    ('No lugar de colar a lista de notas', 'Use só o total da turma.',
     'Sou professor de [disciplina], [ano]. Em uma prova, [quantos] de [total] alunos erraram a questão de [assunto 1] e [quantos] de [total] erraram a de [assunto 2]. Calcule a porcentagem de erro de cada questão, diga qual retomar primeiro e sugira uma atividade de 10 minutos. Trate a causa do erro como hipótese.'),
]

def guia():
    d = novo('Guia de Segurança e Privacidade')
    par(d, 'Kit Professor Inteligente. Como usar a IA sem expor aluno, família ou você. Fontes conferidas em ' + DATA + '.')
    tabela(d, None, [['**A regra em uma frase:** a IA recebe o seu assunto e o seu pedido. **Ela não recebe o seu aluno.** Nem nome, nem código, nem o que ele escreveu.']], [17], [[AM]], 13)
    d.add_heading('1. Antes de colar: vermelho, amarelo ou verde', 1)
    tabela(d, ['Cor', 'O que é', 'O que fazer'], [
        ['**VERMELHO**', 'Nome, código, foto, voz ou contato de aluno. Nota, falta, comportamento. Saúde, laudo, religião, família. Redação, resposta ou trabalho de aluno. Mensagem de família. Material de colega. Documento interno da escola. Senhas.', '**Não cole.** Use um pedido seguro da parte 3.'],
        ['**AMARELO**', 'Totais da turma, como “18 de 30 erraram”. Descrição geral de uma dificuldade. Arquivos e fotos da tela.', '**Pare e olhe.** Em turma pequena, um detalhe já mostra quem é. Procure nomes no canto da foto e no nome do arquivo.'],
        ['**VERDE**', 'O conteúdo da aula. Habilidades da BNCC. Suas anotações de estudo. Atividades e respostas que você inventou.', '**Pode colar.** Depois, confira o que a IA respondeu.']],
        [3.2, 8, 5.8], [[VM, None, None], [LA, None, None], [VD, None, None]])
    par(d, '**“Mas eu troquei o nome por A07!”** Ajuda nas suas planilhas, mas não libera para a IA. Você tem a lista que diz quem é A07. Por isso, a resolução diz que esse dado continua sendo pessoal.')
    d.add_heading('2. O que mudou em novembro de 2026', 1)
    par(d, 'O Conselho Nacional de Educação publicou a **Resolução CNE/CP nº 1/2026**, sobre IA na educação. Ela vale para escolas públicas e privadas. As proibições já valem. As escolas têm 12 meses para organizar o resto.')
    tabela(d, ['Assunto', 'O que ela diz, em palavras simples'], [
        ['Dados e textos de alunos', 'Quem usa IA por conta própria no trabalho não pode pôr em plataforma externa dados pessoais de alunos nem produções de outras pessoas (glossário, item 87). Também é proibido usar dados de crianças e adolescentes para treinar a IA de outras empresas (art. 41, XI).'],
        ['Nota de redação e resposta aberta', 'A IA não pode dar a nota sozinha. Se a escola adotar uma ferramenta de pré-correção, o professor precisa ler tudo. Aprovar em bloco não vale (arts. 40 e 41).'],
        ['“Esse texto é de IA!”', 'O resultado de um detector, sozinho, não pode virar punição (art. 41, X).'],
        ['Material feito com IA', 'Informe que usou IA. A responsabilidade pelo conteúdo continua sua (art. 14, § 2º).'],
        ['Emoções', 'É proibido usar IA para descobrir a emoção de alunos ou professores (art. 41, II).']], [5, 12], [[CZ, None]] * 5)
    d.add_heading('E o aluno, pode usar?', 2)
    tabela(d, ['Etapa', 'Uso de IA que escreve ou conversa'], [
        ['Educação Infantil', 'Criança não usa nenhuma IA, nem com o professor ao lado. O professor pode usar para planejar.'],
        ['1º ao 5º ano', 'Criança não conversa com IA, nem com supervisão.'],
        ['6º ao 9º ano', 'Só em atividade com mediação do professor. Nunca sozinho.'],
        ['Ensino Médio', 'A resolução não proíbe o uso, mas pede acompanhamento pedagógico.']], [5, 12], [[CZ, None]] * 4)
    par(d, 'Há regras próprias para recursos de acessibilidade: converse com a escola. E confira a idade da ferramenta. O Gemini e o ChatGPT pedem **13 anos ou mais**. O ChatGPT também pede autorização dos responsáveis para menores de 18.')
    d.add_heading('3. Cinco pedidos seguros', 1)
    par(d, 'Troque o que está entre [colchetes]. Os cinco foram testados no Gemini gratuito em ' + DATA + ', com dados inventados. **Leia antes de usar:** a IA pode errar uma conta ou escrever algo que você não disse.')
    for i, (t, s, p) in enumerate(PEDIDOS, 1):
        d.add_heading(f'{i}. {t}', 2).paragraph_format.keep_with_next = True
        par(d, s).paragraph_format.keep_with_next = True
        tabela(d, None, [[p]], [17], [[CZ]])
    d.add_heading('4. Cuidados com as ferramentas deste curso', 1)
    tabela(d, ['Ferramenta', 'Como usar com segurança'], [
        ['Pedidos 32 e 33 e Conferência de Correção (aula 15)', 'Na IA gratuita, use só com respostas que você inventou, para testar os critérios. Resposta de aluno, só em ferramenta autorizada pela escola, e com a sua leitura completa.'],
        ['Pedidos 34 e 44, plano de ajuda, devolutivas e Ficha de Registros (aulas 8, 9 e 17)', 'Mesmo com código, não envie os registros do aluno. Use os pedidos 2 e 3 deste guia e complete à mão.'],
        ['Pedido 56 e Mensagens para Responsáveis', 'Não cole a mensagem da família. Ajuste o texto com a IA antes de preencher os dados do aluno.'],
        ['Pedido 94, anotações que viram ata', 'Só com assunto comum. Reunião sobre aluno ou assunto interno fica fora da IA.'],
        ['Planilha de Notas e Painel de Desempenho', 'Não envie para a IA. Pergunte à escola onde guardar. Não compartilhe por link aberto. A lista de códigos fica em outro lugar.']], [6, 11], [[CZ, None]] * 5)
    d.add_heading('5. Ajuste a sua conta em cinco minutos', 1)
    par(d, 'Isto protege **você**. Não libera colar dados de alunos.')
    d.add_heading('Gemini, com conta pessoal, no computador', 2)
    passos(d, ['Abra gemini.google.com e entre na sua conta.', 'Embaixo, clique em **Configurações** e depois em **Histórico do Gemini**.', 'Em cima, clique em **Ativado** e escolha **Desativar**.', 'Para uma conversa só, use um **chat momentâneo**.'])
    par(d, '**Saiba o limite:** pessoas podem ler parte das conversas para melhorar o serviço. As que foram revisadas ficam guardadas por até três anos, mesmo se você apagar o histórico. Com o histórico desativado, as novas conversas ainda ficam salvas por cerca de dois meses. E, se você enviar um comentário ao Google, ele pode usar esses dados.')
    d.add_heading('ChatGPT, com conta pessoal', 2)
    passos(d, ['Abra o menu do seu perfil e clique em **Configurações**.', 'Clique em **Controles de dados**.', 'Desative **Melhorar o modelo para todo mundo**. Nos planos pessoais, ele vem ligado.'])
    par(d, '**Saiba o limite:** desativar não apaga conversas antigas. O chat temporário fica fora do histórico e pode ser guardado por até 30 dias.')
    d.add_heading('Conta da escola', 2)
    par(d, 'O Google informa que, no Workspace, o conteúdo não é lido por revisores nem treina IA fora da instituição sem permissão. É mais protegido, mas quem decide o que pode é a escola. Pergunte antes.')
    d.add_heading('6. Se algo escapou', 1)
    par(d, 'Aconteceu? Respire. Esconder é o que piora.')
    passos(d, ['**Pare e guarde o básico:** anote data, hora, ferramenta e que tipo de dado saiu. Não copie os dados de novo.', '**Feche a porta:** apague a conversa. No Gemini, apague também o link público em Configurações, Seus links públicos. Apagar a conversa não apaga o link.', '**Avise a direção no mesmo dia.** Não espere ter certeza.', '**Deixe a escola decidir** se avisa as famílias e a ANPD. Se puder causar risco ou dano importante, a regra geral dá três dias úteis.', '**Troque a senha** se ela apareceu ou se alguém entrou na sua conta.'])
    par(d, 'A família também tem direitos: pode pedir à escola para ver e corrigir os dados do filho. Se não resolver, pode procurar a ANPD, a Agência Nacional de Proteção de Dados.')
    d.add_page_break()
    d.add_heading('7. Exemplo preenchido', 1)
    par(d, 'Tudo aqui é inventado. As fichas em branco estão no arquivo **Fichas de Segurança (para preencher)**.')
    d.add_heading('Ficha 1: antes de colar na IA', 2)
    ficha1(d, 'Foto da redação de um aluno do 7º ano, para a IA comentar.', ['Sim, o nome está no alto da folha', 'Não', 'Sim, o aluno escreveu', 'Não', 'Sim'], 'Não vou colar. Vou usar o pedido seguro 2, com o banco de comentários, e escrever a devolutiva à mão.')
    d.add_heading('Ficha 2: meu combinado com a escola', 2)
    ficha(d, COMBINADO, ['Só o Gemini da conta da escola.', 'A da escola. Na minha, só para planejar aula.', 'Na pasta da escola. A lista de códigos fica no armário da coordenação.', 'Bilhete no começo do bimestre e conversa em sala.', 'A coordenação pedagógica.'])
    d.add_page_break(); d.add_heading('Ficha 3: se algo escapou', 2)
    ficha(d, REGISTRO, ['Quarta, 10/3/2027, às 14h.', 'Uma planilha com notas foi colada em uma conversa do Gemini, na minha conta.', 'Notas de 28 alunos, com códigos e sem nomes.', 'Parei, apaguei a conversa e conferi que não havia link público.', 'A direção, no mesmo dia, às 14h30.'], ('O que anotar', 'Anotação'))
    d.add_heading('8. Limites deste guia', 1)
    lista(d, ['Ele orienta, mas **não é parecer jurídico**. Na dúvida, vale a orientação da escola ou da rede.', 'Regras e telas mudam. Confira as fontes antes de decidir algo importante.', 'As fichas ajudam a pensar. Elas não impedem um vazamento sozinhas.', 'Não conferimos as regras do Canva para IA: a página de ajuda não abriu para nós.', 'Os passos do Gemini e do ChatGPT vêm das páginas de ajuda. Não foram refeitos em uma conta de teste.'])
    d.add_heading('9. Fontes', 1)
    par(d, 'Consultadas em ' + DATA + '. Só o PDF do MEC não abriu para nós.')
    for t, u, n in FONTES:
        p = d.add_paragraph(style='List Bullet'); link(p, t, u); p.add_run('. ' + n)
        p.paragraph_format.space_after = Pt(2); p.paragraph_format.line_spacing = 1.05
        for r in p.runs: r.font.size = Pt(10)
    return d

def limpo():
    d = novo('Fichas de Segurança (para preencher)')
    par(d, 'Kit Professor Inteligente. Escreva nos espaços amarelos. **Não escreva nome nem código de aluno nestas fichas.** O exemplo preenchido está no Guia de Segurança e Privacidade.')
    d.add_heading('Ficha 1: antes de colar na IA', 1); ficha1(d, '\n\n', None, '\n\n\n')
    par(d, '**Deu “sim”?** Fale da dificuldade, não da pessoa. O guia tem cinco pedidos seguros prontos.')
    d.add_page_break(); d.add_heading('Ficha 2: meu combinado com a escola', 1)
    par(d, 'Leve à coordenação e preencha com ela.'); ficha(d, COMBINADO)
    tabela(d, None, [['**Conversei com** (função)', ''], ['**Data**', ''], ['**Rever em**', '']], [7.5, 9.5], [[CZ, AM]] * 3)
    d.add_page_break(); d.add_heading('Ficha 3: se algo escapou', 1)
    par(d, 'Avise a direção no mesmo dia. Anote o tipo de dado, sem copiar os dados.'); ficha(d, REGISTRO, None, ('O que anotar', 'Anotação'))
    par(d, '**Já fiz:**'); lista(d, ['☐ Parei de usar aquela conversa.', '☐ Apaguei a conversa.', '☐ Apaguei o link público, se havia.', '☐ Avisei a direção.', '☐ Troquei a senha, se ela apareceu.'], None)
    return d

if __name__ == '__main__':
    p = sys.argv[1] if len(sys.argv) > 1 else os.path.dirname(os.path.abspath(__file__)); os.makedirs(p, exist_ok=True)
    guia().save(os.path.join(p, 'guia-seguranca-exemplo.docx')); limpo().save(os.path.join(p, 'fichas-seguranca-limpo.docx'))
