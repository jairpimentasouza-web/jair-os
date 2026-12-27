# Aula 17: Conselho sem chute (relatório, recuperação e fala no conselho)

**Situação:** gravada e aprovada na parte técnica e na revisão visual em 26/12/2026 (4min08s, 18 tarjas); CERTIFICADA com o aval do Jair em 27/12/2026.

**Ao final, o professor consegue:** registrar fatos em vez de palpites, gerar um relatório em que cada frase aponta o registro de origem, montar uma recuperação com um alvo só e preparar uma fala curta para o conselho.

**Ideia central:** a IA só escreve o que você registrou. Frase sem registro não vai para o conselho.

**Ferramentas:** Gemini gratuito, sem login, e a Ficha de Registros do kit (Planilhas Google). **Exemplo:** Matemática, 7º ano, soma de frações, estudantes A7 e A3. Dados inventados, e isso aparece na tela.

**Diferença para as aulas 8 e 9:** a 8 acha quem precisa de ajuda pela nota e monta plano por grupo; a 9 escreve para a família. Aqui, os registros de um estudante viram relatório, recuperação individual e fala para o conselho.

## Roteiro gravado, bloco a bloco

### 1. Três minutos por aluno
- Conselho de classe. Chega a sua vez, e perguntam: e este aluno, professor?
- Você sabe a nota. Mas o que ele aprendeu, e o que já foi tentado?
- Hoje a inteligência artificial escreve o rascunho do relatório, mas só com o que você registrou.
- Memória de professor em fim de bimestre é igual a celular velho: vive sem espaço. *(leve)*

### 2. Só a nota não basta
- No Gemini gratuito, primeiro o pedido apressado: nota, faltas e uma lista não entregue. *(tarja: Pedido apressado — só nota e faltas)*
- O texto sai bonito. Mas veja: ele liga o resultado às faltas e à lista. Quem verificou isso? *(tarja: Palpite da IA — causa que ninguém verificou)*
- Testei cinco vezes. Nas cinco apareceu essa ligação, e nenhuma contou o que o aluno já sabe.
- Nem podia contar. Eu não informei.
- Ele fez como a gente na prova oral: não sabia e falou bonito. *(leve)*

### 3. Anote o que você viu
- Esta é a Ficha de Registros, do kit. Uma linha por acontecimento: data, código, fato e tipo. *(tarja: Um fato por linha — data, código e tipo)*
- Desinteressado não é fato, é palpite. A ficha avisa. *(tarja: Fato ou palpite — a ficha pede releitura)*
- Então eu troco pelo que vi: A três não respondeu à pergunta da aula. *(tarja: O que eu vi — agora está pronto)*
- Na aba Conselho, ela mostra o que ainda falta registrar. Do A três, falta um avanço. *(tarja: Falta um avanço — procure antes do conselho)*
- Avanço existe. Às vezes, ele só se esconde melhor que o apagador. *(leve)*

### 4. O relatório com prova
- O A sete está completo. Copie os registros dele, sem nome, sem saúde e sem família. *(tarja: Texto para a IA — só o código)*
- No pedido, a regra principal: cada frase termina com o número do registro. *(tarja: Número no fim — de onde saiu a frase)*
- Peça também para começar pelo que ele já sabe, e não inventar causa nem diagnóstico.
- Chegou. Ele soma frações com denominadores iguais e até explicou no quadro. Está no registro dois. *(tarja: Começa pelo avanço — com o número do registro)*
- E o que os registros não respondem virou pergunta para o conselho. Pergunta, não acusação. *(tarja: Virou pergunta — ninguém inventou o motivo)*
- Número no fim da frase é igual a nota fiscal: dá para conferir depois. *(leve)*

### 5. A recuperação tem alvo
- Agora a recuperação. Refazer a matéria inteira é castigo, para ele e para você. *(leve)*
- O alvo é um só: somar frações com denominadores diferentes. E o plano parte do desenho, que já funcionou. *(tarja: Um alvo só — três semanas)*
- Cada semana tem uma atividade de vinte minutos e um jeito de verificar se funcionou. *(tarja: Como verificar — o que olhar no fim)*
- No fim, quatro contas com gabarito. Refaça as quatro: em um dos testes, o gabarito aceitava uma conta errada. *(tarja: Refaça as contas — gabarito também erra)*

### 6. Sua vez de falar
- Falta a sua fala: um avanço, uma dificuldade, o que já foi tentado e o próximo passo. *(tarja: Quatro partes — até sessenta palavras)*
- Peça que diga quem fez cada coisa. Sem isso, nos testes, sumiu que o próprio aluno explicou no quadro. *(tarja: Quem fez — aluno ou professor)*
- Leia em voz alta e compare. Em três de sete testes, entrou um detalhe errado ou inventado. *(tarja: Compare com a ficha — detalhe a mais, corte)*
- Aqui, ela diz que ele erra sem desenho. Nenhum registro fala de desenho na prova. Então, corte. *(tarja: Fora dos registros — ninguém anotou isso)*
- Se a frase não tem registro, ela não vai para o conselho.
- Igual àquele colega que entra na reunião sem ser convidado. *(leve)*

### 7. Seu desafio
- Precisa pagar? Para isto, não. Usei a versão gratuita e a ficha do kit.
- Seu desafio: escolha um aluno e registre três fatos nesta semana. Pelo menos um avanço. *(tarja: Seu desafio — três fatos, um avanço)*
- O relatório final segue o modelo da sua escola, e a decisão é do conselho, não da IA.
- Na próxima aula, a revisão vira jogo. Até lá!
- E que o café do conselho esteja quente. Isso a IA ainda não resolve. *(leve)*

## Pedidos para o Gemini

**1. O pedido apressado** (para mostrar o problema)

```text
Escreva o relatório pedagógico do aluno A7 para o conselho de classe. Ele é do 7º ano, tirou 4,5 na prova de frações, não entregou uma lista e tem 4 faltas em 20 aulas de Matemática.
```

**2. O relatório com prova**

```text
Sou professor de Matemática do 7º ano. Escreva o relatório do estudante A7 para o conselho de classe, em até 120 palavras.

Regras: use só os registros abaixo e ponha o número do registro no fim de cada frase. Não invente causa, sentimento, família nem diagnóstico. Comece pelo que A7 já sabe. No fim, faça até 3 perguntas sobre o que os registros não respondem.

Registros:
1) 05/05: A7 acertou 3 de 10 contas da lista de frações e errou as somas com denominadores diferentes.
2) 12/05: A7 explicou no quadro, para a turma, a soma com denominadores iguais.
3) 19/05: A7 não entregou a segunda lista.
4) 26/05: A7 tirou 4,5 na prova: acertou todas as somas com denominadores iguais e nenhuma com denominadores diferentes.
5) 29/05: O professor ofereceu monitoria e A7 foi.
6) 02/06: Na monitoria, com desenho, A7 acertou 2 de 3 somas com denominadores diferentes.
7) 09/06: A7 tem 4 faltas em 20 aulas no bimestre.
```

**3. A recuperação**

```text
Agora faça um plano de recuperação de 3 semanas, só para a soma de frações com denominadores diferentes. Comece pelo que A7 já sabe fazer. Responda com uma tabela curta: semana, objetivo, atividade de 20 minutos e como verificar. Depois da tabela, escreva 4 contas para a verificação final e o gabarito, só com a conta e o resultado.
```

**4. A fala no conselho**

```text
Agora escreva o que eu vou dizer no conselho, em até 60 palavras: um avanço, uma dificuldade, o que já foi tentado e o próximo passo. Diga quem fez cada coisa. Use só os registros e o plano. Não use rótulo e não prometa aprovação.
```

**Modelo reutilizável:** troque a disciplina, o ano, o alvo e os registros. Use só código: sem nome, saúde, família ou laudo.

## Ficha de Registros (do kit)

- Pasta: `cursos/ia-para-professores/v2-premium/registros/` (exemplo e versão limpa, geradas por `gerar.py`). No Drive, em V2.0 PREMIUM.
- **Registros:** data, código, o que aconteceu e tipo. Avisa "É fato ou palpite?" quando acha uma palavra da aba Palavras, e "Use só o código" quando o código tem mais de 4 letras.
- **Conselho:** mostra, para cada código, se falta um avanço, a dificuldade ou o que foi tentado.
- **Texto para a IA:** junta e numera só os registros prontos do código escolhido.

## O que já foi testado (26/12/2026, Gemini gratuito, sem login)

- **Pedido apressado:** 5 conversas completas. Nas 5, a IA ligou as faltas ou a lista ao resultado ou a possíveis lacunas, sem que isso tivesse sido verificado. Nenhuma disse o que o estudante já sabe, mas o pedido também não informava.
- **Relatório com regras, primeira versão:** 5 conversas completas. As 5 citaram os registros certos, sem causa inventada, e terminaram com três perguntas.
- **Primeira versão do plano e da fala, com dois problemas:** em 1 das 5, o gabarito trouxe "também aceito" com uma conta que dá 1 no lugar de 5/6. Em 3 das 5 falas, sumiu que foi o próprio estudante quem explicou no quadro.
- **Versão corrigida** (cada registro começa por quem fez; gabarito só com conta e resultado; "diga quem fez cada coisa"): 7 conversas completas. Nas 7, os gabaritos conferidos estavam certos e ninguém trocou quem fez o quê.
- **O que ainda pede conferência:** em 3 das 7 falas entrou um detalhe errado ou fora dos registros: "na prova sem desenho", "monitoria com o professor" e "frações iguais" no lugar de "denominadores iguais".
- **Na conversa gravada:** o relatório citou os registros certos e o gabarito confere (3/4, 1/2, 1/2 e 11/12). A fala trouxe "erra somas com denominadores diferentes sem desenho": nenhum registro fala de desenho na prova. A aula aponta esse detalhe na tela.
- **Falhas de acesso:** 4 conversas não responderam. Não entram na conta.
- **Ficha:** fórmulas conferidas no LibreOffice e na versão do Planilhas Google. Ainda não foi usada por outro professor.

## Limites que a aula diz com clareza (ou não promete)

- São poucos testes, com um caso só. Não valem como taxa de acerto do Gemini.
- A ficha procura palavras: não sabe se o registro é verdadeiro nem percebe todo palpite.
- O relatório oficial segue o modelo e as regras da escola. A decisão é do conselho.
- Nenhuma piada fala do estudante ou da dificuldade: o alvo é a memória do professor, o apagador, a IA e o café.
