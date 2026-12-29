"""Avaliação final: gera avaliacao-final.md e confere as contas. Uso: python3 avaliacao.py"""
Q=[ # aula, pergunta, alternativas, certa, comentário
(1,'Você está começando com a IA. Quando vale pensar em um plano pago?',['No primeiro dia, para já aprender com a melhor versão.','Quando o limite do grátis atrapalha com frequência.','Quando um colega disser que a versão dele é melhor.','Quando a escola pedir mais de uma prova no bimestre.'],'B','O caminho começa sempre no grátis. A assinatura só entra quando o limite trava o seu trabalho de verdade.'),
(2,'Na versão A, a questão 3 tem resposta B, 3,0 kg. Na versão B, a IA pôs resposta D, 3,0 kg. O que você faz?',['Imprime, porque a letra da resposta mudou.','Imprime, mas aplica as versões em dias diferentes.','Troca só a ordem das alternativas mais uma vez.','Pede outros números, porque o valor ficou igual.'],'D','Letra e valor precisam mudar. Com o mesmo valor, quem passa o resultado passa a resposta certa.'),
(3,'“Sou professor de Geografia. Crie uma atividade de 20 minutos sobre relevo, em uma tabela. Use só papel e lápis.” Qual das cinco peças falta?',['Para quem: o ano ou a série da turma.','O formato: como a resposta deve vir.','O quê: a tarefa e o assunto da aula.','A regra: o limite que a IA deve seguir.'],'A','Tabela é o formato, relevo é o assunto e papel e lápis é a regra. Sem o ano da turma, a IA adivinha o nível.'),
(4,'A IA sugeriu estes critérios para um trabalho que vale 10: clareza, 3; dados, 3; fontes, 2; entrega no prazo, 3. O que você percebe?',['Está pronto, porque são quatro critérios.','Faltou um critério para medir o esforço.','A soma dá 11, e um peso precisa baixar.','A soma dá 9, e um peso precisa subir.'],'C','3 + 3 + 2 + 3 = 11. Some sempre os pontos antes de entregar a folha à turma.'),
(5,'Na equação 3x − 2 = x + 8, a IA respondeu x = 4. O que a conferência mostra?',['Está certo: os dois lados dão 10.','Está errado: um lado dá 10 e o outro, 12.','Está certo: os dois lados dão 12.','Está errado: um lado dá 14 e o outro, 12.'],'B','Com x = 4, o lado esquerdo dá 10 e o direito, 12. A resposta certa é x = 5, que dá 13 dos dois lados.'),
(6,'A prova está no Formulários Google, e a turma vai responder ao longo do dia. O que evita que o gabarito circule?',['Enviar aos alunos o endereço da tela de edição.','Escrever a conta completa na dica de cada questão.','Desligar “Respostas corretas” até todos terminarem.','Pedir o nome completo do aluno na primeira pergunta.'],'C','Ligue de novo quando a turma terminar. E a dica não pode trazer a conta pronta, porque aparece logo depois do envio.'),
(7,'Um aluno tem 8 e 7, e falta uma das três notas. O que a planilha da aula deve mostrar?',['O aviso “Falta nota”.','A média 7,5.','A média 5.','O aviso “Aprovado”.'],'A','Sozinha, a função MÉDIA pula a célula vazia e mostra 7,5. Por isso, a fórmula conta as notas antes de calcular.'),
(8,'São três notas, e a média para passar é 6. O aluno já tirou 5 e 4. Quanto ele precisa tirar na terceira prova?',['4,5','6','7,5','9'],'D','Média 6 em três notas pede 18 pontos. Ele já somou 9, então faltam 9.'),
(9,'Você vai completar à mão um recado para a família. Qual frase é um fato?',['Está desinteressado nas aulas deste mês.','Não entregou 2 das 3 listas deste mês.','Parece cansado e sem apoio em casa.','Podia render muito mais, se quisesse.'],'B','O fato é o que você viu e pode mostrar. As outras frases são palpites. E o fato entra no recado pela sua mão, sem passar pela IA.'),
(11,'O título do slide ficou comprido e foi cortado pelo modelo do Canva. O que você tenta primeiro?',['Cortar palavras do título.','Diminuir a letra até caber.','Trocar por um item com coroa.','Apagar a imagem do slide.'],'A','Letra pequena não chega à última carteira. E a coroa marca item do plano pago.'),
(13,'Uma tarefa levava 40 minutos. Com IA, você gastou 8 para pedir e 35 para conferir. Qual foi o resultado?',['Ganhou 32 minutos.','Ganhou 5 minutos.','Perdeu 3 minutos.','Perdeu 8 minutos.'],'C','8 + 35 = 43 minutos. Conferir conta como tempo. Nesta tarefa, o jeito antigo foi melhor.'),
(14,'O bimestre tem 20 aulas. A IA planejou 17 de conteúdo, 2 de avaliação e 3 de recuperação. O que você faz?',['Aceita, porque o conteúdo cabe em 20 aulas.','Corta 1 aula, porque o plano somou 21.','Tira a recuperação e mantém todo o resto.','Corta 2 aulas, porque o plano somou 22.'],'D','17 + 2 + 3 = 22. Some as aulas primeiro. Depois, leia o texto oficial da BNCC ao lado de cada assunto.'),
(15,'Você tem 30 redações para corrigir. Qual uso da IA respeita a regra do curso?',['Enviar as fotos sem o nome dos alunos.','Testar os critérios com respostas inventadas.','Trocar cada nome por um código e enviar.','Pedir a nota e revisar só as mais baixas.'],'B','Texto, foto e código continuam sendo dados do aluno. A IA ajuda a afiar a régua, e quem lê e dá a nota é você.'),
(16,'A folha traz um gráfico de consumo e pergunta: “Qual dia teve o maior consumo?” Qual descrição serve para o leitor de tela?',['Gráfico de barras: terça foi o dia de maior consumo.','Gráfico colorido sobre o consumo de água de uma casa.','Gráfico de barras, em litros: segunda 120, terça 150, quarta 90.','Gráfico ao lado, com a barra maior pintada de azul-escuro.'],'C','Ela traz os mesmos dados do gráfico e não entrega a resposta. A primeira responde à pergunta; as outras não informam os valores.'),
(17,'No modelo do conselho de classe, a frase sobre presença está em branco, e você não anotou as faltas. O que escreve?',['“É assíduo”, porque não se lembra de faltas.','Nada, até consultar o diário da turma.','A frase que a IA sugerir para o espaço.','“Presença regular”, que serve para todos.'],'B','Lacuna sem fato fica vazia. Cada frase do conselho precisa de um registro que a sustente.'),
(18,'No quiz: “Como se chama a passagem da água do estado líquido para o gasoso?” Resposta: vaporização. Qual alternativa errada dá briga?',['Fusão.','Condensação.','Solidificação.','Evaporação.'],'D','A evaporação é um tipo de vaporização, e a equipe pode defender essa resposta. A planilha não percebe isso.'),
(19,'Você pediu uma atividade sem dizer o tema, e o assistente inventou um. Qual é o conserto que vale para as próximas vezes?',['Mudar a ficha: sem tema, ele pergunta antes.','Apagar o tema e escrever outro na atividade.','Trocar de ferramenta sempre que ele errar.','Repetir o pedido até ele acertar o tema.'],'A','Corrigir a atividade resolve um dia. Corrigir a ficha resolve as próximas conversas.'),
(20,'Uma prova curta foi feita por 20 alunos, e a marca para retomar é 60%. Acertos: aula 1, 18 e 16; aula 2, 9 e 11; aula 3, 15 e 13. Qual aula volta?',['A aula 1.','A aula 2.','A aula 3.','Nenhuma delas.'],'B','As médias são 85%, 50% e 70%. Só a aula 2 ficou abaixo da marca. Antes de voltar a ela, releia as duas perguntas.'),
]
from collections import Counter
assert 3+3+2+3==11 and 3*4-2==10 and 4+8==12 and 3*5-2==5+8==13 and 18-5-4==9 and 40-8-35==-3 and 17+2+3==22
assert [(a+b)/2/20*100 for a,b in ((18,16),(9,11),(15,13))]==[85,50,70]
assert all(len(set(q[2]))==4 for q in Q); assert 13/18>=.7>12/18 and 14/20>=.7
print('questões',len(Q),Counter(q[3] for q in Q),'certa é a mais longa em',sum(max(q[2],key=len)==q[2]['ABCD'.index(q[3])] for q in Q))
o='''# Avaliação final: IA para Professores

São 18 questões, uma por aula pronta. As questões das aulas 10 e 12 entram quando essas aulas forem aprovadas, e a avaliação fica com 20.

Nota mínima sugerida: 70%. Com 18 questões, são 13 acertos. Com 20, são 14.

## Como cadastrar na Hotmart

1. Na Área de Membros, abra o último módulo, clique em Adicionar e escolha Quiz.
2. Escolha o tipo Exercício, que tem uma resposta certa e nota final.
3. Preencha a nota mínima de 70% e permita refazer.
4. Copie cada questão e marque a alternativa do gabarito, que está no fim deste documento.
5. Ligue o sorteio da ordem das perguntas e das respostas.
6. Mostre as respostas só depois do resultado. Se o quiz tiver um campo de comentário, cole ali o do gabarito.

O menu pode mudar. Passo a passo da Hotmart: [tipos de quiz](https://help.hotmart.com/pt-br/article/115003681411/quais-os-tipos-de-quiz-existem-na-sua-area-de-membros-e-como-configurar).

Não marque o módulo Professor Inteligente como extra. A Hotmart não exige as aulas de módulo extra para emitir o certificado, e a avaliação cobra esse conteúdo.

## Questões
'''
for i,(a,p,al,c,k) in enumerate(Q,1):
    o+=f'\n### Questão {i}\n\n{p}\n\n'+'\n'.join(f'{l}) {t}  ' for l,t in zip('ABCD',al))+'\n'
o+='\n## Gabarito comentado\n\n| Questão | Aula | Resposta | Comentário |\n|:-----|:----|:------|:------------------------------|\n'
for i,(a,p,al,c,k) in enumerate(Q,1): o+=f'| {i} | {a} | {c} | {k} |\n'
open('avaliacao-final.md','w').write(o)
