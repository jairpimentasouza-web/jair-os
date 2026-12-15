# Banco de questões universal

Questões **reais**, tiradas das provas oficiais (vestibulares, escolas militares e concursos), recortadas
direto do PDF original. Enunciados, figuras, gráficos e fórmulas seguem em vetor, com a mesma qualidade
da prova. Cada questão guarda a origem: URL oficial da prova e do gabarito e SHA-256 do arquivo baixado.
Nenhuma questão é digitada ou inventada.

## Como funciona

1. **Catálogo** (`catalogo/*.yaml`): uma entrada por prova, com a URL oficial da prova e do gabarito e
   o perfil de layout da banca (marcador de questão, colunas, alternativas).
2. **Ingestão** (`bq.py ingerir`): baixa o PDF para `.cache/`, lê o texto pela camada de texto ou por OCR
   (Tesseract, para provas escaneadas) e acha "Questão N", os cabeçalhos de disciplina e os textos de apoio
   ("Leia o texto para as questões X a Y"). Recorta cada questão (pode atravessar páginas), lê o gabarito
   oficial (as anuladas ficam marcadas) e classifica o assunto. O resultado é gravado em
   `dados/provas/<id>.json` (o manifesto).
3. **Caderno** (`bq.py caderno`): filtra as questões por disciplina, banca, assunto, segmento e ano, e
   monta um PDF vetorial A4. Renumera as questões, troca o rótulo original por "(ITA 2026)", junta os
   textos de apoio e as constantes da prova, e põe o gabarito e as fontes no fim. Com `--docx` também
   gera um Word.
4. **Supabase** (schema `banco`): tabelas `provas`, `estimulos`, `questoes` e `cadernos`. O campo
   `revisao` da questão vale automática, revisada ou com_problema. Há busca textual, e o RLS deixa o
   acesso só para o service role.

## Caderno comentado (resolução passo a passo)

As resoluções ficam em `resolucoes/<prova>/<qNNN>.md`: um cabeçalho YAML (`resposta`, `assunto`, `nivel`
de 1 a 5, `conceitos`, `revisao`) e o texto em Markdown, com fórmulas em `$...$` e `$$...$$` (KaTeX).
Para escrever um cifrão, use `\$`. As caixas de destaque usam `:::ideia`, `:::atencao`, `:::dica` e
`:::resumo`, fechadas com `:::`.

Todas as resoluções seguem o mesmo roteiro, escrito para quem nunca estudou o assunto:

1. O que a questão pede
2. O que você precisa saber
3. A estratégia
4. Passo a passo
5. Conferindo
6. Por que as outras alternativas estão erradas
7. Para levar para a prova

O caderno **só é gerado se a resposta de cada resolução bater com o gabarito oficial**. A view
`banco.resolucoes_divergentes` faz a mesma checagem no Supabase. No PDF, cada questão aparece em vetor,
seguida da resolução.

```bash
cd render && npm install && cd ..      # KaTeX + markdown-it (o Chromium vem do Playwright)
python3 bq.py comentado --disciplina Física --banca ITA --anos 2026 --ordem-prova \
    --titulo "Física — ITA 2026 comentada" --docx --saida saida/fisica-ita-2026-comentada
```

## Uso

```bash
pip install pymupdf python-docx pyyaml      # e: apt-get install tesseract-ocr tesseract-ocr-por
python3 bq.py provas
python3 bq.py ingerir --todas
python3 bq.py caderno --disciplina Física --banca ITA --titulo "Física — ITA" --docx --saida saida/fisica-ita
python3 bq.py resumo
python3 bq.py sql ita-2026-f1 --limite-texto 0 --saida saida/carga.sql   # SQL de carga
python3 bq.py sincronizar                                                 # envia ao Supabase (ver abaixo)
```

`sincronizar` usa a função `supabase/functions/banco-questoes-carga`. Ela autentica pelo cabeçalho
`x-banco-token`, cujo SHA-256 fica em `banco.config`. O token fica em `~/.config/banco-questoes/token`
e nunca entra no repositório. A função ainda **não está publicada**, porque o projeto chegou ao limite
de funções do plano. Por enquanto a carga é feita com `bq.py sql`.

## Para adicionar uma banca

Crie `catalogo/<banca>.yaml` com as provas (URLs oficiais) e o `perfil_layout`. Rode `ingerir` e confira
os avisos (números faltando, recortes muito altos). Depois gere um caderno e olhe as páginas antes de
usar o material.

## Uso comercial

As provas são de autoria das bancas. Em material vendido, mantenha a identificação da fonte (o caderno
já imprime "(ITA 2026)" e a lista de fontes) e confira o edital ou os termos de cada banca. A Cebraspe
e a FGV, por exemplo, têm regras próprias sobre a reprodução das provas.
