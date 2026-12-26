# Aula 14: O ano inteiro no papel (planejamento com IA e BNCC)

**Situação:** roteiro proposto em 26/12/2026, aguardando aprovação do Jair. Ainda não gravado.

**Ao final, o professor consegue:** montar o plano do ano e o de um bimestre com a IA gratuita, e conferir cada habilidade com o texto oficial da BNCC.

**Ideia central:** código certo não garante assunto certo. A IA distribui; quem confere é o professor.

**Ferramentas:** Gemini gratuito, sem login, e Planejador BNCC do kit (Planilhas Google). **Exemplo:** Geografia, 6º ano.

## Roteiro, bloco a bloco

### 1. Fevereiro chega sem avisar
- Todo ano é igual: a escola pede o planejamento, e o professor descobre que fevereiro já é amanhã.
- Hoje saem duas coisas: o plano do ano e o primeiro bimestre, semana por semana.
- E sem copiar o do ano passado trocando só a data. Ninguém aqui faz isso, claro. *(leve)*

### 2. O plano do ano
- O segredo é dar os seus números. Diga quantas aulas você tem em cada bimestre. *(tarja: Suas aulas — os números são seus)*
- Peça também para guardar aulas de avaliação e de recuperação. *(tarja: Avaliação e recuperação — reserve desde o começo)*
- Saiu a tabela: treze habilidades em quatro bimestres. *(tarja: Plano do ano — treze habilidades)*
- Aula de recuperação reservada em fevereiro. O professor de novembro agradece. *(leve)*

### 3. Faltou alguma?
- Cole a tabela no planejador, que vem com a aula. *(tarja: Aba Ano — cole aqui)*
- Ele soma as aulas e avisa se fechou. *(tarja: Conferência — a soma fechou)*
- Na aba Cobertura, escreva o começo do código e veja se alguma habilidade faltou ou repetiu. *(tarja: Cobertura — o que falta aparece)*
- É a chamada das habilidades. E nenhuma responde pela colega. *(leve)*

### 4. O bimestre, semana por semana
- Volte ao Gemini e peça só o primeiro bimestre, em dez semanas. *(tarja: Um bimestre — peça por partes)*
- Peça um código por linha e atividades que não precisem de internet.
- Porque a internet da escola também tem semana de planejamento. *(leve)*

### 5. O código certo com o assunto errado
- Cole as semanas no planejador. Ao lado de cada código aparece o texto oficial. *(tarja: Texto oficial — direto da BNCC)*
- Agora leia os dois. Este código existe, mas o assunto não é o dele! *(tarja: Não combina — código certo, assunto errado)*
- Nos meus testes, isso aconteceu em três de seis conversas. Por isso, confira sempre.
- É como aluno que acerta a página do livro, mas é o livro de outra matéria. *(leve)*

### 6. O conserto
- Copie o texto oficial, cole no pedido e mande refazer só aquelas linhas. *(tarja: Texto oficial — a IA segue o texto)*
- Compare de novo. Agora combina? Marque sim. *(tarja: Combina? — quem decide é você)*
- E confira o currículo da sua rede. Ele pode ter habilidades a mais.
- Precisa pagar? Para este planejamento, não. Tudo aqui foi feito na versão gratuita.

### 7. Seu desafio
- Seu desafio: planeje um bimestre da sua disciplina e confira todas as linhas.
- Troque a disciplina, o ano e o número de aulas. O caminho é o mesmo.
- Marque o tempo na calculadora da aula treze, com a conferência incluída.
- Plano pronto é bússola, não algema: semana com feriado e gincana sempre vence. Até a próxima! *(leve)*

## Pedidos para o Gemini

**1. O ano**

```text
Sou professor de Geografia do 6º ano. Monte o plano do ano com as 13 habilidades da BNCC, de EF06GE01 a EF06GE13, sem repetir e sem deixar nenhuma de fora. Tenho 2 aulas por semana: 20 aulas no 1º bimestre, 18 no 2º, 20 no 3º e 18 no 4º. Em cada bimestre, guarde 2 aulas para avaliação e 2 para recuperação. Responda só com uma tabela curta: bimestre, tema, códigos, aulas de conteúdo, avaliação, recuperação e total.
```

**2. O bimestre**

```text
Agora detalhe só o 1º bimestre, em 10 semanas de 2 aulas. Tabela curta: semana, assunto, código, atividade simples sem internet e número de aulas. Um código por linha. Nas semanas de avaliação e de recuperação, deixe o código vazio.
```

**3. O conserto** (o código muda conforme a gravação)

```text
O texto oficial da EF06GE07 é: "Explicar as mudanças na interação humana com a natureza a partir do surgimento das cidades." Refaça só as linhas da EF06GE07 para combinar com esse texto.
```

**Modelo reutilizável:** troque a disciplina, o ano, os códigos, o número de aulas e o texto oficial. A aba Cobertura mostra quantas habilidades há em cada grupo.

## Planejador BNCC (do kit)

- Pasta: `cursos/ia-para-professores/v2-premium/planejador/` (exemplo e versão limpa).
- Abas: Ano, Bim 1 a Bim 4, Cobertura, BNCC e Como usar.
- Traz as 1.304 habilidades do Ensino Fundamental, de todas as disciplinas, com o texto oficial e a página do PDF.

## O que já foi testado (26/12/2026)

- **Texto da BNCC:** retirado do PDF oficial do MEC (600 páginas) por dois caminhos. Os 1.304 códigos estão presentes. Os textos bateram, menos dois; nesses, a falha era da primeira leitura.
- **Planilha:** 24 planilhas com dados sorteados, 3.770 conferências contra uma segunda conta, 0 erro. Teste no LibreOffice; falta conferir no Google, na tela.
- **Gemini gratuito, sem login:** 6 conversas completas. Nas 6, o plano do ano trouxe as 13 habilidades sem repetir e as somas certas. Em 3, o plano do bimestre trocou o assunto de alguma habilidade. Exemplos: "redes de transporte" na EF06GE07 (surgimento das cidades) e "coordenadas geográficas" na EF06GE09 (modelos tridimensionais).
- **Conserto:** testado em 3 conversas; nas 3, o assunto passou a combinar com o texto.

## Limites que a aula diz com clareza

- O erro não aparece sempre. Vou gravar mais de uma conversa e usar uma em que ele aconteça de verdade; a fala conta a proporção dos testes.
- A planilha mostra o texto oficial, mas não julga se o assunto combina.
- Não traz Educação Infantil, Ensino Médio nem currículos estaduais e municipais.
- Em seis testes a proporção é só uma amostra pequena, não uma taxa de erro do Gemini.
