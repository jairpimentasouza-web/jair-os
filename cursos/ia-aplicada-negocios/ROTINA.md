# Rotina automática — Formação em IA Aplicada a Negócios (Prof. Jair Pimenta)

Disparada pela tarefa agendada (de hora em hora, das 5h56 às 22h56, horário de Brasília) e **encadeada**: ao concluir um item com sucesso, chamar `fire_trigger` (trig_01GSPkCfVUhnsF3rWu7w9rBa) para produzir o próximo em seguida, até o limite de uso esgotar. **Um item por disparo.** Econômico em tokens, sem explicações longas.
Autoria de tudo: Jair Gabriel Pimenta de Souza. Nunca citar o CEJA nos materiais do curso.

## 0. Início de todo disparo
1. Trava: se `pgrep -f build.py` achar processo → responder "produção em andamento" e parar.
2. `bash cursos/ia-aplicada-negocios/setup.sh`.
3. Se `estado.json → drive_pendente` tiver itens e o Asus estiver online → enviá-los ao Drive (passo D) antes do item novo.
4. Ler o primeiro item de `estado.json → fila`. Fila vazia → avisar "curso concluído" e desativar a tarefa agendada (update_trigger enabled=false).

## 1. Itens de vídeo (A01–A200, B, C, G, M, P, X, I, V, S)
Fonte: A = capítulo da apostila do módulo em `apostila/` (Módulo 1: `apostila/conteudo/`; Módulos 2–4: `apostila/moduloN/conteudo/`) e título em `mapa_videoaulas.csv`; B = `trilha_bonus_claude.md`; C, G, M, P, X, I, V, S = `trilhas_ferramentas.md` (pesquisar planos, preços e recursos nos sites oficiais na hora; o que não for confirmado não entra).
1. Escrever `cenas/<id>_cenas.py` (AULA = "Aula 07" ou "Bônus C1" etc.): 7 a 10 cenas, 3 a 5 min — capa → conteúdo → prática/desafio → capa "Próxima aula" com o título do próximo item da fila. Tipos: capa, lista, regra, numeros, barras, definicao, cards3 (rotulos), modulos, ciclo, grande, chat, bairro, barras2 (titulos). Fatos só da fonte; respostas de IA em slides de chat são exemplos rotulados; telas de ferramentas = "simulação ilustrativa".
2. Prévia: `cd pipeline && PYTHONPATH=../cenas PREVIEW=1 /tmp/claude-0/ttsenv/bin/python build.py <id>_cenas /tmp/claude-0/out/<id>`; olhar uma folha de miniaturas; corrigir sobreposição, rótulo errado ou texto cortado.
3. Produção: mesmo comando sem PREVIEW, em segundo plano.
4. Auditoria: `qa.py` (mesmo PYTHONPATH) na `narracao.wav` → exigir ≥ 93%; `ffprobe` 1920×1080 com áudio. Falhou → corrigir e refazer.
5. Entrega no app: SendUserFile do `final_legendado.mp4` com legenda "<id> — título · duração · 1080p, narração e legendas".
6. Passo D (Drive via Asus).
7. Registro: mover o item para `concluidas`, `ultima_entrega`, commit de cenas + estado e push no branch de trabalho.

## D. Envio ao Drive via Asus
- Dividir: `split -b 2900000 -d -a 2 final_legendado.mp4 <scratchpad>/transf/<id>.part` (as partes precisam estar no scratchpad).
- Enviar cada parte: Google Drive create_file, `disableConversionToGoogleType: true`, pasta `_transferencia` (id 1Mu2kTBunSOnsC0yh7YTZEQa97lscCab5).
- Juntar no Asus (Desktop Commander, device 8fc48900-4e2f-4748-bf7d-74124ee30c31, PowerShell):
  `powershell -ExecutionPolicy Bypass -File C:\Users\HOME1\JairOS\juntar_videos.ps1 <id> <partes> <bytes> "<padrão da pasta>" "<id> - <título sem acento>"`
  Padrões em `estado.json → drive_pastas`. Esperar "OK". Asus offline ou erro → pôr o id em `drive_pendente`.

## 2. Apostilas dos Módulos 2–4 (AP2-1…AP4-PDF)
- `APn-k`: escrever o capítulo k do Módulo n em `apostila/moduloN/conteudo/0k_capk.md`, no mesmo padrão do Módulo 1 (abertura `@k | título | subtítulo | Componente n.k · horas · Aulas x a y`; uma `## Aula NN · título` por videoaula do `mapa_videoaulas.csv`; boxes objetivos, conceito, pratica, prompt, exemplo, atencao, dica, pratique, desafio, entrega; quiz de 5 com gabarito comentado). Ementa: `Plano do Curso` (seção 8). Contas conferidas em Python.
- `APn-PDF`: copiar `apostila/` (capa, estilo, build, render) para o módulo, ajustar textos de capa/cabeçalho (módulo, certificação, horas), apresentação curta + capítulos + anexo de prompts do módulo; gerar PDF (Paged.js), conferir miniaturas e enviar ao Drive na pasta "01 — Apostila" (id 1urSZ-3SmjzG2v7RZBay6Pp-skY0Bwkl2).

## 3. Kits de vendas (KIT1, KIT2) → pasta "05 — Vendas" (id 13viXCt2XjgfQLH_SH8__X0sJ0HNKQmFC)
- KIT1 (lançamento do Módulo 1 + bônus de assistentes): documento com nome do produto, promessa, para quem é, o que vai aprender, conteúdo (módulos, aulas, bônus, apostila), certificado, garantia de 7 dias, FAQ, textos curtos para Hotmart e Kiwify (título até 60 caracteres, descrição curta e longa), 5 posts de divulgação e e-mail de boas-vindas; capa do produto 1280×720 e imagem quadrada 1080×1080 (HTML → PNG); modelo de certificado (PDF A4 paisagem com campos). Preço: deixar 3 sugestões de faixa marcadas como "decisão do Jair".
- KIT2 (curso completo): atualizar o kit com os 4 módulos, 200 aulas e todas as trilhas bônus; versão para o CEJA (proposta de oferta como curso livre/FIC ou módulos de um técnico, com a observação de que diploma técnico depende da autorização institucional).

## 4. Limites
Se o limite de uso esgotar no meio, nada se perde: o item continua no topo da fila e o próximo disparo retoma.

## 5. Narração
- Narração: evite "I.A." nos steps (o TTS emenda em "ida"); escreva "inteligência artificial" ou "a ferramenta". Nos slides, "IA" pode ficar.
- Perguntas muito curtas isoladas num step ("Quanto custa?") saem apressadas: complete a frase.
