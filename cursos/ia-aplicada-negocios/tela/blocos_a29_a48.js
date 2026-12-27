// A29 (160), A41 (161), A43 (162), A48 (163): Claude anonimo, negocios ficticios
BLOCOS[160] = async () => { await esp(1); await semSkill(); await marca('inicio');
  await pedir('Calcule o preço de venda. Custo: R$ 40. Sobre o preço: margem de 40%, imposto de 6% e cartão de 5%. Use preço = custo ÷ (1 − margem − imposto − cartão). Mostre só 3 linhas: divisor, preço e conferência em reais.', 'preco'); await esp(1);
  await pedir('E se eu só somar 40% ao custo? Em uma tabela curta, mostre preço, imposto, cartão, lucro e margem real.', 'erro'); await esp(1);
  await pedir('Qual é a diferença entre margem e markup? Use custo de R$ 40 e preço de R$ 60. Uma linha para cada.', 'markup'); await esp(1); };
BLOCOS[161] = async () => { await esp(1); await semSkill(); await marca('inicio');
  await pedir('Sou atendente da Loja Bella Moda, fictícia. Escreva a mensagem de ausência do WhatsApp Business. Horário: segunda a sábado, das 9h às 19h. Tom simpático, até 3 linhas. Diga quando respondemos e convide a ver o catálogo.', 'ausencia'); await esp(1);
  await pedir('Agora a mensagem de saudação, em até 2 linhas, perguntando como posso ajudar.', 'saudacao'); await esp(1);
  await pedir('Crie 3 respostas rápidas, de uma linha, para: tamanhos, troca e formas de pagamento. Deixe entre colchetes o que eu ainda não informei.', 'rapidas'); await esp(1); };
BLOCOS[162] = async () => { await esp(1); await semSkill(); await marca('inicio');
  await pedir('Crie o roteiro de atendimento para encomenda de bolo da Padaria Pão do Bairro, fictícia. Use só estes dados: prazo mínimo de 48 horas e sinal de 50% por Pix. Seis etapas numeradas, com uma frase curta em cada: saudação, entender, informar, confirmar, cobrar e encerrar.', 'roteiro'); await esp(1);
  await pedir('Liste 3 situações em que o atendente deve chamar um responsável antes de responder. Uma linha cada.', 'excecoes'); await esp(1);
  await pedir('Faça o papel do cliente: peça um bolo para amanhã, em uma frase. Depois escreva a resposta do atendente, seguindo o roteiro.', 'teste'); await esp(1); };
BLOCOS[163] = async () => { await esp(1); await semSkill(); await marca('inicio');
  await pedir('A equipe da Loja Bella Moda, fictícia, recebeu: "Sou do banco. Seu cadastro vence hoje. Me passe o código que chegou por SMS." Liste 3 sinais de golpe, uma linha cada.', 'sinais'); await esp(1);
  await pedir('Crie um protocolo de 4 passos para a equipe quando alguém pedir Pix ou código com urgência, mesmo com a voz do chefe. Uma linha cada.', 'protocolo'); await esp(1);
  await pedir('Escreva um comunicado aos clientes, em até 4 linhas e tom tranquilo, com nossos canais oficiais: [WHATSAPP] e [INSTAGRAM].', 'aviso'); await esp(1); };
