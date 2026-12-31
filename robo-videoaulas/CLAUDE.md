# Como o Claude opera o Robô de Videoaulas

O robô é o **motor de produção** (determinístico, reprodutível). O Claude é o **diretor**: escreve
e revisa roteiros, dispara a produção no Mac do Jair pelo **Desktop Commander**, confere o resultado
visualmente e corrige até passar no QA. Navegador (Claude in Chrome / Opera) entra quando uma IA ou
plataforma só existe na web.

## Padrão aprovado (obrigatório)

Toda aula segue **`docs/PADRAO-APROVADO.md`** — aprovado pelo Jair em 06/12/2026 (fala calma com pausas,
`[[pensar:5]]` no quiz e nos exercícios, 3 exercícios de aplicação com enunciado + resolução em 4 passos,
muita animação com personagens). Use `exemplos/segunda-lei-newton.yaml` como molde.

## Fluxo padrão de uma aula

1. **Contexto** — `jair_os_contexto` e `jair_os_resolver_modo` (padrão editorial do Jair). Buscar
   material da aula no Jair OS / Drive se o Jair indicar.
2. **Roteiro** — escrever o YAML direto (você mesmo, seguindo `docs/ROTEIRO.md` e o exemplo em
   `exemplos/`) ou rodar `python -m robo novo "<tema>" --publico ... --minutos ...` (roteirista +
   revisor científico via API). Regras inegociáveis:
   - toda conta em `variaveis`; nada de número digitado na narração;
   - marcas `[[...]]` sincronizando cada animação com a fala;
   - imagem de IA só decorativa — física quantitativa vai em `diagrama`, `grafico` ou `experimento`;
   - nunca usar nome, rosto ou voz de aluno real.
3. **Validar** — `python -m robo validar roteiro.yaml --fala` (lê o texto como será falado).
4. **Conferir quadros** — `python -m robo previa roteiro.yaml --cena <id>` gera PNGs; abra com
   `read_file` do Desktop Commander e olhe: texto cortado, sobreposição, elemento fora da tela.
5. **Rascunho** — `python -m robo produzir roteiro.yaml --rascunho` (meia resolução, rápido).
6. **Final** — `python -m robo produzir roteiro.yaml` → `saida/<slug>/<slug>.mp4`, `.srt`,
   `capitulos.txt`, `miniatura.jpg`, `qa.md`, `folha_de_contato.jpg`.
7. **QA** — ler `qa.md` e olhar a `folha_de_contato.jpg`. Se `❌ BLOQUEADO`, corrigir e reproduzir
   (o cache só refaz cenas/vozes que mudaram). Mostrar ao Jair antes de publicar.
8. **Registro** — com o OK do Jair, `jair_os_registrar_aula` / `jair_os_salvar_memoria`.
   Publicação (YouTube, Classroom, Drive) é ação externa: sempre com confirmação do Jair.

## Operando no Mac pelo Desktop Commander

- Pasta do robô no Mac: `~/JairOS/robo-videoaulas` (clone deste repositório).
- Rode comandos longos com `start_process` e acompanhe com `read_process_output`
  (a produção imprime o progresso por cena). Ex.:
  `cd ~/JairOS/robo-videoaulas && source .venv/bin/activate && python -m robo produzir roteiros/aula.yaml`
- Chaves: o Jair guarda com `./robo.sh chaves` (ou o atalho na Mesa), em `~/.config/robo-videoaulas/chaves.env`.
  Para saber o que está preenchido, olhe só os nomes (`cut -d= -f1`); nunca abra os valores nem os copie para o chat.

## Vozes

| uso | provedor | observação |
|---|---|---|
| rascunho, testes | `kokoro` (pm_alex) | local, grátis, offline |
| aula final "impecável" | `elevenlabs` com a voz clonada do Jair | tempos por caractere → sincronia exata; rotular como narração por IA |
| alternativa expressiva | `openai` (gpt-4o-mini-tts, `estilo`) | tempos estimados; use `--refinar` |
| volume barato | `gemini` | preço dobra em 01/01/2027 |

## Quando mexer no código

- Novo tipo de animação → fábrica em `robo/visual/*.js` (`ROBO_FABRICAS.<tipo>`), registrar o tipo em
  `robo/roteiro.py` (`TIPOS_ELEMENTO`) e documentar em `docs/ROTEIRO.md`.
- Tudo no motor visual deve ser **função pura do tempo** `t` (sem `requestAnimationFrame`, sem
  `Math.random` sem semente) — é isso que garante quadros idênticos e renderização paralela.
- Testes: `python -m pytest tests -q`.
