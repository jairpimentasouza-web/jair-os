# IA para Professores — projeto do curso

> **Prompt oficial do curso:** [V2.0 Premium](PROMPT-V2-PREMIUM.md), de 25/12/2026. Onde houver diferença em relação a este documento, vale o prompt oficial.

**Lema:** Menos trabalho. Mais vida.
**Promessa:** o professor automatiza a rotina (provas, trabalhos, notas, acompanhamento de alunos) e ganha tempo de vida: família, descanso, lazer. Gastando zero ou o mínimo possível.
**Público:** professores da educação básica, iniciantes em IA. **Autor:** Prof. Jair Pimenta.
**Formato:** vídeos de 4 a 6 min em tela real, no padrão [Tutor de Tela](../../agentes/tutor-de-tela/PADRAO.md): humor, leveza e um desafio por aula.
**Regra do curso:** toda aula mostra os dois modos.
1. **Modo grátis:** a tarefa inteira feita sem pagar.
2. **Modo pago econômico:** a assinatura mais barata que resolve, o que ela acrescenta e quando não vale a pena.

**Fecho de toda aula:** o professor marca quanto tempo levou, contando a conferência, e compara com o jeito antigo. O curso não promete número de horas: cada um mede o seu.
**Proteção do aluno:** nome e laudo nunca vão para a IA, e nota nunca vai junto com o nome. Para notas e acompanhamento, a IA recebe só códigos (A01, A02); a lista com os nomes fica na planilha do professor. O lançamento no sistema da escola é feito e conferido pelo professor.

## Onde fica tudo
Base do curso no Google Drive, pasta [IA para Professores — Jair Pimenta](https://drive.google.com/drive/folders/1-7V0xHtotRkcrzPyJGFkjazMms2m7_Yt): 00 Gestão, 01 Apostila, 02 Videoaulas, 03 Atividades e Modelos Prontos, 04 Roteiros e Certificados. Toda aula nova entra lá com vídeo, legenda e roteiro. O conector aceita até cerca de 7 MB por arquivo: o vídeo vai em cópia comprimida, 1080p.

Fonte da apostila: `apostila/apostila.html` (gerar com `node pdf.js` dentro da pasta).

## Vídeo 1 — Grátis e pagas que cabem no bolso (gravado e certificado em 24/12/2026)
- **Bloco 1, grátis:** Gemini (com plano de aula feito ao vivo), Gemini Notebook, Claude, Canva para Educação.
- **Bloco 2, pagas:** Google AI Plus, ChatGPT Go, Canva Pro, Claude Pro.
- Fecho: comece com zero, assine só quando o limite atrapalhar, uma por vez.

Roteiro: `agentes/tutor-de-tela/aulas/ia-professores-01-gratis-e-pagas/roteiro.json`

## Preços (conferidos em 24/12/2026)
| Ferramenta | Grátis | Pago mais em conta | Fonte |
|---|---|---|---|
| Gemini | sim | AI Plus R$ 24,99/mês (2x o uso); Pro R$ 96,99 | [página oficial](https://gemini.google/br/subscriptions/?hl=pt-BR) |
| Gemini Notebook (ex-NotebookLM) | sim | incluído nos planos acima | mesma página |
| ChatGPT | sim | Go R$ 39,90; Plus R$ 99,90 | [App Store Brasil](https://apps.apple.com/br/app/chatgpt/id6448311069) |
| Canva | sim; Educação gratuito para professor elegível | Pro R$ 34,90/mês ou R$ 289,90/ano na App Store; [no site](https://www.canva.com/pt_br/precos/), R$ 35/mês (visto em 25/12/2026) | [App Store Brasil](https://apps.apple.com/br/app/canva/id897446215), [elegibilidade](https://www.canva.com/pt_br/educacao/elegibilidade/) |
| Claude | sim, com limite | Pro US$ 20/mês (US$ 17 no anual), sem impostos | [página oficial](https://claude.com/pricing) |

Preço no site pode diferir do preço na loja de aplicativos. A App Store lista os valores sem dizer o período; "por mês" no ChatGPT vem de guias de terceiros. O ChatGPT gratuito para professores vale só nos EUA, segundo as notícias encontradas. **Reconferir na semana da publicação.**

## Trilha (20 aulas)
| Nº | Aula | Modo grátis | Modo pago econômico | Tempo que devolve |
|---|---|---|---|---|
| **Módulo 1** | **Provas e trabalhos** | | | |
| 2 | Prova com gabarito comentado e versão B (gravada e certificada em 24/12/2026) | Gemini | Google AI Plus | montar prova |
| 3 | O pedido perfeito: um modelo para o ano inteiro (gravada e certificada em 24/12/2026) | Gemini | ChatGPT Go | repetir pedidos |
| 4 | Trabalho com roteiro, etapas e critérios de correção (gravada e certificada em 24/12/2026) | Gemini; os mesmos pedidos servem no ChatGPT | ChatGPT Go | criar e explicar trabalho |
| 5 | Lista em três níveis e versão adaptada, sem expor aluno (gravada e certificada em 24/12/2026) | Gemini; os pedidos são só texto e podem ser levados ao Claude | Claude Pro, só se o limite travar | diferenciar atividade |
| **Módulo 2** | **Correção, notas e acompanhamento** | | | |
| 6 | Corrigir mais rápido: prova objetiva que se corrige sozinha (gravada e certificada em 24/12/2026) | Gemini e Formulários Google | Nenhum compensa: o Gemini dentro do Formulários só vem no Google AI Pro, R$ 96,99/mês | corrigir |
| 7 | Lançar nota: planilha que calcula média e recuperação (gravada e certificada em 24/12/2026) | Planilhas Google, com fórmulas pedidas ao Gemini | Nenhum compensa: o Gemini dentro do Planilhas só vem no Google AI Pro, R$ 96,99/mês | somar e conferir notas |
| 8 | Acompanhar aluno: quem precisa de ajuda, usando códigos (gravada e certificada em 24/12/2026) | Planilhas Google e Gemini | Google AI Plus dobra o limite do Gemini no site; dentro do Planilhas, só no AI Pro | montar relatório |
| 9 | Recado para a família e devolutiva em 1 minuto (gravada e certificada em 24/12/2026) | Gemini | Google AI Plus | escrever mensagens |
| **Módulo 3** | **Aulas prontas** | | | |
| 10 | A apostila vira áudio, resumo e mapa mental (gravada e certificada em 24/12/2026) | Gemini Notebook | Google AI Plus | preparar revisão |
| 11 | Slides e cartaz bonitos em poucos minutos (gravada em 25/12/2026, 23 de 23 critérios técnicos; aguardando aval) | Gemini escreve e Canva Grátis monta; Canva Educação para quem é aceito | Canva Pro | fazer slides |
| **Módulo 4** | **Tempo de volta** | | | |
| 12 | A semana no automático: uma hora marcada, tudo pronto | todas | uma assinatura só | planejar a semana |
| 13 | Vale a pena pagar? Teste de 7 dias com o seu relógio | todas | a que ganhou o teste | decidir sem gastar à toa |
| **Módulo bônus** | **Professor Inteligente** (ferramentas a definir no roteiro de cada aula) | | | |
| 14 | Planejamento anual e bimestral com IA e BNCC | a definir | a definir | planejar o ano |
| 15 | Correção assistida de discursivas e redações, com critérios e revisão humana | a definir | a definir | corrigir textos |
| 16 | Atividades inclusivas e acessíveis | a definir | a definir | adaptar atividade |
| 17 | Relatórios pedagógicos, recuperação e conselho de classe | a definir | a definir | escrever relatórios |
| 18 | Jogos, quizzes e atividades interativas | a definir | a definir | criar atividade |
| 19 | Assistente pedagógico personalizado, com alternativa gratuita | a definir | a definir | repetir instruções |
| 20 | Projeto final: uma semana completa de trabalho com IA | a definir | a definir | organizar a semana |

Conferido em 24/12/2026: em conta pessoal, o Gemini dentro do Formulários é liberado no Google AI Pro e no Ultra, não no AI Plus ([anúncio do Google](https://workspaceupdates.googleblog.com/2026/04/form-creation-with-gemini-and-more-now-available-in-more-languages.html)). O mesmo vale para o Gemini que cria e edita planilhas ([anúncio do Google](https://workspaceupdates.googleblog.com/2026/06/expanded-language-support-for-gemini-in-sheets.html)).

As aulas com conta logada (Formulários e Planilhas Google, Canva, ChatGPT, Gemini Notebook, Claude) precisam ser gravadas em um computador do Jair, com o perfil de gravação. As aulas 6, 7 e 8 foram gravadas no iMac.

## Decisões do Jair
Publicação prevista na Hotmart; o preço (R$ 67 a R$ 197) ainda será validado. Falta decidir se fica separado da "Formação em IA Aplicada a Negócios".
