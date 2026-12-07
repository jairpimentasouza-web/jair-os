// Testes do gerador de Pix (BR Code). Rodar: node profgestor/tests/pix.test.js
const assert = require('node:assert/strict');
const P = require('../public/src/pix.js');

// Exemplo oficial do Manual de Padrões para Iniciação do Pix (BCB): CRC esperado 1D3D
assert.equal(P.crc16('00020126580014br.gov.bcb.pix0136123e4567-e12b-12d1-a456-4266554400005204000053039865802BR5913Fulano de Tal6008BRASILIA62070503***6304'), '1D3D');

assert.deepEqual(P.chave('123.456.789-09'), { tipo: 'CPF', valor: '12345678909' });
assert.deepEqual(P.chave('(21) 99876-5432'), { tipo: 'telefone', valor: '+5521998765432' });
assert.deepEqual(P.chave('+5521998765432'), { tipo: 'telefone', valor: '+5521998765432' });
assert.deepEqual(P.chave('Prof@Exemplo.com'), { tipo: 'e-mail', valor: 'prof@exemplo.com' });
assert.deepEqual(P.chave('12.345.678/0001-95'), { tipo: 'CNPJ', valor: '12345678000195' });

const p = P.payload({ chave: 'prof@exemplo.com', nome: 'José da Silva', cidade: 'Niterói', valor: 270, txid: 'AULA-2026/12', descricao: 'Aulas Larissa' });
assert.ok(p.startsWith('000201'));
assert.ok(p.includes('5406270.00'), 'valor com duas casas');
assert.ok(p.includes('5913JOSE DA SILVA'), 'nome sem acento e em maiúsculas');
assert.ok(p.includes('6007NITEROI'));
assert.ok(p.includes('62140510AULA202612'), 'txid só alfanumérico');
assert.equal(P.crc16(p.slice(0, -4)), p.slice(-4), 'CRC confere');
assert.throws(() => P.payload({ chave: '', valor: 10 }));
console.log('pix.test.js: ok');
