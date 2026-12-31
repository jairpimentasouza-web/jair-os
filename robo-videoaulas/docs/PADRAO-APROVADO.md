# Padrão aprovado de videoaula (Jair, 06/12/2026)

> "Ficou muito bom. Guarde esse padrão para as próximas vezes que eu pedir."
> Referência viva: `exemplos/segunda-lei-newton.yaml` → vídeo de 5 min 09 s, QA aprovado.
> Também gravado no Jair OS: memória `decisoes / robo_videoaulas_padrao`.

Toda videoaula que o Jair pedir segue este padrão, salvo pedido diferente dele.

## Estrutura

1. **Gancho** (`titulo`) — saudação calma e a pergunta da aula.
2. **Situação** (`dividido`) — personagem reagindo + diagrama do cotidiano.
3. **Seção** — "A lei", "O conceito"…
4. **Conceito** — `formula` com termos que acendem na hora da fala.
5. **Experimento** — simulação com física exata (`experimento`).
6. **Exemplo resolvido** — `passos` + personagem apontando.
7. **Gráfico** — desenhado ao vivo, com ponto móvel.
8. **Quiz** — `[[pensar:5]]` antes da revelação.
9. **Seção "Agora é a sua vez"**.
10. **3 exercícios de aplicação** (fácil → médio → difícil), cada um em duas cenas:
    - **enunciado**: elemento `enunciado` (dados em chips + pergunta) e narração que termina em
      `[[pensar:5]]` (5–6 s de silêncio com contagem "Sua vez! Pause o vídeo e tente resolver");
    - **resolução**: `passos` com notas `1 · dados`, `2 · equação`, `3 · substituir`, `4 · resposta`,
      `[[pausa]]` entre os passos e a explicação do *porquê* de cada um; personagem gesticulando.
11. **Resumo** (`topicos` com check) + despedida calma.

## Fala

- `voz.velocidade: 0.9`, `pausa_entre_frases: 0.7`, `pausa_pergunta: 1.2`.
- Professor calmo e paciente: frases curtas, tom de conversa, sem tom de locutor, poucas exclamações.
- `[[pausa]]` / `[[pausa:0.5]]` depois de perguntas, antes de resultados e entre passos.
- Ritmo medido pelo QA: ~120–160 palavras/min sem contar as pausas.

## Visual

- Animação em quase toda frase: personagens com poses e boca sincronizada, objetos que se movem,
  setas que se desenham, fórmulas que acendem, chips que entram um a um.
- Legenda embaixo com a palavra falada destacada; selo + título + subtítulo; barra de progresso.
- Nos `passos`, **uma igualdade por linha** quando houver personagem ao lado (linha longa quebra).

## Regras inegociáveis

- Todo número vem de `variaveis` (calculado pelo robô); nada de conta de cabeça.
- Imagem de IA só decorativa; física quantitativa em `diagrama`, `grafico` ou `experimento`.
- Nunca nome, rosto ou voz de aluno real.
- QA precisa aprovar (−14 LUFS, sincronia, ritmo) e o Jair vê o vídeo antes de qualquer publicação.
- Voz de rascunho: Kokoro `pm_alex`. Final ideal: ElevenLabs com a voz clonada do Jair (chave só no `.env`),
  rotulada como narração por IA.

## Como pedir

"Faça a videoaula de <tema>" → o Claude escreve o roteiro neste padrão (ou `python -m robo novo "<tema>"`),
valida, confere prévias, produz, checa o QA e a folha de contato e entrega o vídeo.
