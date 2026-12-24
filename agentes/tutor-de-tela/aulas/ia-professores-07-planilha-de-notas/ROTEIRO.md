# Aula 7: A planilha que calcula média e recuperação

Gravada em 24/12/2026: Gemini gratuito e Planilhas Google. Duração: 5 minutos e 15 segundos.

**Ao final, o professor consegue:** montar uma planilha que calcula média, recuperação e situação com a regra da escola dele, e testar se ela está certa.

## Roteiro, bloco a bloco

### 1. A calculadora cansada

- Trinta alunos, três notas cada: são noventa números para digitar na calculadora. E ainda falta a recuperação.
- No aluno dezessete, você já não sabe se apertou o mais.
- Hoje você monta uma planilha que calcula média, recuperação e situação. De graça, com o Gemini e o Planilhas Google.

### 2. A planilha em oito colunas

- Abra uma planilha em branco e escreva os títulos na primeira linha.
- São eles: código, três notas, média, recuperação, nota final e situação.
- Cada informação fica na sua coluna, porque é ali que a fórmula vai procurar. *(tarja: Títulos — uma informação por coluna)*
- No lugar do nome, um código, como A zero um. A lista com os nomes fica só com você. *(tarja: Código — no lugar do nome)*
- Coloquei seis alunos inventados. Eles nunca faltam, mas um deles está sem uma nota.
- Guarde esse aluno, o A zero cinco. Ele vai aprontar daqui a pouco.

### 3. A conta que parece certa

- Primeiro, o jeito que todo mundo faz: a função MÉDIA, puxada para a turma inteira.
- O A zero cinco tem só duas notas, oito e sete. Olhe a média dele: sete e meio. *(tarja: Média enganosa — falta uma nota aqui)*
- A planilha não avisou nada. A função MÉDIA simplesmente pula a célula vazia.
- O aluno faltou à prova e passou. É o sonho de qualquer turma.
- Se a prova ainda vai acontecer, essa nota não existe. O certo é a planilha gritar: falta nota.

### 4. A regra da sua escola

- Agora, o Gemini. Eu não mando nota nenhuma, só explico a planilha e a regra da escola.
- Digo o que tem em cada coluna e onde os alunos começam: na linha dois.
- A regra é a parte que muda. Aqui, média seis, e vale a maior entre a média e a recuperação. *(tarja: Regra da escola — troque pela sua)*
- E limito as funções. Sem isso, nos meus testes, ele inventou um nome que o Planilhas não conhece. *(tarja: Só estas funções — evita nome inventado)*
- Inventar nome de função é tipo aluno que cita autor que não existe.

### 5. Colar, puxar e testar

- Pronto, vieram as três fórmulas: uma para a média, uma para a nota final e uma para a situação. *(tarja: Fórmula da média — cole em E2)*
- Copie e cole cada uma na linha dois, na coluna certa. O primeiro aluno já aparece aprovado, com nota final oito. *(tarja: Primeira linha — já calculou sozinha)*
- Agora, clique na média e puxe para baixo, até o último aluno.
- Depois, marque a nota final e a situação e puxe as duas juntas, por este quadradinho azul. *(tarja: Alça — puxe para baixo)*
- Pronto. O A zero cinco agora aparece com Falta nota nas três colunas. *(tarja: Falta nota — a planilha avisou)*
- Acabou a mamata do A zero cinco.
- Antes de confiar, confira três alunos na mão: um que passa fácil, um da recuperação e um no limite.
- O A zero dois tirou média cinco e fez sete na recuperação. Nota final sete, aprovado. *(tarja: Nota final — vale a maior)*
- O A zero três está no limite: a conta dá cinco vírgula nove seis, e arredonda para seis. *(tarja: No limite — arredondou para 6)*
- Se a sua escola não arredonda, tire isso do pedido. Quem manda na regra é a escola.

### 6. Do cálculo ao lançamento

- Chegou a nota que faltava? Digite na célula, e média, nota final e situação mudam na hora. *(tarja: Nota nova — tudo se recalcula)*
- O A zero cinco fez a prova e passou. Dessa vez, de verdade.
- Use vírgula, e não ponto. Com ponto, sete ponto cinco vira uma data: sete de maio. *(tarja: Virou data — digite 7,5 com vírgula)*
- A média ficou maluca, e o A zero seis, que estava em recuperação, saiu aprovado.
- É o primeiro aluno do mundo aprovado pelo calendário.
- Desfaça, confira e só então passe as notas para o sistema da escola, aluno por aluno. Essa parte é sua.
- No próximo bimestre, faça uma cópia da planilha e troque só as notas.

### 7. Grátis ou pago?

- Existe uma versão em que o Gemini trabalha dentro da planilha e escreve a fórmula na célula.
- Para conta pessoal, ela vem a partir do AI Pro: noventa e seis reais e noventa e nove centavos por mês. *(tarja: Google AI Pro — R$ 96,99 por mês)*
- Para três fórmulas que você cola uma vez por ano, não vale. O gratuito resolve.
- Guarde o dinheiro para o churrasco do fim do bimestre.

### 8. Seu desafio

- Seu desafio: monte a planilha de uma turma, com a regra da sua escola.
- Apague uma nota de propósito e veja se ela avisa. Se não avisar, volte ao Gemini.
- Use este modelo e troque só os colchetes. *(tarja: Modelo da planilha — troque só os colchetes)*
- O tempo que sobrar é seu. Vale família, vale sofá, vale não fazer nada.
- Na próxima aula, a mesma planilha mostra quem precisa de ajuda antes do fim do bimestre. Até lá!
- Pode deixar a calculadora dormir.

## Pedido para o Gemini

**Da aula:** Crie as fórmulas da minha planilha de notas, no Planilhas Google em português. Coluna A: código do aluno. B, C e D: três notas. E: média. F: nota da recuperação. G: nota final. H: situação. Os alunos começam na linha 2. Regra da escola: média simples, arredondada para uma casa decimal. A nota final é a maior entre a média e a recuperação. Nota final 6 ou mais é "Aprovado". Abaixo de 6 é "Recuperação" se F estiver vazia, e "Reprovado" se F tiver nota. Se faltar uma das três notas, escreva "Falta nota" em E, G e H. Use só as funções SE, CONT.NÚM, MÉDIA, ARRED e MÁXIMO. Dê uma fórmula para E2, uma para G2 e uma para H2.

**Modelo:** Crie as fórmulas da minha planilha de notas, no Planilhas Google em português. Coluna A: código do aluno. B, C e D: três notas. E: média. F: nota da recuperação. G: nota final. H: situação. Os alunos começam na linha 2. Regra da escola: [média simples, arredondada para uma casa decimal]. A nota final é [a maior entre a média e a recuperação]. Nota final [6] ou mais é "Aprovado". Abaixo de [6] é "Recuperação" se F estiver vazia, e "Reprovado" se F tiver nota. Se faltar uma das três notas, escreva "Falta nota" em E, G e H. Use só as funções SE, CONT.NÚM, MÉDIA, ARRED e MÁXIMO. Dê uma fórmula para E2, uma para G2 e uma para H2.

Se a sua escola usa pesos ou outra regra, escreva a regra no lugar dos colchetes e teste de novo. Pesos costumam pedir outras funções: acrescente-as à lista.

## Fórmulas que o Gemini deu na gravação

- **E2:** `=SE(CONT.NÚM(B2:D2)<3; "Falta nota"; ARRED(MÉDIA(B2:D2); 1))`
- **G2:** `=SE(CONT.NÚM(B2:D2)<3; "Falta nota"; MÁXIMO(E2; F2))`
- **H2:** `=SE(CONT.NÚM(B2:D2)<3; "Falta nota"; SE(G2>=6; "Aprovado"; SE(CONT.NÚM(F2)=0; "Recuperação"; "Reprovado")))`

## Turma fictícia da gravação

| Código | Nota 1 | Nota 2 | Nota 3 | Média | Recuperação | Nota final | Situação |
|---|---|---|---|---|---|---|---|
| A01 | 8 | 7 | 9 | 8 |  | 8 | Aprovado |
| A02 | 5 | 6 | 4 | 5 | 7 | 7 | Aprovado |
| A03 | 6 | 6 | 5,9 | 6 |  | 6 | Aprovado |
| A04 | 4 | 5 | 3 | 4 | 5 | 5 | Reprovado |
| A05 | 8 |  | 7 | Falta nota |  | Falta nota | Falta nota |
| A06 | 5 | 4 | 6 | 5 |  | 5 | Recuperação |

No bloco 6, a nota que falta ao A05 entra como 6: (8 + 6 + 7) ÷ 3 = **7**, aprovado. O 7.5 com ponto entra na Nota 1 do A06 e depois é desfeito.

## O que os testes mostraram

- **Pedido final:** 4 respostas do Gemini gratuito, todas certas em 10 alunos fictícios, inclusive nota zero, nota faltando e média no limite. Uma quinta conversa não terminou no tempo do teste.
- **Sem limitar as funções:** as 3 respostas que vieram usavam `É.NÚM` ou `É.NÚMERO`. No Planilhas, `É.NÚMERO` dá erro (`#NAME?`). Por isso o pedido limita as funções.
- **Só com MÉDIA:** o A05 sai com 7,5 e “Aprovado”, mesmo sem uma nota.
- Os 10 alunos foram calculados no LibreOffice. Os 6 da aula foram repetidos no Planilhas Google, na gravação, com o resultado da tabela acima.

## Grátis ou pago: conferido em 24/12/2026

- **Grátis:** a planilha, as fórmulas e o Gemini no site. Fazem a aula inteira.
- **Pago:** em conta pessoal, o Gemini que cria e edita planilhas é liberado no Google AI Pro e no Ultra ([anúncio do Google, junho de 2026](https://workspaceupdates.googleblog.com/2026/06/expanded-language-support-for-gemini-in-sheets.html)). O AI Plus não aparece na lista.
- **Preço:** AI Pro, R$ 96,99 por mês ([página de planos](https://gemini.google/br/subscriptions/?hl=pt-BR)).

## Conferido no Planilhas Google

- As três fórmulas funcionam coladas direto, sem erro.
- Digitar 7.5, com ponto, vira a data 07/05: a média fica errada e o aluno sai "Aprovado".
- O A03 mostra 6 depois do arredondamento.
- O Planilhas abre um painel lateral e uma faixa de propaganda. Pode fechar os dois.

## Cuidados

- A IA recebe só a regra e as colunas, nunca as notas.
- Só códigos fictícios na tela. Nada de nome, turma real ou dado da escola.
- A regra de aprovação é um exemplo. Vale a regra da escola de cada professor.
- O lançamento no sistema da escola é feito e conferido pelo professor.
