# 🤖 Robô de Videoaulas — Jair OS

Produz videoaulas animadas com **voz neural**, **personagens que falam**, **experimentos simulados com
física exata**, **gráficos que se desenham** e **legenda palavra a palavra**, a partir de um roteiro YAML.
O Claude escreve e revisa o roteiro, dispara o robô no Mac pelo Desktop Commander e confere o resultado.

```
tema ──► ROTEIRISTA (Claude) ──► REVISOR CIENTÍFICO (Claude) ──► roteiro.yaml
                                                                    │
           ┌────────────────────────────────────────────────────────┘
           ▼
   variáveis → cálculo determinístico ({{a}} = F/m)
   narração  → texto falável pt-BR → VOZ NEURAL (ElevenLabs · Kokoro · OpenAI · Gemini)
                                        └─► tempo de cada palavra
   elementos → marcas [[...]] viram segundos → MOTOR VISUAL (HTML/SVG, função pura do tempo)
                                        └─► Chromium quadro a quadro → MP4 por cena (cache)
   montagem  → trilha de voz + música com ducking → loudness −14 LUFS → MP4 + SRT + capítulos
   QA        → duração, sincronia, loudness, ritmo de fala, folha de contato ──► aprovado/bloqueado
```

## O que ele já faz

- **Voz neural** com 4 provedores e cache por cena; normalizador pt-BR (números, unidades, ordinais,
  gênero: "2 h" → "duas horas") e dicionário de pronúncia — a legenda continua mostrando o texto escrito.
- **Sincronia exata**: cada animação entra na palavra marcada com `[[marca]]`. Com ElevenLabs os tempos
  vêm do próprio motor de voz; nos demais, estimativa por frase ou `--refinar` com faster-whisper.
- **Fala calma e natural**: respiros entre frases (maiores depois de pergunta), `[[pausa]]` nos momentos-chave e
  `[[pensar:5]]` — silêncio com contagem regressiva na tela para o aluno tentar resolver ou pausar o vídeo.
- **Exercícios de aplicação**: cartão de `enunciado` + resolução em 4 passos (dados → equação → substituir → resposta).
- **Personagens** (professor, professora, aluna, aluno, cientista ou personalizado) com boca sincronizada
  à narração, piscadas, respiração, 9 poses, expressões e balões de fala.
- **Experimentos**: carrinho (MRU/MUV com força), queda livre, lançamento oblíquo, pêndulo (RK4), massa-mola,
  plano inclinado — com régua, marcas estroboscópicas, vetores e painel de medidas ao vivo.
- **Diagramas** com 35 ilustrações prontas (carrinho, polia, ímã, pilha, Terra…) que se movem e setas que se desenham.
- **Gráficos** calculados pelo robô, desenhados ao vivo, com ponto que percorre a curva.
- **Fórmulas** KaTeX com termos que acendem na hora em que são falados; **exemplo resolvido** linha a linha.
- **Quiz** com cronômetro e revelação, **tópicos**, **números com contagem**, **código digitado**,
  **telas em moldura de celular/notebook** (padrão do vídeo do CEJA OS), **imagens geradas por IA** (decorativas).
- Temas `escuro`, `claro`, `quadro` e `ceja` (verde institucional), capa, cartões de seção, marca/logo, barra de progresso.
- Saída: `aula.mp4` (1080p, H.264, AAC), `aula.srt`, `capitulos.txt` (YouTube), `miniatura.jpg`, `qa.md`, `folha_de_contato.jpg`.

## Instalação no Mac (uma vez)

```bash
cd ~/JairOS && git clone <este repositório> && cd jair-os/robo-videoaulas
# precisa só do Node 20+ e do Python 3; o ffmpeg é baixado em bin/ se o Mac não tiver
./robo.sh instalar
```

Chaves (opcionais, conforme o provedor): rode `./robo.sh chaves` num Terminal. Elas ficam em
`~/.config/robo-videoaulas/chaves.env`, fora do repositório, e não aparecem na tela. Também vale
`robo-videoaulas/.env`, que tem prioridade:

```bash
ELEVENLABS_API_KEY=...
ROBO_ELEVENLABS_VOZ=<voice_id da voz clonada do Jair>
OPENAI_API_KEY=...
GEMINI_API_KEY=...
HEYGEN_API_KEY=...                 # só para cenas com avatar: true
ROBO_HEYGEN_AVATAR=<id do look do digital twin do Jair>
# ROBO_HEYGEN_MOTOR=avatar_iii      # motor do avatar (muda o preço)
```

O roteirista usa a API do Claude: `ant auth login` (ou `ANTHROPIC_API_KEY`).

## Uso

```bash
./robo.sh novo "Segunda lei de Newton" --publico "1ª série EM" --minutos 5   # roteiro com Claude + revisão científica
./robo.sh validar roteiros/segunda-lei-de-newton.yaml --fala                    # confere o texto falado
./robo.sh voz --provedor elevenlabs                                             # amostra de voz
./robo.sh previa roteiros/segunda-lei-de-newton.yaml --cena experimento         # PNGs de quadros
./robo.sh produzir roteiros/segunda-lei-de-newton.yaml --rascunho               # prévia rápida (540p/15fps)
./robo.sh produzir roteiros/segunda-lei-de-newton.yaml                          # final 1080p
```

Só uma cena mudou? Rode de novo: voz e cenas ficam em cache e só o que mudou é refeito.

Formato completo do roteiro: [`docs/ROTEIRO.md`](docs/ROTEIRO.md). Exemplo com todos os recursos:
[`exemplos/segunda-lei-newton.yaml`](exemplos/segunda-lei-newton.yaml). Como o Claude opera o robô: [`CLAUDE.md`](CLAUDE.md).

## Princípios

1. **Física determinística** — números saem de `variaveis` e de fórmulas, nunca de um modelo generativo.
   Imagem/vídeo de IA só para ambientação.
2. **Ética de voz** — clonar apenas a voz do próprio Jair, com consentimento registrado; rotular narração
   por IA; nunca sintetizar voz ou rosto de aluno.
3. **Gate de qualidade** — QA reprovado bloqueia a entrega; publicação externa só com o OK do Jair.
4. **Reprodutível** — o mesmo roteiro gera o mesmo vídeo; cada quadro é função pura do tempo.
