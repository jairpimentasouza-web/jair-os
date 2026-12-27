# Padrão do agente Tutor de Tela — v2.1.0

Os valores exatos ficam em `padrao.json` (fonte única). Este texto explica o porquê e o que não cabe em número.

## O que é
Aula em vídeo que ensina um site ou sistema web **na tela real**: cursor visível, narração neural calma e divertida, contorno vermelho, seta e **tarja** (símbolo + nome + função) em cada coisa citada.

## Imagem
- 1920x1080, 30 fps, fundo #101418, título do bloco no topo, rodapé discreto. Só a página: sem barra do navegador.
- Esperas e trocas de site são cortadas. A ação acontece na hora em que a voz a explica (`acao_na_fala`).
- **Zoom** (`"zoom": true` no roteiro): a câmera chega perto do que está sendo explicado, até 1,6 vez, e volta com calma. O contorno acompanha; o critério D7 mede se ele ficou no lugar. Aulas sem `zoom` saem iguais à versão 1.0.0.
- **Cartões** (`"cartoes": true`; aprovado pelo Jair em 27/12/2026 para as próximas aulas): cada bloco abre com o título grande por 1,3 s. Curto de propósito: a aula é a tela, não o cartão.
- Aula com zoom é gravada com `--nitido` (tela em dobro), para a letra continuar nítida de perto.

## Voz
- pt-BR-ThalitaMultilingualNeural, −16%, 0,6 s entre frases, −16 LUFS. Frases de até 22 palavras.
- **Ritmo por aula** (aprovado pelo Jair em 27/12/2026 para as próximas aulas; `"voz": {"velocidade": "-8%", "pausa_frase": 0.42}`): mais solto, dentro da faixa do padrão (−16 a −6%; 0,35 a 0,6 s). A voz não muda. Sem isso, a aula sai como antes.
- Números, siglas e valores por extenso. Falar só do que está na tela.

## Tarja
- Símbolo fixo por significado (pasta `simbolos/`): o mesmo ícone sempre quer dizer a mesma coisa.
- Nome com até 4 palavras; função com até 8, em português simples ("baixa o gráfico como figura").
- Entra na palavra falada, fica de 1,8 a 4,5 s, nunca cobre o que está explicando.
- A posição do alvo vem da própria página, não de medida a olho.

## Tom: leve, sem perder a aula
- Informal, como um professor querido no corredor: "bora", "repare", "respira".
- **Humor de situação**, da vida real da escola: café, domingo corrigindo prova, reunião de segunda, orçamento curto.
- Pelo menos uma leveza por bloco; no máximo 4 em cada 10 falas; nunca 10 falas seguidas sem respiro.
- A piada vem **depois** da explicação ou como ponte. Nunca no lugar dela, nem em cima de um número importante.
- Nunca rir do aluno, do professor, de quem tem dificuldade, nem de grupo nenhum.
- O que faz voltar: gancho nos primeiros segundos, uma vitória rápida logo no início, desafio que dá para fazer hoje e curiosidade sobre a próxima aula. Sem promessa falsa.

## Conteúdo
- Estrutura: gancho → tela → uso real → conferência → desafio → despedida com gancho da próxima.
- Todo número falado tem `conferido` com a fonte. Preço só de página oficial, com a data no rodapé.
- Toda cena que digita algo tem `verificar`: uma prova lida na página de que funcionou.
- Em aula de IA: mostrar que ela erra e que se confere; nunca pôr nome, nota ou laudo de aluno.

## Privacidade
- Só dados fictícios. Conta logada: perfil exclusivo de gravação, máscaras no roteiro e termos pessoais em `~/.tutor-de-tela/privado.txt` (fora do repositório).
- O gravador procura e-mail, CPF, telefone e termos privados no texto da página. Achou: a montagem para; apagar e regravar.
- Limite: ele lê texto, não imagem. Foto de rosto ou nome dentro de figura só a revisão visual pega.
- Senha, pagamento, termos e CAPTCHA são sempre do Jair. Site que recusa acesso automático não é contornado.

## Certificação
| Etapa | Quem | Resultado |
|---|---|---|
| 1. Prova técnica | `certificar.py`, 24 critérios medidos no vídeo final | APROVADO ou REPROVADO |
| 2. Revisão visual | o agente olha todas as folhas | `--revisao "o que foi visto"` |
| 3. Aval | o Jair assiste | `--aval "Jair"` → **CERTIFICADO** |

O certificado guarda a impressão digital (sha256) do vídeo: mudou um segundo, perdeu o certificado.
O agente **nunca** registra o aval por conta própria. Baixar exigência em `padrao.json` para passar é proibido: corrige-se a aula. Mudança de padrão pede nova versão e novo aval.
O certificador também é testado: `testes/test_certificador.py` planta defeitos em aulas com e sem zoom (26 provas) e exige que cada um seja reprovado pelo critério certo.
