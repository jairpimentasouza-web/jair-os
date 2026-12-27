---
name: mater-provas
description: Produz listas de exercícios, testes e provas de qualquer disciplina para o professor Jair, em folha limpa ou com o cabeçalho oficial da Legacy School, com questões de fonte autorizada (Banco de Questões e livros da Poliedro, vestibulares, acervo do Jair OS). Gera DOCX + PDF do aluno, gabarito comentado do professor e manifesto, com gate de qualidade e inspeção visual de todas as páginas. Use para qualquer lista, teste, prova, simulado ou avaliação, inclusive organizados pela taxonomia de Bloom.
---

# Listas, testes e provas

**Padrão: folha limpa, sem cabeçalho de escola.** O Jair não trabalha mais no Mater / São Conrado: não use o
cabeçalho, o nome nem o logo do colégio, e não peça bimestre, a menos que ele peça expressamente.
Na especificação bastam `titulo` (e `subtitulo` opcional) e `questoes`; rode `gerar` sem `--modelo` e pule a
etapa 2. O que fala de cabeçalho oficial, Tahoma e `referencia/padrao-modelo-oficial.md` só vale com `--modelo`.

**Legacy School: escola atual.** Quando o pedido for para a Legacy, use o cabeçalho oficial: baixe do Drive
(`fileId: 1Pxvbr2UF7SnnWZNvPK73qvgYAQBcozrH`) para `saidas/` e passe em `--modelo`; o gerador reconhece a escola pelo
arquivo e monta orientações, faixa do título, moldura e rodapé. O modelo e o logo não vão para o git.
- AV1: 8,0 pontos, 10 questões de 0,8, cinco alternativas, objetivas e ao menos uma discursiva, 4 a 5 páginas.
- Nível pedido pelo professor: a maioria bem fácil, algumas médias e só as 2 últimas de vestibular difícil. Essa
  ordem vale mais que a ordem dos níveis de Bloom quando as duas conflitam; `bloom` continua em cada questão.
- Recuperação semestral: 10 questões de 1,0 com os dois bimestres, inéditas em relação às AV1. Prova final: 8 de
  1,25, duas por bimestre. A AV2 é da rede: não faça.
- `periodo` ("1º SEMESTRE", "2027") substitui `bimestre`; `unidade` ("Recreio") vai ao rodapé e ao gabarito
  (padrão: Barra da Tijuca). Confirme a unidade pelo pedido.
- Adaptada: `adaptada: true` e `tipo` com "ADAPTADA"; mesma numeração e pontos da regular, 3 alternativas, frases
  curtas, FÓRMULA ou LEMBRE-SE antes do enunciado, comando em caixa alta e negrito, sem itálico. `orientacao`
  escreve o quadro antes da questão 1. Fonte: "Adaptada de …".
- `itens` com `espaco_linhas` abre uma caixa por item; `nova_pagina: true` força a quebra. Questão dividida entre
  páginas é erro do gate: reduza a figura ou as linhas da caixa.
- O conteúdo de cada bimestre vem do planejamento da Legacy no Drive/Jair OS, não do Mater.

**UERJ discursiva:** o banco anexa a tabela de constantes e o formulário da capa a toda questão e troca Ω por `?`.
Tire as tabelas, escreva só o dado necessário (`Dado: …`) e corrija o símbolo. Busque também fora do assunto óbvio:
várias de eletricidade estão classificadas em Mecânica. `assunto` por questão vira coluna do gabarito.

**Taxonomia de Bloom:** ordene as questões por nível, ponha `bloom` em cada uma (vai para a tabela do gabarito) e
`secao` na primeira de cada nível (vira subtítulo na lista). Classifique pelo que a resolução exige, não pelo
verbo do enunciado, e diga ao professor quando a banca não cobre bem um nível (objetivas quase nunca avaliam "Criar").

Script: `.claude/skills/mater-provas/scripts/mater_provas.py` (abaixo, `$MP`).
Trabalhe em `saidas/` (ignorada pelo git; o repositório é público) ou no scratchpad.

## Regras inegociáveis

- **Questões só de fonte autorizada** (livro/apostila Poliedro, caderno da turma, vestibulares
  oficiais, acervo do Jair OS), transcritas fielmente e com `fonte` registrada. Não reescreva
  enunciado, não troque dados nem a ordem das alternativas sem o professor pedir.
  Questão autoral só com pedido explícito: `politica_questoes: autoral_autorizado` + `autoral: true`.
- **Tudo digitado.** Imagem só para figura/gráfico/circuito, recortada do PDF da fonte a 300 dpi
  ou redesenhada. Nunca foto de livro, nunca a questão inteira como imagem.
- **Sem formulário ou glossário** na prova. Constantes que o enunciado original traz ("Dado: g = 10 m/s²") ficam.
- Fundamental II e Médio: ao menos uma questão com `situacao_problema: true`.
- Soma dos valores = total de pontos do cabeçalho.
- Lista de exercícios: `tipo: LISTA`. Sem `total_pontos`, sai sem valores nas questões e sem exigir
  situação-problema; com `total_pontos`, vale a regra da soma.
- Gabarito e resoluções só no arquivo do professor, nunca no do aluno.
- Gate `BLOQUEADO` ou página não inspecionada = não entrega.

## Fluxo

### 1. Pedido
Precisa de: tipo (TESTE/PROVA/…), bimestre, série/ano, disciplina, total de pontos, conteúdo e
fonte das questões (livro + capítulo/páginas, caderno, banca). Padrões: professor `Jair Pimenta`,
data `___/___/<ano>`, `segmento: medio`. O modelo sugere 3,0 (teste) / 7,0 (prova), mas os
testes recentes do Jair valeram 1,5 — confirme o total se ele não disser. Pergunte tudo o que
faltar numa única mensagem. Com o MCP `jair_os` conectado, chame `jair_os_contexto` e use
`jair_os_buscar_conhecimento` / `jair_os_buscar_memoria` antes de perguntar.

### 2. Modelo oficial do Mater (só se o professor pedir)
Baixe com `mcp__Google_Drive__download_file_content` (`fileId: 1ZfmTSo7m8h9kpnhzaut7GaoN6jAor9sY`).
O arquivo tem ~3 MB, então o resultado é salvo num `.txt` em `tool-results/` — passe esse caminho:

```bash
python3 $MP modelo <caminho-do-tool-result.txt> --saida saidas/MODELO_AVALIACOES.modelo.docx
```

Se o ID falhar, procure por `title contains 'MODELO AVALIAÇÕES'`. `erros` no resultado = o colégio
mudou o modelo: pare e avise. `avisos` = confira `referencia/padrao-modelo-oficial.md`.

### 3. Questões
- Localize a fonte (PDF do livro no Drive, acervo do Jair OS, prova oficial) e transcreva fielmente.
- `rotulo` opcional impresso após "Questão N –": `(ENEM 2022)`, `(UERJ)`, `Questão do caderno.`.
- Figura: `pdftoppm -r 300 -f P -l P -png fonte.pdf pag`, recorte só a figura (PIL) e declare
  `origem` (ex.: `recorte do PDF da fonte, 300 dpi`).

### 3a. Livro digital da Poliedro → acervo do Jair OS
Credenciais numa variável de ambiente do ambiente cloud: `POLIEDRO_ACESSO` = `usuário:senha`
(ou `POLIEDRO_LOGIN` + `POLIEDRO_SENHA`). Use variável comum, não "segredo de rede": o robô digita a
senha no formulário. O professor cadastra no menu do ambiente; nunca peça a senha na conversa nem
imprima essas variáveis. O gancho de início de sessão informa se estão configuradas.
1. Achar e baixar (`$PL` = `.claude/skills/mater-provas/scripts/poliedro_livro.js`; 1 a 2 s, sem navegador):
   - `node $PL assunto "trigonometria"`: em quais livros e capítulos está o assunto, em todas as
     disciplinas da conta. Palavras extras filtram o livro (`assunto "função" livro 3`).
   - `node $PL estante [palavras]`: lista os livros da conta (disciplina, série, id).
   - `node $PL <livro> saidas/poliedro Magnetismo Gabarito`: baixa os capítulos. `<livro>` é o id (`b=`
     do link do visualizador) ou palavras do nome (`"lumen física livro 6"`). Sem filtro só lista em
     `livro.json`; `--tudo` baixa todos. PDF já baixado e sem mudança é reaproveitado.
   - Não achou? A busca olha só os títulos dos capítulos: tente um sinônimo. Na 3ª série os capítulos de
     todas as matérias estão nos livros "ENEM 6 – Livro N" (disciplina "Integrado"), então não filtre
     pela disciplina. `--atualizar` refaz a lista guardada (livros: 1 dia; capítulos: 7 dias).
   O material "Gabarito" traz as respostas do livro e o "Manual Prof" as resoluções. A sessão fica em
   `~/.cache/jair-poliedro`, fora do repositório. Saídas 2 (sem credenciais), 3 (login recusado),
   4 (código/captcha) e 5 (a Poliedro não entregou): relate ao professor e pare. Saída 6 (nada ou mais de
   um livro corresponde): a resposta traz as opções; refine a busca.
2. Localizar o capítulo: `python3 $MP livro <pdf> --buscar 'ímã|bússola|polo magnético'`, depois
   `--paginas A-B --saida saidas/poliedro/paginas` (texto + PNG 150 dpi por página).
3. Transcrever conferindo com o PNG (o texto extraído ajuda, mas erra símbolos e expoentes):
   enunciado e alternativas sem alterar, com `pagina`, `numero` e `banca` quando o livro citar.
   Formato: `referencia/exemplo-acervo-poliedro.yaml`.
4. Guardar no Jair OS: `python3 $MP acervo-sql acervo.yaml --saida acervo.sql` e rode o SQL com o
   `execute_sql` do MCP Supabase (projeto ativo com o schema `jair_os`), em lotes de até ~20
   questões. Grava em `jair_os.questions` ligado à fonte "Poliedro P+ Conteudos", sem duplicar
   (impressão digital) e com `audit_status: pending`. `disciplina` é obrigatória no acervo; a fonte é
   recriada se não existir.
5. Montar a prova com as questões do acervo e `fonte: "Poliedro, <livro>, p. N, exercício M"`.

### 3a-2. Banco de Questões da Poliedro (todas as matérias, 217 bancas)
`$PQ` = `.claude/skills/mater-provas/scripts/poliedro_questoes.js`, mesma credencial do livro digital.
1. Escolher: `node $PQ materias`, `node $PQ fontes uerj`, `node $PQ assuntos Física "Eletricidade"`.
2. Trazer: `node $PQ buscar saidas/banco/fisica --materia Física --assunto "Eletricidade" --fonte enem --limite 40`
   (`--vestibulares`, `--com-figura`, `--dificuldade`, `--tipo`, `--serie`). Vêm o enunciado literal (HTML e
   texto), alternativas, gabarito, resolução, banca/ano, as figuras originais e um cartão PNG por questão.
3. Ver os cartões com Read. `pendencias` marca o que exige conferência: figura indisponível, sem gabarito ou
   figuras das alternativas separadas pelo robô (defeito da origem). O gabarito é o da Poliedro: resolva antes de usar.
4. Montar: `node $PQ montar saidas/banco/fisica <id,id,...> --saida saidas/<avaliacao>/spec.json`, preencha o
   cabeçalho e, em prova, os valores; depois siga para a etapa 6. Questão com tabela: use o cartão como figura.
5. Guardar: `node $PQ gravar saidas/banco/fisica` envia ao acervo (`jair_os.questions`, `audit_status: pending`) e
   as figuras ao depósito privado. Precisa da chave secreta do Supabase como credencial de rede do ambiente
   (host do projeto, cabeçalho `apikey`); sem ela, sai com código 2.
Traga por assunto, conforme a necessidade das aulas (até 300 por execução); não copie o banco inteiro. O conteúdo
é da Poliedro e das bancas: não vai para o git, site público, curso à venda nem plataforma de assinatura.

### 3b. Ilustrações em alta definição (quando o professor pedir)
Desenhe a figura em SVG e renderize com `python3 $MP figura fig.svg --largura-cm 10` (PNG a 400 dpi,
16 tons de cinza; `--cores` mantém cor). Regras:
- tons chapados de cinza (traço `#111`, preenchimentos `#6b6b6b`/`#bdbdbd`/`#ececec`), sem degradê:
  imprime limpo em P&B e o arquivo fica leve (~15–30 KB);
- traço ≥ 2 px e legendas com ~9 pt impressos — o comando informa o `fonte_minima_px_para_9pt`;
- a figura ilustra, não muda dados do enunciado e não entrega a resposta;
- declare na especificação `origem: ilustração original vetorial (SVG)` e a mesma `largura_cm`;
- abra o PNG com Read e corrija sobreposições de legenda antes de gerar a prova.

### 4. Auditoria científica (antes de montar)
Resolva cada questão do zero: cálculo completo, unidades, ordem de grandeza, coerência dos dados.
Confirme que exatamente uma alternativa está correta e que o gabarito confere com o da fonte.
Registre a resolução em `resolucao`. Se o gabarito oficial parecer errado, avise o professor —
não corrija em silêncio.

### 5. Especificação
Copie `referencia/exemplo-avaliacao.yaml` para `saidas/<avaliacao>/spec.yaml` e preencha.
Valores com vírgula, entre aspas (`"0,25"`). Marcação nos textos:

| Escreva | Sai |
|---|---|
| `10^{-34}`, `v_{0}` | sobrescrito, subscrito |
| `**negrito**`, `*itálico*` | negrito, itálico |
| `\(\frac{a}{b}\)` | equação nativa do Word (LaTeX via pandoc; requer `libreoffice-math` para o PDF) |
| `\*`, `\^`, `\_` | caractere literal |
| linha em branco no texto | novo parágrafo |

Por questão: `tipo` (objetiva/discursiva), `fonte`, `valor`, `enunciado`, `alternativas` +
`gabarito` (letra) ou `itens` (texto/valor/espaco_linhas) + `resposta_esperada`, `imagem`
(`arquivo`, `largura_cm`, `origem`, `apos_paragrafo` para pôr a figura no meio do enunciado), `espaco_linhas` (padrão 3 objetiva / 7 discursiva),
`situacao_problema`, `rotulo`, `resolucao`.

### 6. Gerar
```bash
python3 $MP gerar saidas/<avaliacao>/spec.yaml --saida saidas/<avaliacao>   # --so-validar para conferir só a especificação
```
Saída: `<Série> – Avaliação – <Disciplina>.docx/.pdf`, `… – GABARITO PROFESSOR.docx/.pdf`,
`… – manifesto.json` e `previa/pagina-N.png`. Leva 1 a 3 s. `gate: BLOQUEADO` lista os erros:
corrija a especificação e rode de novo. Opções: `--cabecalho-preto`, `--docx-com-fontes`
(o DOCX padrão sai sem as fontes embutidas do modelo: ~35 KB em vez de ~3 MB; Tahoma e Arial
existem no Windows, macOS e Google Docs).

Dependências: `python-docx`, `PyYAML`, `lxml`, LibreOffice (`soffice`), `poppler-utils`; para
`\( \)` também `pandoc` e `libreoffice-math` (`sudo apt-get install -y libreoffice-math`); para
`figura`, Node com `playwright` e Pillow; para o robô da Poliedro, só Node 20 ou mais novo.

### 7. Inspeção visual (obrigatória)
Abra **todas** as `previa/pagina-N.png` com Read e confira: cabeçalho preenchido e só na
página 1; nenhuma questão cortada, sobreposta ou fora de ordem; alternativas recomeçando em
a); figuras nítidas; espaço de resposta suficiente; nenhum resto do texto de exemplo do modelo.
Corrija e gere de novo até passar.

### 8. Entrega
- Envie com `SendUserFile` o PDF e o DOCX do aluno e, em mensagem separada, o gabarito.
- Drive: `create_file` aceita o arquivo por referência, sem digitar base64:
  `base64Content: sha256:<hash>:<caminho absoluto>`, com `contentMimeType`, `parentId` e
  `disableConversionToGoogleType: true`. Gabaritos em pasta separada; confira a listagem no fim.
- Resuma: nº de questões, soma, páginas, distribuição do gabarito, fontes usadas e avisos do gate.
- Registrar no Jair OS (`jair_os_salvar_memoria`) só quando o Jair pedir.
