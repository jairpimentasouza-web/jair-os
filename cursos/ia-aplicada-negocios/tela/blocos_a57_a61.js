// A57 (168), A59 (169), A60 (170), A61 (171): Claude anonimo, dados ficticios
BLOCOS[168] = async () => { await esp(1); await semSkill(); await marca('inicio');
  await pedir('Dados fictícios da Clínica Sorriso, sem nomes de pacientes. Realizadas: Ana 180, Ana 250, Ana 0 (avaliação), Beto 850, Beto 300, Beto 180. Faltas: Ana 250, Beto 180. Em 4 linhas: faturamento, total por dentista, taxa de faltas e ticket médio.', 'analise'); await esp(1);
  await pedir('No ticket médio, você dividiu por quantos atendimentos? Mostre em 2 linhas a conta com e sem a avaliação gratuita.', 'ticket'); await esp(1);
  await pedir('Dê a fórmula do Google Planilhas em português para o ticket médio só dos atendimentos pagos e realizados. Valor em E2:E9 e status em G2:G9.', 'formula'); await esp(1); };
BLOCOS[169] = async () => { await esp(1); await semSkill(); await marca('inicio');
  await pedir('Fluxo de caixa fictício de outubro: saldo inicial R$ 4.000, entradas R$ 18.500, saídas R$ 15.520. Projete novembro e dezembro com os mesmos valores, e some R$ 7.800 de 13º às saídas de dezembro. Só uma tabela com os 3 meses.', 'projecao'); await esp(1);
  await pedir('Qual é o mês mais apertado e por quê? Mostre a conta do saldo dele em uma linha.', 'apertado'); await esp(1);
  await pedir('E se as entradas de dezembro caírem 30%? Mostre só a nova conta e o saldo.', 'queda'); await esp(1); };
BLOCOS[170] = async () => { await esp(1); await semSkill(); await marca('inicio');
  await pedir('Indicadores fictícios de outubro da Clínica Sorriso: 160 agendados, 24 faltas, faturamento R$ 18.500, setembro R$ 16.900. Em 3 linhas, com a conta: taxa de faltas, ticket médio por atendimento realizado e crescimento.', 'indicadores'); await esp(1);
  await pedir('Escreva 2 recomendações para o dono em uma tabela: ação, responsável e como medir. Frases curtas.', 'recomendacoes'); await esp(1);
  await pedir('Escreva a nota de conferência do relatório em 2 linhas: o que a IA calculou e o que uma pessoa precisa conferir na planilha.', 'nota'); await esp(1); };
BLOCOS[171] = async () => { await esp(1); await semSkill(); await marca('inicio');
  await pedir('Padaria Pão do Bairro, fictícia: vende no balcão e por encomenda no WhatsApp. Sugira 4 indicadores mensais em uma tabela: indicador, de onde vem o dado e o que fazer se piorar. Frases bem curtas.', 'tabela'); await esp(1);
  await pedir('Curtidas e seguidores entram nessa lista? Responda em 2 linhas.', 'vaidade'); await esp(1);
  await pedir('Se o dono só puder olhar um número toda segunda-feira, qual você escolhe e por quê? Até 2 linhas.', 'segunda'); await esp(1); };
