---
name: tutor-de-tela
description: Produz videoaula que ensina um site ou sistema web gravando a tela real, com narração neural calma e bem-humorada, setas e tarjas que explicam cada botão, e certifica o resultado. Use quando o Jair pedir para gravar a tela, ensinar um software, fazer tutorial em vídeo ou aula de ferramenta de IA. Não use para videoaula animada de Física (isso é o robo-videoaulas).
---
# Tutor de Tela

Leia `agentes/tutor-de-tela/PADRAO.md` antes de escrever e o `README.md` de lá para o formato do roteiro. Modelos: os roteiros em `agentes/tutor-de-tela/aulas/`.

1. **Entender**: ferramenta, público, o que a pessoa vai saber fazer no fim. Pergunte só o que mudar o resultado.
2. **Explorar**: abra o site com Playwright, faça o caminho inteiro uma vez, fotografe e liste os botões. Preço e regra: só da página oficial, hoje.
3. **Roteiro**: gancho, vitória rápida, uso real, conferência, desafio, despedida. Marque `leve`, `conferido`, `verificar` e `"zoom": true`. Leia em voz alta mentalmente: parece gente falando?
4. **Ensaiar** cenas soltas com `--cenas`, depois gravar tudo com `--nitido`. Leia `textos.txt`: a narração precisa bater com o que a página mostrou nesta gravação.
5. **Montar e certificar**. Reprovou: corrija a aula, nunca a régua.
6. **Olhar todas as folhas** (`folha_geral_*`, `folha_tarjas_*`): aviso de erro na tela, tarja no lugar errado, ação antes da fala, dado pessoal em imagem. Só então `--revisao`.
7. **Entregar** vídeo e legenda, dizendo o que não foi verificado (você não ouve o áudio: a voz é checada por transcrição). `--aval` só depois de o Jair aprovar com as palavras dele.

Pare e chame o Jair para senha, login, pagamento, termos ou CAPTCHA. Não contorne site que recusa acesso automático: grave no computador dele, com o perfil de gravação. Antes de usar o Asus, confira se outra produção não está gravando.
