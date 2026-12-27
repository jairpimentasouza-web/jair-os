"""Guia de uso dos três modelos de formulário. Uso: python guia.py [PASTA]. Os links dos formulários vêm de links.json, quando existir."""
import json, os, sys
AQUI = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, os.path.join(AQUI, '..', 'seguranca'))
from gerar import novo, par, passos, lista, tabela, link, Pt, CZ, AM
AJUDA = [('Google: criar e avaliar testes', 'https://support.google.com/docs/answer/7032287?hl=pt-BR'), ('Google: publicar e compartilhar o formulário', 'https://support.google.com/docs/answer/2839588?hl=pt-BR'), ('Google: editar o formulário', 'https://support.google.com/docs/answer/2839737?hl=pt-BR')]
MOD = [('1. Prova', 'prova', 'O aluno não vê a nota nem o gabarito.', 'Avaliar com nota'), ('2. Exercício para estudar', 'exercicio', 'O aluno vê onde errou e lê uma dica. A resposta certa não aparece.', 'Treinar antes da prova'), ('3. Saída da aula', 'saida', 'Três perguntas em cinco minutos, com três tipos de questão.', 'Descobrir o que retomar')]

def guia():
    d = novo('Formulários que se Corrigem')
    par(d, 'Kit Professor Inteligente. Três modelos prontos no Formulários Google, cada um com um exemplo e uma versão limpa. É gratuito e não usa IA para dar nota.')
    d.add_heading('1. Escolha o modelo', 1)
    tabela(d, ['Modelo', 'Como funciona', 'Use para'], [[f'**{n}**', c, u] for n, _, c, u in MOD], [5, 7.5, 4.5], [[CZ, None, None]] * 3)
    L = json.load(open(os.path.join(AQUI, 'links.json'))) if os.path.exists(os.path.join(AQUI, 'links.json')) else {}
    for n, k, _, _ in MOD:
        if L:
            p = par(d, f'**{n}:** '); link(p, 'ver o exemplo', L[k + '-exemplo']); p.add_run(' ou '); link(p, 'abrir a versão limpa', L[k + '-limpa' if k + '-limpa' in L else k + '-limpo'])
    d.add_heading('2. Monte o seu em seis passos', 1)
    passos(d, ['Abra a **versão limpa**. Nos três pontinhos do alto, clique em **Fazer uma cópia**. Trabalhe só na cópia.',
               'Troque o título e cada texto que começa com **Escreva** ou **Troque**.',
               'A resposta certa já está marcada no texto **Troque pela resposta CERTA**. Escreva a certa ali. Não mude a ordem: o formulário embaralha para o aluno.',
               'Clique em **Respostas corretas** em cada questão. Confira a certa, os pontos e a dica.',
               'Clique no **olho** para ver como fica para o aluno. Ali o botão Enviar não funciona: é só para olhar.',
               'Teste antes da turma, como mostra a parte 3.'])
    d.add_heading('3. Teste sozinho e depois libere para a turma', 1)
    passos(d, ['Clique em **Publicar** e, na janela, em **Gerenciar**. Em “Visualização de participante”, troque **Qualquer pessoa com o link** por **Remover link**. Clique em **Concluído** e em **Publicar**. Agora só você entra.',
               'Clique em **Publicado** e em **Copiar link do participante**. Abra o link e responda com o código **TESTE**. Envie uma vez com tudo certo e outra errando.',
               'Clique em **Ver pontuação** e confira. Na prova, o botão se chama **Ver precisão** e mostra só as respostas do aluno, sem pontos nem gabarito.',
               'Abra **Respostas**. Ao lado de “Link para as Planilhas”, clique nos três pontinhos e em **Excluir todas as respostas**.',
               'Volte a **Publicado**, **Gerenciar**, e escolha quem pode responder. Mande o link do participante para a turma.'])
    par(d, '**Sem ideia de perguntas?** Use o pedido 23 do Banco de 100 Pedidos. Refaça as contas antes de usar.')
    d.add_heading('4. Prova: três cuidados para não vazar', 1)
    lista(d, ['**Não escreva dica na prova.** Mesmo sem mostrar a nota, a dica aparece na questão errada e entrega o erro.',
              '**Deixe desligadas** as três chaves de Configurações: Perguntas erradas, Respostas corretas e Valores.',
              '**Mudou a liberação das notas?** Ao escolher “Posteriormente”, o Formulários liga a coleta de e-mail. Ao voltar, ela continua ligada. Troque para **Não coletar**.'])
    d.add_heading('5. Resposta curta: a máquina é exigente', 1)
    par(d, 'O formulário só aceita o que você escreveu na lista. “Fusão” e “fusao” são respostas diferentes para ele. Coloque as variações com e sem acento. Depois, leia as que ele marcou como erradas: às vezes, o aluno acertou de outro jeito.')
    d.add_heading('6. Cuide dos dados', 1)
    lista(d, ['O aluno usa **código**, nunca o nome. A lista de códigos fica fora do formulário.', 'O código ajuda, mas não garante anonimato. Não envie as respostas para uma IA.', 'Pergunte à escola se você pode usar a sua conta ou se deve usar a dela.', 'Ao publicar, veja em **Gerenciar** quem pode responder.', 'A nota final é sua. Confira antes de lançar.'])
    d.add_heading('7. Antes de mandar para a turma', 1).paragraph_format.page_break_before = True
    tabela(d, ['Conferi?', 'O quê'], [['☐', t] for t in ['Refiz cada conta e li cada pergunta em voz alta.', 'Não sobrou nenhum “Troque” ou “Escreva aqui”.', 'Cada questão tem uma resposta certa marcada e os pontos.', 'Respondi como TESTE e a correção bateu.', 'Na prova, não apareceu nota, gabarito nem dica.', 'Apaguei o teste.', 'Tenho uma versão em papel para quem está sem internet.']], [2.5, 14.5], [[AM, None]] * 7)
    d.add_heading('8. Limites', 1)
    lista(d, ['Ele corrige sozinho questões fechadas e respostas curtas. Resposta longa precisa de você.', 'Ele não impede cola: o aluno pode abrir outra janela. Também pode enviar mais de uma vez: na prova, confira se há código repetido.', 'Precisa de internet e de celular ou computador.', 'As telas do Google mudam. Se um botão sumir, procure na ajuda oficial.'])
    p = par(d, '**Ajuda oficial, consultada em 27/12/2026:** ')
    for i, (t, u) in enumerate(AJUDA):
        if i: p.add_run('; ')
        link(p, t, u)
    return d

if __name__ == '__main__':
    p = sys.argv[1] if len(sys.argv) > 1 else AQUI; guia().save(os.path.join(p, 'guia-formularios.docx'))
