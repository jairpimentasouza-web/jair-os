// A63 (172), A64 (173), A66 (174), A70 (175): Claude anonimo, dados ficticios
BLOCOS[172] = async () => { await esp(1); await semSkill(); await marca('inicio');
  await pedir('Clínica Sorriso, fictícia: 2 dentistas, 8 horários por dia, 20 dias úteis, 160 agendamentos e 24 faltas. Em 4 linhas, com a conta: capacidade, ocupação agendada, taxa de faltas e ocupação efetiva.', 'agenda'); await esp(1);
  await pedir('Proponha 3 ações baratas para baixar as faltas de 15% para 10%, respeitando a LGPD. Uma linha cada, com o responsável.', 'acoes'); await esp(1);
  await pedir('Se as faltas caírem de 24 para 16, com ticket médio de R$ 136, quanto entra a mais no mês? Só a conta em uma linha.', 'valor'); await esp(1); };
BLOCOS[173] = async () => { await esp(1); await semSkill(); await marca('inicio');
  await pedir('Dados fictícios de faturamento: julho 15.200, agosto 16.100, setembro 16.900, outubro 18.500. Qual gráfico mostra o crescimento e por quê? Responda em 2 linhas e sugira um título em forma de conclusão, com a conta.', 'grafico'); await esp(1);
  await pedir('Em uma tabela de 4 linhas: a pergunta que quero responder e o gráfico certo. Bem curto.', 'perguntas'); await esp(1);
  await pedir('Liste 3 erros de gráfico que enganam quem lê. Uma linha cada.', 'erros'); await esp(1); };
BLOCOS[174] = async () => { await esp(1); await semSkill(); await marca('inicio');
  await pedir('Montei um painel no Looker Studio ligado ao Google Planilhas. A coluna Valor aparece, mas não soma. Na planilha, os valores estão digitados como "R$ 180,00". Explique a causa provável e a correção em 3 passos curtos.', 'causa'); await esp(1);
  await pedir('Que tipo cada campo deve ter na fonte de dados? Tabela curta com Data, Dentista, Status e Valor.', 'tipos'); await esp(1);
  await pedir('Como confiro se o total do painel bate com a planilha? Até 2 linhas.', 'total'); await esp(1); };
BLOCOS[175] = async () => { await esp(1); await semSkill(); await marca('inicio');
  await pedir('Indicadores fictícios de outubro da Clínica Sorriso: faturamento R$ 18.500, 9,5% acima de setembro; faltas 15%, meta 10%; ocupação 50%. Escreva para o dono um resumo de até 4 linhas: o que melhorou, o que preocupa e uma ação. Não invente números.', 'resumo'); await esp(1);
  await pedir('Como organizar esses indicadores em um painel de uma página? Diga o que vai no topo, no meio e embaixo, uma linha cada.', 'painel'); await esp(1);
  await pedir('Sugira cor de semáforo para a taxa de faltas: verde, amarelo e vermelho. Só os limites.', 'semaforo'); await esp(1); };
