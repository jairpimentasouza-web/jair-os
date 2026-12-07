/* Pix "copia e cola" estático (BR Code / EMV-MPM, Manual de Padrões para Iniciação do Pix — BCB).
   Gera o payload localmente a partir da chave do professor; não depende de servidor nem de PSP. */
(function (root) {
  'use strict';

  function tlv(id, value) {
    const v = String(value);
    return id + String(v.length).padStart(2, '0') + v;
  }

  // CRC16-CCITT (polinômio 0x1021, valor inicial 0xFFFF) sobre os bytes UTF-8 do payload
  function crc16(str) {
    let crc = 0xffff;
    const bytes = new TextEncoder().encode(str);
    for (const b of bytes) {
      crc ^= b << 8;
      for (let i = 0; i < 8; i++) {
        crc = crc & 0x8000 ? (crc << 1) ^ 0x1021 : crc << 1;
        crc &= 0xffff;
      }
    }
    return crc.toString(16).toUpperCase().padStart(4, '0');
  }

  // Campos de nome/cidade: sem acentos e só caracteres seguros
  function texto(valor, max) {
    return String(valor || '')
      .normalize('NFD').replace(/[̀-ͯ]/g, '')
      .replace(/[^A-Za-z0-9 .,\-]/g, '')
      .replace(/\s+/g, ' ').trim().toUpperCase().slice(0, max);
  }

  // Identifica e normaliza a chave: e-mail, aleatória (EVP), telefone (+55...), CNPJ ou CPF
  function chave(raw) {
    const k = String(raw || '').trim();
    if (!k) return { tipo: '', valor: '' };
    if (/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(k)) return { tipo: 'e-mail', valor: k.toLowerCase() };
    if (/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(k)) return { tipo: 'aleatória', valor: k.toLowerCase() };
    const d = k.replace(/\D/g, '');
    if (k.startsWith('+')) return { tipo: 'telefone', valor: '+' + d };
    if (d.length === 14) return { tipo: 'CNPJ', valor: d };
    if (d.length === 11 && /^\(?\d{2}\)?\s?9/.test(k) && !/^\d{3}\.\d{3}\.\d{3}-\d{2}$/.test(k)) {
      // "(21) 99999-8888" ou "21 99999-8888": telefone celular; CPF formatado tem pontos
      if (/[()\s]/.test(k) || /^\d{2}9\d{4}-?\d{4}$/.test(k.replace(/\s/g, ''))) return { tipo: 'telefone', valor: '+55' + d };
    }
    if (d.length === 11) return { tipo: 'CPF', valor: d };
    if (d.length === 13 && d.startsWith('55')) return { tipo: 'telefone', valor: '+' + d };
    return { tipo: 'desconhecida', valor: k };
  }

  function payload({ chave: rawChave, nome, cidade, valor, txid, descricao }) {
    const key = chave(rawChave);
    if (!key.valor) throw new Error('Chave Pix não configurada.');
    let gui = tlv('00', 'br.gov.bcb.pix') + tlv('01', key.valor);
    const desc = texto(descricao, 40);
    if (desc && (gui.length + 4 + desc.length) <= 99) gui += tlv('02', desc);
    const id = String(txid || '').replace(/[^A-Za-z0-9]/g, '').slice(0, 25) || '***';
    const amount = Number(valor || 0);
    let p = tlv('00', '01') + tlv('26', gui) + tlv('52', '0000') + tlv('53', '986');
    if (amount > 0) p += tlv('54', amount.toFixed(2));
    p += tlv('58', 'BR') + tlv('59', texto(nome, 25) || 'RECEBEDOR') + tlv('60', texto(cidade, 15) || 'BRASIL') + tlv('62', tlv('05', id));
    p += '6304';
    return p + crc16(p);
  }

  const api = { payload, crc16, chave, tlv };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  root.PixBR = api;
})(typeof window !== 'undefined' ? window : globalThis);
