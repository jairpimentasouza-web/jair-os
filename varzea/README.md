# Da Várzea à Elite

Jogo de técnico de futebol no navegador, com a estrutura clássica do Brasfoot e código próprio. Começa no futebol amador do Rio e vai até o Brasileiro Série A e a Libertadores.

## Rodar

```bash
python3 -m http.server 8000 --directory varzea
```

Abra `http://localhost:8000`. Não há dependências nem etapa de build.

## Arquivos

| Arquivo | Conteúdo |
|---|---|
| `js/data.js` | clubes reais por divisão (temporada 2027), licenças e nomes para gerar jogadores |
| `js/core.js` | jogadores, força, formações, competições, tabelas e simulação rápida |
| `js/match.js` | motor da partida ao vivo, lance a lance |
| `js/events.js` | decisões semanais do técnico |
| `js/game.js` | carreira, treino, finanças, mercado, base, virada de temporada e salvamento |
| `js/campo.js` | escudos, capa e desenho do campo |
| `js/ui.js` | telas e ações |
| `test/simula.js` | joga carreiras sem interface: `node test/simula.js 5 "Realengo FC"` |

## O que é real e o que é do jogo

- Séries A, B e C de 2027 e o Carioca 2027 (clubes e grupos) seguem as listas publicadas até dezembro de 2026.
- A Série D de 2027 ainda estava parcial: foi completada com participantes de 2026.
- Divisões A2 a C do Rio partem das classificações de 2026, ajustadas ao tamanho fixo de cada divisão.
- Os clubes amadores são reais; a liga amadora em duas divisões foi criada para o jogo.
- Jogadores e técnicos são fictícios. Força, finanças e cores são estimativas. Os escudos são desenhos genéricos.
