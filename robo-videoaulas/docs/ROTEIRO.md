# Formato do roteiro (YAML)

Um roteiro descreve **o que é falado**, **o que aparece** e **quando**. O robô cuida do resto:
voz neural, sincronia palavra a palavra, animação, legendas, mixagem e QA.

## Estrutura geral

```yaml
titulo: Segunda Lei de Newton
subtitulo: Força, massa e aceleração
autor: Prof. Jair Pimenta
disciplina: Física
publico: 1ª série do Ensino Médio

voz:
  provedor: kokoro | elevenlabs | openai | gemini
  voz: pm_alex            # kokoro: pm_alex, pm_santa, pf_dora · elevenlabs: voice_id · openai: onyx, ash… · gemini: Charon…
  velocidade: 0.9            # 0.85–0.95 = aula calma; 1.0 = ritmo normal
  pausa_entre_frases: 0.7    # respiro natural entre frases (s)
  pausa_pergunta: 1.2        # respiro depois de pergunta (s)
  pausa_dois_pontos: 0.6     # respiro depois de ":" (s)
  estilo: "professor animado"   # direção de interpretação (openai/gemini; tag de áudio no ElevenLabs v3+)
  modelo: null            # opcional (ex.: eleven_multilingual_v2, eleven_v3, gpt-4o-mini-tts)

visual:
  tema: escuro | claro | quadro | ceja
  cor_destaque: "#FFB020"
  cor_secundaria: "#4FD1C5"
  largura: 1920
  altura: 1080
  fps: 30
  legendas: true          # legenda queimada, palavra a palavra (o .srt sai sempre)
  marca: Prof. Jair Pimenta
  logo: marca/logo.png    # opcional

audio:
  musica: trilhas/leve.mp3   # opcional; abaixa sozinha quando há fala (ducking)
  volume_musica: 0.10
  alvo_lufs: -14             # padrão YouTube

pronuncia:                   # como a voz deve ler certas palavras
  Newton: Níuton
  CEJA: Céja

variaveis:                   # TODA conta da aula sai daqui (determinístico)
  m: 2
  F: 6
  a: F / m

cenas: [...]
```

## Regras da narração

- Escreva **como se fala**. O robô ainda converte números, unidades e símbolos ("9,8 m/s²" → "nove vírgula oito metros por segundo ao quadrado"), mas a legenda mostra o texto original.
- **Marcas de sincronia** `[[nome]]` antes da palavra em que algo deve acontecer na tela: `A força [[f]]F é igual…`. Cada marca é única dentro da cena.
- **Números** vêm de `variaveis`: `{{a}}`, `{{F/m}}`, `{{v:.1f}}`. Formato brasileiro automático (vírgula decimal).
- **Pausas** nos momentos-chave: `[[pausa]]` (1 s) ou `[[pausa:0.5]]`, `[[pausa:2]]`. Use depois de perguntas, antes de um resultado,
  entre os passos de uma resolução. O motor de voz fecha a frase ali e insere silêncio de verdade (a legenda e a boca do personagem param).
- **Tempo para pensar**: `[[pensar:5]]` = 5 s de silêncio com contagem regressiva na tela ("Sua vez! Pause o vídeo e tente resolver").
  Use em todo quiz (entre a pergunta e a revelação) e no fim de todo enunciado de exercício. O QA avisa se um quiz não tiver.
- Fala calma e natural: frases curtas, tom de conversa, sem exclamação a cada frase.
- Cenas curtas: 10–40 s de fala. Ritmo de aula calma: 115–160 palavras/min (as pausas não contam).

### Exercícios de aplicação (padrão)

Para cada exercício, duas cenas:

1. **Enunciado** — elemento `enunciado` e narração que termina em `[[pensar:5]]`.
2. **Resolução** — `passos` com notas `"1 · dados"`, `"2 · equação"`, `"3 · substituir"`, `"4 · resposta"`, uma `[[pausa]]` entre
   os passos, e a narração explicando *por que* cada passo (qual grandeza procuramos, qual equação serve).

Faça pelo menos 3, em dificuldade crescente (ex.: achar `a`; achar `F`; resultante com atrito). Veja `exemplos/segunda-lei-newton.yaml`.

## Cena

```yaml
- id: experimento            # minúsculas, números, - e _
  layout: padrao | titulo | secao | dividido | cheio | manim
  selo: Experimento          # etiqueta acima do título
  titulo: Carrinho com força constante
  subtitulo: opcional
  narracao: >
    Texto falado com [[marcas]] e {{variaveis}}.
  elementos: [...]
  duracao_minima: 8          # opcional (s)
  avatar: true               # opcional: rosto do professor (HeyGen) no canto; pago, só na versão final
  fundo: imagens/lab.jpg     # opcional, imagem de fundo esmaecida
```

Layouts:
- `titulo`: capa centralizada (logo, título grande, subtítulo).
- `secao`: cartão de capítulo, entra saindo do escuro.
- `padrao`: cabeçalho no alto e conteúdo abaixo (elementos com `area: esquerda/direita` dividem em duas colunas).
- `dividido`: visual à esquerda, título + texto à direita (padrão "app/celular").
- `cheio`: conteúdo ocupa a tela (experimentos, gráficos grandes).
- `manim`: cena renderizada pelo Manim (veja `robo/manim_render.py`).

Com `avatar: true`, o canto inferior direito da cena fica ocupado pelo rosto: não ponha nada importante ali.
Veja `robo/avatar.py` para a configuração.

## Elementos

Campos comuns a todos:
`em` (marca ou segundos — quando entra), `ate` (quando sai), `area` (`centro`, `esquerda`, `direita`, `cheio`, `topo`, `baixo`),
`anim` (`subir`, `fade`, `zoom`, `pop`, `esquerda`, `direita`, `descer`, `escrever`, `nenhuma`), `largura`, `altura`.

Texto aceita `**negrito**` (cor de destaque), `==marca-texto==` e `$latex$`.

| tipo | campos | uso |
|---|---|---|
| `titulo` | `texto`, `kicker`, `sub` | título grande no meio da cena |
| `texto` | `texto`, `estilo` (`h1`, `h2`, `corpo`, `citacao`) | frase de impacto |
| `topicos` | `itens: [{texto, em}]`, `marcador` (`numero`, `check`, `ponto`), `focar` | lista que entra item a item |
| `formula` | `latex`, `rotulo`, `destacar: [{nome, em, ate, cor}]`, `tamanho` | equação; marque termos com `\destaque{nome}{...}` e acenda cada um na hora da fala |
| `passos` | `linhas: [{latex ou texto, em, nota, final}]` | exemplo resolvido linha a linha |
| `grafico` | `x: [min,max]`, `y: [min,max]`, `eixo_x`, `eixo_y`, `funcoes: [{expr, var, rotulo, em, dur, cor}]`, `pontos: [{x,y,rotulo,em}]`, `ponto_movel: {em, de, ate, dur, formato, casas}` | curvas calculadas pelo robô e desenhadas ao vivo; `expr` usa as variáveis do roteiro e `x` (ou `var`) |
| `diagrama` | `vista: [160, 90]`, `formas: [...]` | desenho esquemático animado (veja abaixo) |
| `experimento` | `modelo`, `parametros`, `iniciar_em`, `camera_lenta`, `repetir`, `painel` | simulação física exata (veja abaixo) |
| `personagem` | `personagem`, `pose`, `expressao`, `poses: [{em, pose, expressao}]`, `baloes: [{em, texto, dur}]`, `espelhar`, `fala` | bonequinho que fala (boca sincronizada com a voz) e gesticula |
| `destaque` | `valor`, `rotulo`, `contar` | número grande com contagem animada |
| `quiz` | `pergunta`, `alternativas`, `correta` (`A`…), `revelar_em` | pergunta com cronômetro e revelação (ponha `[[pensar:5]]` antes da marca de revelação) |
| `enunciado` | `texto`, `dados: [texto ou {texto, em}]`, `pergunta`, `pergunta_em`, `rotulo` | cartão de exercício: dados em chips que entram um a um e a pergunta em destaque |
| `imagem` | `arquivo` ou `gerar: {prompt, provedor}`, `moldura` (`celular`, `notebook`), `legenda`, `rolar: {de, ate, em, dur}` | foto/print/ilustração; IA só para imagens decorativas |
| `video` | `arquivo`, `moldura`, `inicio` | trecho de vídeo (b-roll de outra IA, gravação de tela) |
| `codigo` | `codigo`, `velocidade` | código digitado ao vivo |

### Personagens

Elenco: `professor`, `professora`, `aluna`, `aluno`, `cientista` (ou `visual: {pele, cabelo, estilo, camisa, calca, oculos, barba}` para criar outro).
Poses: `neutro`, `explicando`, `apontando`, `apontando_cima`, `pensando`, `comemorando`, `acenando`, `cintura`, `segurando`.
Expressões: `feliz`, `surpreso`, `pensativo`, `triste`.
Por padrão a boca do personagem acompanha a narração; use `fala: false` para um personagem que só reage.

### Diagrama — formas (unidades da `vista`, origem no canto superior esquerdo)

`caixa {x,y,l,a,rotulo,cor}`, `circulo {x,y,r,rotulo,cor}`, `linha {x1,y1,x2,y2,tracejada}`, `seta {x1,y1,x2,y2,rotulo,cor}` (desenha-se),
`texto {x,y,texto,tamanho,cor}`, `objeto {nome,x,y,escala,rot,cor}`, `chao {y,x1,x2}`, `cota {x1,y1,x2,y2,texto}`, `arco {x,y,r,de,ate,texto}`,
`poligono {pontos:[[x,y],...]}`, `personagem_mini {personagem,x,y,escala}`.
Toda forma aceita `em`, `ate`, `anim` e `movimento: {para: [x,y], em, dur, suave}`.

Objetos prontos: bloco, caixa, carrinho, carro, bola, bola_tenis, esfera, pena, maca, polia, terra, lua, sol, lampada, pilha, ima,
termometro, balanca, foguete, predio, arvore, nuvem, raio, chama, gota, atomo, relogio, livro, lupa, mola, dinamometro, copo, tomada, celular, estrela.

### Experimentos (física exata, por fórmula)

| modelo | parâmetros (SI) |
|---|---|
| `carrinho` | `v0`, `a` ou (`forca` e `massa`), `tempo`, `comprimento`, `estroboscopio`, `intervalo`, `escala_vetor`, `escala_forca` |
| `queda_livre` | `altura`, `g`, `v0`, `objeto`, `estroboscopio`, `intervalo` |
| `lancamento` | `v0`, `angulo`, `g`, `h0`, `componentes`, `mostrar_hmax` |
| `pendulo` | `L`, `theta0` (graus), `g`, `tempo` (integração RK4) |
| `mola` | `k`, `m`, `A`, `tempo` |
| `plano_inclinado` | `angulo`, `mu`, `massa`, `comprimento`, `g`, `componentes`, `vetores` |
| `momento` | `corpos: [{massa, v, objeto, rotulo, cor, escala, x0}]`, `tempo`, `comprimento`, `mostrar_p` (false = só a velocidade, para não entregar a resposta num exercício), `escala_seta` | corpos em MRU, cada um na sua faixa, com a seta de $\vec p = m\vec v$ (v negativa = para a esquerda) |

Parâmetros podem ser nomes de variáveis (`massa: m`), inclusive dentro de `corpos`. O painel mostra os valores ao vivo
(`painel: false` esconde; `painel_largura` ajusta). Objetos novos na biblioteca: `caminhao`, `bola_futebol`, `skate`.
