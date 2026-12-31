---
name: aula-com-clone
description: Produz videoaulas de Física e Matemática e VSLs (vídeos de venda) com o clone de IA do professor Jair (voz clonada e rosto em avatar), usando o Robô de Videoaulas. Use quando ele pedir videoaula "comigo", com o clone, o avatar ou a minha voz, ou pedir uma VSL.
---

# Aula e VSL com o clone do professor

O motor é o `robo-videoaulas/`. Leia `robo-videoaulas/CLAUDE.md` (como operar no Mac) e
`robo-videoaulas/docs/PADRAO-APROVADO.md` (padrão da aula, obrigatório).

## Três níveis

| nível | o que sai | precisa |
|---|---|---|
| 1 | aula animada, voz genérica | robô instalado (grátis) |
| 2 | aula animada com a voz do Jair | ElevenLabs com voz clonada |
| 3 | nível 2 + rosto do Jair no canto | avatar (digital twin) no HeyGen |

Comece pelo nível mais alto que já esteja configurado e diga qual é. Para conferir sem expor chaves,
olhe só os nomes das variáveis: `cut -d= -f1 ~/.config/robo-videoaulas/chaves.env`.

## Preparação (uma vez, feita pelo Jair)

1. **Robô no Mac**: clonar o repositório em `~/JairOS`, instalar `ffmpeg` e `node`, `./robo.sh instalar`.
2. **Voz** (elevenlabs.io): clonagem profissional no plano Creator ou acima. Gravar de 30 min a 3 h de fala
   limpa, só ele, no tom de aula. Há verificação de voz. Guardar `ELEVENLABS_API_KEY` e `ROBO_ELEVENLABS_VOZ`.
3. **Rosto** (developers.heygen.com): digital twin a partir de ~2 min de vídeo em 1080p, de frente, sala
   silenciosa, e o vídeo de consentimento. Guardar `HEYGEN_API_KEY` e `ROBO_HEYGEN_AVATAR` (id do *look*).
   A API é cobrada à parte dos planos do site.

O próprio Jair guarda as chaves no Mac com `./robo.sh chaves`. Nunca pedir nem colar no chat, nunca ler os
valores, nunca versionar.

## Fazer uma aula

1. Contexto no Jair OS (`jair_os_contexto`, `jair_os_resolver_modo`).
2. Escrever o roteiro YAML no padrão aprovado. Nível 2 ou 3: `voz.provedor: elevenlabs`.
3. Nível 3: `avatar: true` só no gancho, na despedida e, se couber, em uma explicação-chave. Cada cena com
   avatar é paga por minuto, e um rosto o vídeo inteiro cansa mais que as animações.
4. `validar` → `previa` → `produzir --rascunho` (não gera avatar, não paga o HeyGen; a voz ElevenLabs consome
   créditos).
5. **Antes da versão final com avatar**: dizer quantos segundos de avatar serão gerados e o custo estimado
   pelo preço atual do HeyGen, e esperar o OK.
6. `produzir` → ler `qa.md`, olhar a folha de contato, conferir a boca e o canto onde entra o rosto.
7. Mostrar ao Jair. Publicar só com o OK dele.

## VSL (Video Sales Letter)

Vídeo de venda que segue um roteiro fixo até uma única chamada para ação. Não é aula.
Pergunte antes: o que vende, para quem (pais ou alunos), preço, prova real disponível, link de destino.

Estrutura (2 a 5 min para aula particular; `titulo`, `dividido`, `topicos`, sem quiz nem exercícios):

1. **Gancho** (0–15 s): a dor, em uma pergunta.
2. **Problema** e o que costuma não funcionar.
3. **Mecanismo**: o método do Jair, mostrado com um trecho curto de aula de verdade.
4. **Prova**: só fatos e depoimentos reais, com autorização.
5. **Oferta**: o que inclui e o preço.
6. **Objeções** (tempo, preço, "meu filho não gosta de Física").
7. **Chamada para ação** única, repetida no fim.

Para VSL, sugerir o formato híbrido: Jair filmado de verdade no gancho e no fechamento, animação no meio.

## Regras

- Só o rosto e a voz do próprio Jair. Nunca de aluno ou de outra pessoa.
- Todo vídeo com clone é rotulado como gerado por IA (o robô escreve o aviso quando há `avatar: true`; com
  voz clonada sem avatar, pôr em `visual.marca`).
- Nada de depoimento, resultado, número de alunos ou aprovação inventados; sem promessa de aprovação.
- Nada de nome, imagem ou nota de aluno. O repositório é público.
- Anúncio pago: conferir a política de conteúdo de IA da plataforma antes de veicular.
