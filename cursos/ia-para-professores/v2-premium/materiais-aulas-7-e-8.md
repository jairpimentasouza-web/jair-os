# Aulas 7 e 8 (V2): pedidos, fórmulas e conferência

Substitui os trechos das aulas 7 e 8 na apostila Premium. A apostila atual continua como está.

## Aula 7: a planilha que calcula média e recuperação

**Pedido completo.** Troque o que está entre [colchetes].

```text
Crie as fórmulas da minha planilha de notas, no Planilhas Google em português. Coluna A: código do aluno. B, C e D: três notas. E: média. F: nota da recuperação. G: nota final. H: situação. Os alunos começam na linha 2.
Regra da escola: [média simples, arredondada para uma casa decimal]. A nota final é [a maior entre a média e a recuperação]. Nota final [6] ou mais é "Aprovado". Abaixo de [6] é "Recuperação" se F estiver vazia, "Faltou à recuperação" se F for a letra F, e "Reprovado" se F tiver nota.
Proteção: se B, C, D ou F tiver número menor que 0 ou maior que 10, escreva "Conferir nota" em E. Se não, e faltar uma das três notas, escreva "Falta nota" em E. Quando E mostrar um desses avisos, repita o aviso em G e H.
Use só as funções SE, OU, CONT.NÚM, MÉDIA, ARRED, MÁXIMO e MÍNIMO. Na proteção, use MÍNIMO e MÁXIMO com B2:D2 e F2, porque eles ignoram texto. Dê só três fórmulas, uma para E2, uma para G2 e uma para H2, sem outras versões.
```

**As três fórmulas da aula**, para comparar com as suas:

```text
E2  =SE(OU(MÍNIMO(B2:D2;F2)<0;MÁXIMO(B2:D2;F2)>10);"Conferir nota";SE(CONT.NÚM(B2:D2)<3;"Falta nota";ARRED(MÉDIA(B2:D2);1)))
G2  =SE(OU(E2="Conferir nota";E2="Falta nota");E2;MÁXIMO(E2;F2))
H2  =SE(OU(E2="Conferir nota";E2="Falta nota");E2;SE(G2>=6;"Aprovado";SE(F2="";"Recuperação";SE(F2="F";"Faltou à recuperação";"Reprovado"))))
```

O Gemini pode escrever de outro jeito. Vale o resultado dos testes, não o desenho da fórmula.

**Teste com estes cinco casos antes de usar com a turma:**

| Nota 1 | Nota 2 | Nota 3 | Recuperação | Deve dar |
|---|---|---|---|---|
| 8 | 7 | 9 | | média 8, Aprovado |
| 6 | 6 | 5,9 | | média 6, Aprovado (5,97 arredonda para 6) |
| 5 | 4 | 6 | F | Faltou à recuperação |
| 8 | | 7 | | Falta nota |
| 5 | 75 | 6 | | Conferir nota |

- **Vírgula, não ponto:** na planilha em português, escreva 7,5. Com ponto, o valor pode não ser lido como nota.
- **Regra diferente?** Na planilha pronta, abra a aba Regras: pesos, arredondamento, média para passar e três regras de recuperação. O aviso de nota fora de 0 a 10 já vem ligado.

## Aula 8: quem precisa de ajuda

| Sinal | O que quer dizer | O que fazer |
|---|---|---|
| Ajuda agora | precisa tirar mais do que a média que vem tirando | descubra a dificuldade e planeje um reforço |
| Só com recuperação | precisaria de mais de 10 na última prova | planeje já a recuperação |
| Ver faltas | chegou ao limite de faltas da aba Regras (vem com 5) | converse com o aluno e siga a regra da escola |
| Em dia | está no caminho | olhe de novo na próxima nota |

A nota e as faltas têm sinais separados: um não esconde o outro. A aba Painel junta quem olhar primeiro. Sinal não é rótulo e não se mostra para a turma.

> **Mudou por causa da Resolução CNE/CP nº 1/2026.** Os pedidos abaixo não levam nada de um aluno específico, nem com código. O que é do aluno você completa à mão.

**Pedido do plano de ajuda:** diga a dificuldade, e não quem tem a dificuldade. Quem vai para cada grupo você decide, na sua planilha.

```text
Sou professor de [Matemática] do [7º ano]. A próxima prova é daqui a [duas semanas] e cobra [soma de frações com denominadores diferentes]. Corrigi as provas e encontrei duas dificuldades na turma. Dificuldade 1: [somar também os denominadores]. Dificuldade 2: [não reconhecer frações equivalentes]. Crie um plano em uma tabela com dificuldade, objetivo, atividade de 15 minutos na aula e uma pergunta para saber se funcionou, com a resposta. São 2 atividades por dificuldade. Use só papel e lápis e escreva as frações assim: 1/4. Não invente motivos para a dificuldade. Escreva tudo em texto, para eu imprimir.
```

**Se o plano parar na parte fácil,** não comece de novo. Na mesma conversa, peça o que faltou. Foi o que aconteceu na aula:

```text
Faltou o que a prova cobra. Acrescente 2 atividades de 15 minutos sobre [soma de frações com denominadores diferentes], começando por [1/2 + 1/4]. Mostre só as 2 novas, em uma tabela igual, com a pergunta e a resposta.
```

**Confira:** refaça as contas das perguntas e das respostas; veja se alguma pergunta do plano treina o que a prova cobra.
