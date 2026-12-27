// A49 (164), A52 (165), A54 (166), A55 (167): Claude anonimo, dados ficticios
BLOCOS[164] = async () => { await esp(1); await semSkill(); await marca('inicio');
  await pedir('Escreva a mensagem de abertura do WhatsApp da Loja Bella Moda, fictícia. Avise, em até 3 linhas e com tom acolhedor, que o primeiro atendimento é de um assistente virtual e que basta digitar ATENDENTE para falar com uma pessoa.', 'abertura'); await esp(1);
  await pedir('Em uma tabela de 3 linhas, mostre o que a IA pode apoiar na loja e o que uma pessoa sempre decide. Frases curtas.', 'decisao'); await esp(1);
  await pedir('Um cliente recebeu do assistente um preço errado. Quem responde por isso na loja e o que fazer? Até 3 itens curtos.', 'responsavel'); await esp(1); };
BLOCOS[165] = async () => { await esp(1); await semSkill(); await marca('inicio');
  await pedir('No Google Planilhas em português, a coluna C tem: "limpeza", "Limpeza ", "LIMPEZA", "restauraçao". Dê só a fórmula para a célula D2 que tira espaços extras e padroniza maiúsculas, e explique em 2 linhas.', 'formula'); await esp(1);
  await pedir('Mostre em uma tabela como cada um dos 4 valores fica depois da fórmula. Diga em uma linha o que ela não corrige.', 'depois'); await esp(1);
  await pedir('Liste 3 cuidados antes de trocar a coluna original pela limpa. Uma linha cada.', 'cuidados'); await esp(1); };
BLOCOS[166] = async () => { await esp(1); await semSkill(); await marca('inicio');
  await pedir('No Google Planilhas em português, o status está em G2. Dê só a fórmula que mostra "Remarcar" se o status for "Falta" e "OK" nos outros casos. Explique cada parte em uma linha.', 'se'); await esp(1);
  await pedir('Agora com duas condições: se G2 for "Realizada" e F2 for "Pix", mostre "Conferir no extrato". Senão, deixe vazio. Só a fórmula e uma linha de explicação.', 'duas'); await esp(1);
  await pedir('Com SES, classifique o valor de E2: zero é "Sem custo", até 300 é "Básico" e acima disso é "Premium". Só a fórmula e uma linha sobre a ordem.', 'faixas'); await esp(1); };
BLOCOS[167] = async () => { await esp(1); await semSkill(); await marca('inicio');
  await pedir('Google Planilhas em português. Dentista em D2:D9, valor em E2:E9 e status em G2:G9. Dê a fórmula do faturamento com status "Realizada" e a do mesmo faturamento só da "Dra. Ana". Uma linha cada, sem explicação.', 'somases'); await esp(1);
  await pedir('Agora a fórmula que conta as linhas com status "Falta" e a da taxa de faltas sobre o total de linhas.', 'contses'); await esp(1);
  await pedir('O total deu R$ 1.760. Dra. Ana: R$ 430. Dr. Beto: R$ 1.330. As partes batem com o total? Mostre a conta em uma linha e diga o que checar se não batesse.', 'confere'); await esp(1); };
