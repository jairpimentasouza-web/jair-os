# Rotina automática de produção de videoaulas

Disparada pela tarefa agendada (a cada hora). Uma aula por disparo. Ser econômico em tokens: sem explicações longas.

1. **Trava:** se `pgrep -f "build.py"` encontrar processo, encerre o disparo com uma linha "produção em andamento".
2. **Ambiente:** `bash cursos/ia-aplicada-negocios/setup.sh` (rápido se já estiver pronto).
3. **Próxima aula:** ler `estado.json` → primeiro item de `fila` (A06, B1…B6, A07…A50). Fila vazia → avisar "Módulo 1 concluído" e parar a tarefa agendada.
4. **Cenas:** escrever `cenas/aulaXX_cenas.py` (A = aula da apostila em `apostila/conteudo/`; B = `trilha_bonus_claude.md`). 7 a 10 cenas, 3 a 5 min, mesmo padrão das aulas 01–05: capa → conteúdo → prática/desafio → capa "Próxima aula". Tipos: capa, lista, regra, numeros, barras, definicao, cards3 (rotulos), modulos, ciclo, grande, chat, bairro, barras2 (titulos). Fatos e números só da fonte. Respostas de IA nos slides de chat são exemplos rotulados.
5. **Prévia:** `cd pipeline && PYTHONPATH=../cenas PREVIEW=1 /tmp/claude-0/ttsenv/bin/python build.py aulaXX_cenas /tmp/claude-0/out/XX` e conferir uma folha de miniaturas (sobreposição, rótulos errados, texto cortado). Corrigir antes de seguir.
6. **Produção:** mesmo comando sem PREVIEW (em segundo plano).
7. **Auditoria:** `PYTHONPATH=../cenas /tmp/claude-0/ttsenv/bin/python qa.py aulaXX_cenas /tmp/claude-0/out/XX/narracao.wav` → exigir acerto ≥ 93%; `ffprobe` 1920×1080 com áudio; 2 quadros conferidos. Falhou → corrigir e refazer.
8. **Entrega:** SendUserFile do `final_legendado.mp4` (legenda: "Aula XX — título · duração · 1080p, narração e legendas").
9. **Registro:** mover o item para `concluidas`, atualizar `ultima_entrega`, `git add` cenas + estado, commit e push no branch de trabalho.
10. **Limite de uso esgotado:** não fazer nada especial — o próximo disparo horário retoma do item pendente.
