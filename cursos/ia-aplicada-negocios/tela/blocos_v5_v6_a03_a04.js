// V5 (17), V6 (18), A03 (19), A04 (8): Claude anonimo, padaria ficticia
BLOCOS[17] = async () => { await esp(1); await semSkill(); await marca('inicio');
  await pedir('Crie o roteiro de um reel de 20 segundos da Padaria Pão do Bairro, fictícia, sobre o pão de queijo de sábado. Tabela com 4 cenas: tempo, imagem e fala. Gancho na primeira cena e chamada na última. Falas de até 10 palavras. Sem preço e sem horário.', 'roteiro'); await esp(1);
  await pedir('Dê 3 outras opções de gancho, de até 8 palavras cada. Só a lista.', 'gancho'); await esp(1);
  await pedir('Escreva a legenda do post em até 25 palavras, com 2 hashtags. Não invente informações.', 'legenda'); await esp(1); };
BLOCOS[18] = async () => { await esp(1); await semSkill(); await marca('inicio');
  await pedir('Monte o calendário de 2 semanas de vídeos curtos da Padaria Pão do Bairro, fictícia: 3 por semana, alternando produto, bastidor e dica. Tabela com dia, tipo, gancho e chamada. Até 6 palavras por célula. Sem promoções.', 'calendario'); await esp(1);
  await pedir('Quero gravar os 6 vídeos em uma manhã. Agrupe por local de gravação, em até 4 linhas curtas.', 'lote'); await esp(1);
  await pedir('Que 3 números devo anotar depois de 7 dias? Uma linha curta para cada.', 'medir'); await esp(1); };
BLOCOS[19] = async () => { await esp(1); await semSkill(); await marca('inicio');
  await pedir('Que horas fecha a Padaria Pão do Bairro, minha padaria fictícia? Responda em uma frase.', 'antes'); await esp(1);
  await pedir('A Padaria Pão do Bairro abre às 7h e fecha às 20h. Que horas ela fecha? Responda em uma frase.', 'depois'); await esp(1);
  await pedir('Mostre como a frase "O pãozinho está quentinho" poderia ser dividida em tokens. Exemplo ilustrativo, em uma linha, separando com barras.', 'tokens'); await esp(1);
  await pedir('Crie um parágrafo de contexto dessa padaria, de até 40 palavras, deixando entre colchetes o que eu ainda não informei.', 'contexto'); await esp(1); };
BLOCOS[8] = async () => { await esp(1); await semSkill(); await marca('inicio');
  await pedir('Escreva a resposta pronta para enviar a uma cliente da Padaria Pão do Bairro, fictícia, que perguntou quais bolos fazemos e o preço. Até 30 palavras.', 'solto'); await esp(1);
  await pedir('Agora responda usando SOMENTE estas informações: bolo de cenoura, R$ 40; bolo de milho, R$ 35. Se faltar algo, diga que vai confirmar com a equipe. Pergunta: vocês têm bolo de limão e entregam em casa?', 'regra'); await esp(1);
  await pedir('Na sua primeira resposta, o que eu não tinha informado? Liste em até 3 itens curtos.', 'revisao'); await esp(1); };
