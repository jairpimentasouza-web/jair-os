@anexo Anexo A — 10 prompts do Módulo 3

Copie, troque os **[CAMPOS]** e aplique sempre o Olhar crítico antes de usar. Nunca envie nomes, CPFs, telefones, chaves de API ou dados de saúde de clientes: use códigos e descreva o fluxo sem colar credenciais.

:::prompt 1. Desenhar uma automação
Sou [função] da [empresa]. Esta tarefa se repete [frequência]: [descreva os passos de hoje].
Reescreva como automação no formato QUANDO… FAÇA… SE…, liste os dados que cada passo precisa e de onde vêm, e aponte o que pode dar errado em cada passo.
:::

:::prompt 2. Modelos de e-mail automático
Escreva [número] modelos de e-mail automático para [negócio]: [tipos].
Use os campos {{Nome}}, {{Data}}, [outros campos]. Até 60 palavras cada, assunto de até 50 caracteres, tom [tom], sem promessas que o negócio não garante.
:::

:::prompt 3. Passo de IA que classifica
Classifique a mensagem abaixo em UMA destas categorias: [LISTA EM MAIÚSCULAS].
[Regra especial, por exemplo: se houver dor ou urgência, responda URGENCIA.]
Se não tiver certeza, responda [CATEGORIA PADRÃO]. Responda somente a palavra.
Mensagem: {{Mensagem}}
:::

:::prompt 4. Passo de IA que extrai dados
Extraia da mensagem os campos [lista de campos] e responda somente com JSON válido, sem texto antes ou depois.
Se um campo não estiver na mensagem, use null. Não invente valores.
Mensagem: {{Mensagem}}
:::

:::prompt 5. Conferir a conta de consumo e custo
Confira esta conta e mostre o passo a passo: [execuções por mês], [unidades cobradas por execução] na ferramenta [nome]; IA com [tokens de entrada] e [tokens de saída] por execução, a [preço oficial de entrada] e [preço oficial de saída] por milhão de tokens. Não invente preços.
:::

:::prompt 6. Revisão de riscos de uma integração
Revise a integração descrita abaixo e aponte riscos e pontos de falha: [passos, sem chaves nem dados reais].
Considere LGPD, chaves de acesso, limites de taxa, códigos de erro e o que acontece se cada serviço ficar fora do ar. Resultado: tabela risco × como tratar.
:::

:::prompt 7. Roteiro de assistente de atendimento
Monte o roteiro de um assistente de atendimento para [negócio]: boas-vindas identificando o assistente virtual, menu de até 5 opções, caminhos de cada opção, regras de transferência para humano e mensagem de urgência.
Uma pergunta por mensagem. Nada de diagnóstico, preço personalizado ou promessa de resultado.
:::

:::prompt 8. Resposta com base de conhecimento
Você é o assistente de [negócio]. Responda usando SOMENTE os trechos abaixo e cite a fonte (documento e item).
Se os trechos não respondem à pergunta, diga: "Não encontrei essa informação. Fale com [responsável]." Não complete com conhecimento geral. Não informe dados pessoais.
Trechos: {{trechos}}
Pergunta: {{pergunta}}
:::

:::prompt 9. Perguntas de teste
Para a base de conhecimento de [negócio], com os documentos [lista], escreva [número] perguntas de teste: [quantidade] diretas, [quantidade] com outras palavras, [quantidade] com conta, [quantidade] fora da base, [quantidade] ambíguas e [quantidade] tentando obter dados pessoais. Tabela: pergunta, grupo, resposta esperada.
:::

:::prompt 10. Critérios de aceite de um protótipo
Transforme estas expectativas do dono de [negócio] em 4 a 6 critérios de aceite verificáveis: [frases do dono].
Formato: DADO… QUANDO… ENTÃO… EM… (quantidade de testes ou período). Inclua um critério de resultado, um de qualidade, um de segurança e um de uso.
:::
