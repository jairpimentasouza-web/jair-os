// Testes da lógica central. Rodar: node --test fiado/test/
const test = require('node:test');
const assert = require('node:assert/strict');
const C = require('../core.js');

test('CRC16 CCITT-FALSE: valor de verificação padrão', () => {
  assert.equal(C.crc16('123456789'), '29B1');
});

test('Pix: reproduz o exemplo do manual do Banco Central', () => {
  const esperado = '00020126580014br.gov.bcb.pix0136123e4567-e12b-12d1-a456-4266554400005204000053039865802BR5913Fulano de Tal6008BRASILIA62070503***63041D3D';
  // o CRC do exemplo oficial bate com o nosso cálculo
  assert.equal(C.crc16(esperado.slice(0, -4)), '1D3D');
  // nosso código só acrescenta o campo opcional 01=11 (QR estático); o resto é idêntico
  const p = C.pixCopiaECola({ chave: '123e4567-e12b-12d1-a456-426655440000', tipo: 'aleatoria', nome: 'Fulano de Tal', cidade: 'BRASILIA' }, 0);
  assert.equal(p.replace('010211', '').slice(0, -4), esperado.slice(0, -4));
  assert.equal(p.slice(-4), C.crc16(p.slice(0, -4)));
});

test('Pix: valor, acentos, limites de tamanho e CRC coerente', () => {
  const p = C.pixCopiaECola({ chave: '(21) 99999-0000', tipo: 'tel', nome: 'Mercearia São João da Penha Circular', cidade: 'São João de Meriti' }, 1250);
  assert.match(p, /0114\+5521999990000/);
  assert.match(p, /540512\.50/);
  assert.match(p, /5925Mercearia Sao Joao da Pen/);   // 25 caracteres, sem acento
  assert.match(p, /6015Sao Joao de Mer/);             // 15 caracteres
  assert.equal(p.slice(-4), C.crc16(p.slice(0, -4)));
});

test('chaves Pix: normalização e validação', () => {
  assert.equal(C.normalizarChave('123.456.789-09', 'cpf'), '12345678909');
  assert.ok(C.validarChave('123.456.789-09', 'cpf'));
  assert.ok(!C.validarChave('123', 'cpf'));
  assert.equal(C.normalizarChave('21 98888-7777', 'tel'), '+5521988887777');
  assert.ok(C.validarChave('Loja@Exemplo.com', 'email'));
  assert.equal(C.normalizarChave('Loja@Exemplo.com', 'email'), 'loja@exemplo.com');
});

test('dinheiro: leitura de valores digitados', () => {
  assert.equal(C.parseCents('12'), 1200);
  assert.equal(C.parseCents('12,5'), 1250);
  assert.equal(C.parseCents('12.50'), 1250);
  assert.equal(C.parseCents('R$ 1.234,56'), 123456);
  assert.equal(C.parseCents('1.500'), 150000);
  assert.ok(Number.isNaN(C.parseCents('')));
  assert.equal(C.fmt(123456), 'R$ 1.234,56');
});

const L = (data, tipo, cents, ts = 0) => ({ data, tipo, cents, ts });

test('saldo e lançamentos em aberto', () => {
  const ls = [L('2026-12-01', 'f', 1000), L('2026-12-02', 'p', 1000), L('2026-12-10', 'f', 500), L('2026-12-12', 'f', 700)];
  assert.equal(C.saldo(ls), 1200);
  assert.deepEqual(C.emAberto(ls).map(l => l.data), ['2026-12-10', '2026-12-12']);
});

test('dia de pagamento: mês, quinzena, sexta e mês curto', () => {
  assert.equal(C.ultimoDiaDePagamento({ t: 'mes', d: 5 }, '2026-12-21'), '2026-12-05');
  assert.equal(C.ultimoDiaDePagamento({ t: 'mes', d: 25 }, '2026-12-21'), '2026-11-25');
  assert.equal(C.ultimoDiaDePagamento({ t: 'mes', d: 31 }, '2027-03-10'), '2027-02-28');
  assert.equal(C.ultimoDiaDePagamento({ t: 'quinzena' }, '2026-12-21'), '2026-12-20');
  assert.equal(C.ultimoDiaDePagamento({ t: 'quinzena' }, '2026-12-03'), '2026-11-20');
  assert.equal(C.ultimoDiaDePagamento({ t: 'sexta' }, '2026-12-21'), '2026-12-18'); // 21/12/2026 é segunda
  assert.equal(C.ultimoDiaDePagamento({ t: 'sexta' }, '2026-12-18'), '2026-12-18');
  assert.equal(C.ultimoDiaDePagamento({ t: 'nenhum' }, '2026-12-21'), null);
});

test('quem cobrar: respeita dia de pagamento e intervalo mínimo', () => {
  const ls = [L('2026-11-28', 'f', 3000)];
  const hoje = '2026-12-21';
  assert.ok(C.motivoCobrar({ dia: { t: 'mes', d: 5 } }, ls, hoje));
  assert.equal(C.motivoCobrar({ dia: { t: 'mes', d: 5 }, cobradoEm: '2026-12-06' }, ls, hoje), null); // já cobrou após o dia 5
  assert.equal(C.motivoCobrar({ dia: { t: 'quinzena' }, cobradoEm: '2026-12-19' }, ls, hoje), null); // menos de 3 dias
  assert.equal(C.motivoCobrar({ dia: { t: 'mes', d: 5 } }, [L('2026-12-10', 'f', 100)], hoje), null); // dívida depois do dia 5
  assert.equal(C.motivoCobrar({ dia: { t: 'mes', d: 5 } }, [L('2026-11-28', 'f', 100), L('2026-11-30', 'p', 100)], hoje), null); // quitado
  assert.ok(C.motivoCobrar({ dia: { t: 'nenhum' } }, [L('2026-12-10', 'f', 100)], hoje));
  assert.equal(C.motivoCobrar({ dia: { t: 'nenhum' } }, [L('2026-12-18', 'f', 100)], hoje), null);
});

test('extrato: ida e volta pelo link, com acentos', () => {
  const cfg = { negocio: 'Mercearia da Tia Cida', chave: 'tia@exemplo.com', tipo: 'email', nome: 'Aparecida', cidade: 'Rio de Janeiro' };
  const ls = [L('2026-12-10', 'f', 1250), L('2026-12-12', 'p', 250)];
  ls[0].desc = 'Pão, leite e café';
  const ex = C.montarExtrato(cfg, { nome: 'Josué Araújo' }, ls, '2026-12-21');
  const volta = C.decodificarExtrato('#' + C.codificarExtrato(ex));
  assert.equal(volta.c, 'Josué Araújo');
  assert.equal(volta.s, 1000);
  assert.equal(volta.i[0][3], 'Pão, leite e café');
  assert.equal(volta.p.k, 'tia@exemplo.com');
  assert.equal(C.decodificarExtrato('#caderno'), null);
  assert.equal(C.decodificarExtrato('#exyz-lixo-qualquer'), null);
});

test('WhatsApp: número com DDI e mensagem educada', () => {
  assert.equal(C.foneWhats('(21) 98888-7777'), '5521988887777');
  const msg = C.mensagemCobranca({ negocio: 'Bar do Zé' }, { nome: 'Carla Souza' }, 4590, 'https://x/#eabc');
  assert.match(msg, /^Oi, Carla!/);
  assert.match(msg, /R\$ 45,90/);
  assert.match(C.linkWhats('21988887777', msg), /^https:\/\/wa\.me\/5521988887777\?text=Oi%2C%20Carla/);
});
