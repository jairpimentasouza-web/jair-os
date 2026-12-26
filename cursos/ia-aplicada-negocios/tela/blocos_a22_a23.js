// A22 (bloco 29) e A23 (bloco 16): Claude anonimo, exemplos ficticios
BLOCOS[29] = async () => { await esp(1); await semSkill(); await marca('inicio');
  await pedir('Crie um modelo de recibo simples, de até 60 palavras, com estes campos entre colchetes: [VALOR], [VALOR POR EXTENSO], [PAGADOR], [REFERENTE A], [DATA] e [ASSINATURA]. Não preencha os campos.', 'recibo'); await esp(1);
  await pedir('Explique esta cláusula fictícia para quem não é da área jurídica: "Em caso de cancelamento com menos de 5 dias de antecedência, o sinal não será devolvido." Use 3 linhas: o que significa, o que pode dar errado e uma pergunta antes de assinar. Não dê parecer jurídico.', 'clausula'); await esp(1);
  await pedir('Liste 3 dúvidas curtas que devo levar a um advogado sobre essa cláusula.', 'duvidas'); await esp(1); };
BLOCOS[16] = async () => { await esp(1); await semSkill(); await marca('inicio');
  await pedir('Uso o Google Planilhas em português. Coluna B: produto. Coluna C: quantidade. Coluna D: preço unitário. Coluna E: total da linha. Dados da linha 2 à 500. Quero em G2 o total vendido do produto escrito em F2. Dê só a fórmula e explique cada parte em uma linha.', 'formula'); await esp(1);
  await pedir('Crie uma tabela de teste com 3 vendas, sendo 2 de bolo, com valores fáceis de somar de cabeça. Diga quanto G2 deve mostrar para bolo.', 'teste'); await esp(1); };
