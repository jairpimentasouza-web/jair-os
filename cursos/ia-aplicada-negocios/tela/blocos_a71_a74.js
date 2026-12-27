// A71 (176), A72 (177), A73 (178), A74 (179): Claude anonimo, negocios ficticios
BLOCOS[176] = async () => { await esp(1); await semSkill(); await marca('inicio');
  await pedir('Padaria Pão do Bairro, fictícia. Observações da equipe: movimento forte às 7h e às 17h; perguntam muito por encomenda de bolo; desistem quando há fila. Monte uma persona em 4 linhas e marque o que for suposição.', 'persona'); await esp(1);
  await pedir('Que 3 perguntas devo fazer aos clientes para confirmar as suposições? Uma linha cada.', 'perguntas'); await esp(1);
  await pedir('Sugira 4 temas de post para essa persona, em uma linha cada.', 'temas'); await esp(1); };
BLOCOS[177] = async () => { await esp(1); await semSkill(); await marca('inicio');
  await pedir('Loja Bella Moda, fictícia. Calendário de 1 semana com 3 posts: produto, bastidor e dica. Tabela curta: dia, tipo, tema e chamada. Não invente preço nem promoção.', 'semana'); await esp(1);
  await pedir('O que preciso conferir antes de publicar esses 3 posts? 3 linhas curtas.', 'conferir'); await esp(1);
  await pedir('A equipe tem só 2 horas por semana. Como produzir os 3 posts de uma vez? Até 3 linhas.', 'lote'); await esp(1); };
BLOCOS[178] = async () => { await esp(1); await semSkill(); await marca('inicio');
  await pedir('Loja Bella Moda, fictícia. Tom próximo e sem exagero. Vestido de linho, R$ 149,90, tamanhos P ao GG. Escreva 2 legendas de até 2 linhas, com ganchos diferentes e chamada para o WhatsApp.', 'legendas'); await esp(1);
  await pedir('Crie um guia de tom da marca: 5 palavras que ela usa e 5 que evita. Duas linhas.', 'guia'); await esp(1);
  await pedir('Quais informações dessas legendas o dono precisa confirmar? Uma linha.', 'conferir'); await esp(1); };
BLOCOS[179] = async () => { await esp(1); await semSkill(); await marca('inicio');
  await pedir('Padaria Pão do Bairro, fictícia: fornada extra de pão de queijo no sábado, às 16h. Crie 3 ganchos de até 6 palavras para um vídeo curto.', 'ganchos'); await esp(1);
  await pedir('Escreva o roteiro de 20 segundos com o primeiro gancho. Tabela de 4 linhas: tempo, cena e texto na tela. Bem curto.', 'roteiro'); await esp(1);
  await pedir('Dê 3 cuidados para gravar isso com o celular. Uma linha cada.', 'gravar'); await esp(1); };
