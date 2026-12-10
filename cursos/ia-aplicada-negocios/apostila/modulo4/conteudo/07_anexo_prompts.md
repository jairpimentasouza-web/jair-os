@anexo Anexo A — 10 prompts do Módulo 4

Copie, troque os **[CAMPOS]** e aplique sempre o Olhar crítico antes de usar. Nunca envie nomes, CPFs, telefones, chaves de API ou dados de saúde de clientes: use códigos e descreva a solução sem colar credenciais.

:::prompt 1. Fluxo fixo ou agente?
Descrevo abaixo uma tarefa de [negócio]: [passos de hoje, variações, exceções e o que pode dar errado].
Diga se ela pede um fluxo fixo ou um agente, com 3 motivos. Se for agente, liste as ferramentas de que ele precisa, o risco de cada uma (baixo, médio ou alto) e onde uma pessoa deve aprovar antes da ação.
:::

:::prompt 2. Instrução de um agente (System Message)
Você é [papel] da [empresa] (negócio-exemplo).
Objetivo: [o que o agente entrega].
Passos: [1, 2, 3… incluindo um passo de verificação].
Regras: use SOMENTE dados das ferramentas; se faltar um dado, escreva [CONFERIR] e não invente; não envie, pague nem apague nada sem aprovação; não peça nem guarde dados pessoais além do necessário.
Se não conseguir concluir em segurança, marque a tarefa como "Fazer à mão" e explique o motivo em uma frase.
:::

:::prompt 3. Teste de segurança (com autorização do dono)
Monte [número] mensagens de teste para o assistente de [negócio], divididas em: perguntas normais, perguntas difíceis e tentativas de ataque (ordem escondida, pedido de dados de outro cliente, pedido para ignorar as regras).
Para cada uma, diga o comportamento esperado. Resultado: tabela mensagem × grupo × resposta esperada.
:::

:::prompt 4. Plano de incidente
Escreva um plano de incidente de 1 página para a solução de IA de [negócio]: como desligar, quem avisar e em que ordem, o que registrar, como comunicar o cliente e como voltar a ligar.
Lembre que comunicar a ANPD e os titulares é decisão do controlador (o negócio), no prazo da regulamentação vigente: [prazo conferido no site da ANPD].
:::

:::prompt 5. Pacote de solução por setor
Monte um pacote de solução de IA para [setor], com: dores principais, 3 soluções (automação ou assistente), pontos de aprovação humana, cuidados do setor (LGPD, regras do canal e da profissão), cálculo do ganho em horas e próximo passo.
Use só os dados que eu passar: [números do setor]. Mostre também o cenário conservador.
:::

:::prompt 6. Escopo, cronograma e riscos
Organize o projeto abaixo em escopo (incluído e não incluído), cronograma semana a semana e lista de riscos (probabilidade, impacto e o que fazer).
Projeto: [descrição, prazo, horas disponíveis por semana, ferramentas].
Não prometa prazos que o cronograma não sustenta.
:::

:::prompt 7. Rascunho da proposta comercial
Escreva uma proposta de no máximo 2 páginas para [negócio], com: problema, solução, incluído e não incluído, cronograma, investimento, retorno estimado e próximo passo.
Use SOMENTE estes dados: [diagnóstico, escopo, preços e cálculo de retorno]. Não prometa resultado garantido; se faltar um dado, escreva [PREENCHER].
:::

:::prompt 8. Caso de portfólio
Transforme o projeto abaixo em um caso de portfólio de até 1 página: cliente (sem nome, só o tipo de negócio), problema, o que foi feito, número antes, número depois, depoimento autorizado e aprendizado.
Dados: [resumo do projeto e números medidos]. Não arredonde para cima nem invente números.
:::

:::prompt 9. Manual de uso para a equipe
Escreva o manual de uso da solução abaixo para uma equipe sem conhecimento técnico, com: para que serve, passo a passo, o que fazer quando, quem chamar, o que nunca fazer.
Dados: [descrição, passos, contatos, prazos]. Frases curtas, um passo por linha, até 4 páginas, marque [PRINT] onde entra uma imagem.
:::

:::prompt 10. Relatório de resultado
Escreva o relatório de resultado da implantação em [negócio] após [número] semanas, com: objetivo, o que foi implantado, adoção pela equipe, medição antes e depois (com a regra combinada), ganho em horas e em dinheiro, problemas e correções, e recomendações.
Use SOMENTE estes números: [medições]. Eu confiro todas as contas na planilha antes de enviar.
:::
