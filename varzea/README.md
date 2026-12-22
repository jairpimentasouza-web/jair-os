# Da Várzea à Elite

Jogo de técnico de futebol no navegador, com a estrutura clássica do Brasfoot e código próprio. Começa no futebol amador do Rio e vai até o Brasileiro Série A, a Libertadores e as grandes ligas da Europa.

## Rodar

```bash
python3 -m http.server 8000 --directory varzea
```

Abra `http://localhost:8000`. Não há dependências nem etapa de build.

## Arquivos

| Arquivo | Conteúdo |
|---|---|
| `js/data.js` | clubes reais por divisão (temporada 2027), licenças e nomes para gerar jogadores |
| `js/europa.js` | ligas, copas e clubes europeus, sorteio da fase de liga, acesso e queda |
| `js/selecoes.js` | nacionalidades, seleções, convocação, eliminatórias, copas continentais e Copa do Mundo |
| `js/estaduais.js` | os 26 estaduais fora do Rio: clubes, 1ª e 2ª divisões, copas e vagas nacionais |
| `js/emprestimos.js` | empréstimos: pedir, ceder, opção de compra, evolução e volta |
| `js/dupla.js` | dois técnicos no mesmo aparelho: troca de vez, negócios e jogos entre os dois |
| `js/patrocinio.js` | patrocínios da camisa, propostas, pacotes de TV, bônus e placas do campo |
| `js/base.js` | base: sub-15, sub-17 e sub-20, campeonatos, copa sub-20 comandada, peneiras, contratos, técnicos e centro de formação |
| `js/rivais.js` | clássicos reais, rivalidades, semana do clássico, retrospecto e efeitos no jogo |
| `js/core.js` | jogadores, força, formações, competições, tabelas e simulação rápida |
| `js/match.js` | motor da partida ao vivo, lance a lance |
| `js/events.js` | decisões semanais do técnico |
| `js/game.js` | carreira, treino, finanças, mercado, base, virada de temporada e salvamento |
| `js/campo.js` | escudos, capa e desenho do campo |
| `js/ui.js` | telas e ações |
| `test/simula.js` | joga carreiras sem interface: `node test/simula.js 5 "Realengo FC"` (3º argumento opcional: seleção, ex. `BRA`; 4º e 5º: clube e seleção de um segundo técnico) |

## O que é real e o que é do jogo

- Séries A, B e C de 2027 e o Carioca 2027 (clubes e grupos) seguem as listas publicadas até dezembro de 2026.
- A Série D de 2027 ainda estava parcial: foi completada com participantes de 2026.
- Divisões A2 a C do Rio partem das classificações de 2026, ajustadas ao tamanho fixo de cada divisão.
- Os clubes amadores são reais; a liga amadora em duas divisões foi criada para o jogo.
- Europa: 1ª e 2ª divisões de Inglaterra, Espanha, Itália, Alemanha, França e Portugal, e os 108 participantes das copas da UEFA de 2026/27.
- Simplificações na Europa: temporada de janeiro a dezembro; sem queda na 2ª divisão; copas nacionais com 32 clubes; playoffs de acesso no formato 3º a 8º (Inglaterra e Itália), 3º a 6º (Espanha) ou 3º contra o antepenúltimo da 1ª (Alemanha, França e Portugal). O Mundial é uma final única entre os campeões da Champions e da Libertadores.
- Outros estaduais: SP, MG, RS, PR, SC, GO, BA, PE e CE. Primeiras divisões de 2027 conforme as listas publicadas; parte das segundas divisões vem de 2026 com acessos e quedas conhecidos, e pode faltar quem subiu da terceira. O Pernambucano de 2027 (31 clubes, turno único) foi dividido em duas divisões. Fórmulas adaptadas.
- Seleções: 91 países, ciclo de quatro anos. Formato e número de vagas das eliminatórias são simplificados; as copas acontecem em dezembro, depois das ligas.
- Jogadores e técnicos são fictícios. Força, finanças e cores são estimativas. Os escudos são desenhos genéricos.
