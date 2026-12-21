/* Caderninho — lógica central (sem interface).
   Funções puras: dinheiro, datas, saldo, quem cobrar, Pix copia-e-cola,
   extrato compartilhável e mensagem de WhatsApp.
   Funciona no navegador (window.Core) e no Node (require) para os testes. */
(function (root) {
  'use strict';

  /* ---------- dinheiro (sempre em centavos inteiros) ---------- */
  function parseCents(txt) {
    if (typeof txt === 'number') return Math.round(txt * 100);
    var s = String(txt || '').replace(/[^\d,.-]/g, '').trim();
    if (!s) return NaN;
    // "1.234,56" -> 1234.56 ; "12,5" -> 12.5 ; "12.50" -> 12.50
    if (s.indexOf(',') >= 0) s = s.replace(/\./g, '').replace(',', '.');
    else if (/\.\d{3}$/.test(s)) s = s.replace(/\./g, '');
    var n = Number(s);
    return isFinite(n) ? Math.round(n * 100) : NaN;
  }
  var brl = typeof Intl !== 'undefined'
    ? new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }) : null;
  function fmt(cents) {
    var v = (cents || 0) / 100;
    return brl ? brl.format(v).replace(/\u00a0/g, ' ') : 'R$ ' + v.toFixed(2).replace('.', ',');
  }

  /* ---------- datas locais (AAAA-MM-DD, nunca UTC) ---------- */
  function pad(n) { return (n < 10 ? '0' : '') + n; }
  function ymd(d) { return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()); }
  function parseYmd(s) { var p = String(s).split('-'); return new Date(+p[0], +p[1] - 1, +p[2]); }
  function daysBetween(a, b) { // b - a, em dias, com strings AAAA-MM-DD
    return Math.round((parseYmd(b) - parseYmd(a)) / 864e5);
  }
  function dataCurta(s) { var p = String(s).split('-'); return p[2] + '/' + p[1]; }

  /* ---------- saldo ---------- */
  // lançamento: {tipo:'f'|'p', cents, data:'AAAA-MM-DD', desc}
  function saldo(lancs) {
    return lancs.reduce(function (t, l) { return t + (l.tipo === 'f' ? l.cents : -l.cents); }, 0);
  }
  // lançamentos desde a última vez que a conta zerou (o que interessa no extrato)
  function emAberto(lancs) {
    var ord = lancs.slice().sort(function (a, b) {
      return a.data < b.data ? -1 : a.data > b.data ? 1 : (a.ts || 0) - (b.ts || 0);
    });
    var t = 0, ini = 0;
    ord.forEach(function (l, i) { t += l.tipo === 'f' ? l.cents : -l.cents; if (t <= 0) ini = i + 1; });
    return ord.slice(ini);
  }

  /* ---------- quem cobrar hoje ----------
     dia: {t:'mes', d:5} | {t:'quinzena'} (dias 5 e 20) | {t:'sexta'} | {t:'nenhum'}
     Regras de respeito ao cliente: nunca dois lembretes em menos de 3 dias,
     e só depois do dia em que o dinheiro costuma entrar. */
  var INTERVALO_MIN = 3;
  function ultimoDiaDePagamento(dia, hoje) {
    var d = parseYmd(hoje), y = d.getFullYear(), m = d.getMonth();
    function noMes(yy, mm, dd) { // ajusta dia 31 em mês curto
      var fim = new Date(yy, mm + 1, 0).getDate();
      return ymd(new Date(yy, mm, Math.min(dd, fim)));
    }
    if (!dia || dia.t === 'nenhum') return null;
    if (dia.t === 'mes') {
      var c = noMes(y, m, dia.d);
      return c <= hoje ? c : noMes(y, m - 1, dia.d);
    }
    if (dia.t === 'quinzena') {
      var c20 = noMes(y, m, 20), c5 = noMes(y, m, 5);
      return c20 <= hoje ? c20 : c5 <= hoje ? c5 : noMes(y, m - 1, 20);
    }
    if (dia.t === 'sexta') {
      var back = (d.getDay() - 5 + 7) % 7;
      return ymd(new Date(y, m, d.getDate() - back));
    }
    return null;
  }
  function motivoCobrar(cliente, lancs, hoje) {
    var s = saldo(lancs);
    if (s <= 0) return null;
    var ult = cliente.cobradoEm;
    if (ult && daysBetween(ult, hoje) < INTERVALO_MIN) return null;
    var pg = ultimoDiaDePagamento(cliente.dia, hoje);
    if (pg) {
      if (ult && ult >= pg) return null;
      var abertos = emAberto(lancs);
      if (abertos.length && abertos[0].data > pg) return null; // a dívida é posterior ao dia de pagamento
      return 'dia de pagamento: ' + dataCurta(pg);
    }
    var ref = ult || (emAberto(lancs)[0] || {}).data;
    if (ref && daysBetween(ref, hoje) >= 7) return ult ? 'última cobrança há ' + daysBetween(ult, hoje) + ' dias' : 'fiado há ' + daysBetween(ref, hoje) + ' dias';
    return null;
  }

  /* ---------- Pix copia-e-cola (BR Code estático, padrão do Banco Central) ---------- */
  function semAcento(s) {
    return String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '')
      .replace(/[^A-Za-z0-9 .,\-@+]/g, '').trim();
  }
  function tlv(id, v) { return id + pad2(v.length) + v; }
  function pad2(n) { return n < 10 ? '0' + n : String(n); }
  function crc16(str) { // CRC-16/CCITT-FALSE
    var c = 0xFFFF;
    for (var i = 0; i < str.length; i++) {
      c ^= str.charCodeAt(i) << 8;
      for (var j = 0; j < 8; j++) { c = (c & 0x8000) ? ((c << 1) ^ 0x1021) : (c << 1); c &= 0xFFFF; }
    }
    return ('000' + c.toString(16).toUpperCase()).slice(-4);
  }
  function normalizarChave(chave, tipo) {
    var k = String(chave || '').trim(), dig = k.replace(/\D/g, '');
    if (tipo === 'cpf' || tipo === 'cnpj') return dig;
    if (tipo === 'tel') {
      if (dig.length === 10 || dig.length === 11) return '+55' + dig;
      if ((dig.length === 12 || dig.length === 13) && dig.indexOf('55') === 0) return '+' + dig;
      return '+' + dig;
    }
    return k.toLowerCase();
  }
  function validarChave(chave, tipo) {
    var k = normalizarChave(chave, tipo);
    if (tipo === 'cpf') return k.length === 11;
    if (tipo === 'cnpj') return k.length === 14;
    if (tipo === 'tel') return /^\+55\d{10,11}$/.test(k);
    if (tipo === 'email') return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(k) && k.length <= 77;
    if (tipo === 'aleatoria') return /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/.test(k);
    return false;
  }
  // cfg: {chave, tipo, nome, cidade}
  function pixCopiaECola(cfg, cents, txid) {
    var nome = semAcento(cfg.nome).slice(0, 25).trim() || 'Recebedor';
    var cidade = semAcento(cfg.cidade).slice(0, 15).trim() || 'Rio de Janeiro';
    var tx = String(txid || '***').replace(/[^A-Za-z0-9]/g, '').slice(0, 25) || '***';
    var p = tlv('00', '01') + tlv('01', '11') +
      tlv('26', tlv('00', 'br.gov.bcb.pix') + tlv('01', normalizarChave(cfg.chave, cfg.tipo))) +
      tlv('52', '0000') + tlv('53', '986') +
      (cents > 0 ? tlv('54', (cents / 100).toFixed(2)) : '') +
      tlv('58', 'BR') + tlv('59', nome) + tlv('60', cidade) +
      tlv('62', tlv('05', tx)) + '6304';
    return p + crc16(p);
  }

  /* ---------- extrato compartilhável ----------
     Os dados vão no próprio link (depois do #), não passam por servidor nenhum. */
  function b64urlEncode(str) {
    var bytes = typeof TextEncoder !== 'undefined' ? new TextEncoder().encode(str) : Buffer.from(str, 'utf8');
    var bin = ''; for (var i = 0; i < bytes.length; i++) bin += String.fromCharCode(bytes[i]);
    var b = typeof btoa !== 'undefined' ? btoa(bin) : Buffer.from(bin, 'binary').toString('base64');
    return b.replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  }
  function b64urlDecode(s) {
    var b = s.replace(/-/g, '+').replace(/_/g, '/'); while (b.length % 4) b += '=';
    var bin = typeof atob !== 'undefined' ? atob(b) : Buffer.from(b, 'base64').toString('binary');
    var bytes = new Uint8Array(bin.length); for (var i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
    return typeof TextDecoder !== 'undefined' ? new TextDecoder().decode(bytes) : Buffer.from(bytes).toString('utf8');
  }
  var MAX_ITENS = 15;
  function montarExtrato(cfg, cliente, lancs, hoje) {
    var ab = emAberto(lancs), cortados = Math.max(0, ab.length - MAX_ITENS);
    return {
      v: 1, n: cfg.negocio || '', c: cliente.nome, h: hoje, s: saldo(lancs), x: cortados,
      i: ab.slice(cortados).map(function (l) { return [l.data, l.tipo, l.cents, l.desc || '']; }),
      p: cfg.chave && validarChave(cfg.chave, cfg.tipo)
        ? { k: cfg.chave, t: cfg.tipo, r: cfg.nome || '', ci: cfg.cidade || '' } : null
    };
  }
  function codificarExtrato(ex) { return 'e' + b64urlEncode(JSON.stringify(ex)); }
  function decodificarExtrato(hash) {
    var h = String(hash || '').replace(/^#/, '');
    if (h.charAt(0) !== 'e' || h.length < 10) return null;
    try { var o = JSON.parse(b64urlDecode(h.slice(1))); return o && o.v === 1 ? o : null; } catch (e) { return null; }
  }

  /* ---------- WhatsApp ---------- */
  function foneWhats(fone) {
    var d = String(fone || '').replace(/\D/g, '');
    if (d.length === 10 || d.length === 11) return '55' + d;
    return d;
  }
  function mensagemCobranca(cfg, cliente, s, link) {
    var primeiro = String(cliente.nome || '').trim().split(/\s+/)[0] || '';
    var linhas = [
      'Oi, ' + primeiro + '! Tudo bem?',
      'Aqui é ' + (cfg.negocio ? 'do ' + cfg.negocio : 'da loja') + '. Passando só para lembrar do seu fiado: ' + fmt(s) + '.'
    ];
    if (link) linhas.push('', 'O extrato e o Pix para pagar estão aqui: ' + link);
    else if (cfg.chave) linhas.push('', 'Chave Pix: ' + cfg.chave + (cfg.nome ? ' (' + cfg.nome + ')' : ''));
    linhas.push('', 'Qualquer dúvida é só me chamar. Obrigado!');
    return linhas.join('\n');
  }
  function linkWhats(fone, texto) {
    var f = foneWhats(fone);
    return 'https://wa.me/' + f + '?text=' + encodeURIComponent(texto);
  }

  var Core = {
    parseCents: parseCents, fmt: fmt, ymd: ymd, parseYmd: parseYmd, daysBetween: daysBetween, dataCurta: dataCurta,
    saldo: saldo, emAberto: emAberto, ultimoDiaDePagamento: ultimoDiaDePagamento, motivoCobrar: motivoCobrar,
    INTERVALO_MIN: INTERVALO_MIN, crc16: crc16, normalizarChave: normalizarChave, validarChave: validarChave,
    pixCopiaECola: pixCopiaECola, montarExtrato: montarExtrato, codificarExtrato: codificarExtrato,
    decodificarExtrato: decodificarExtrato, foneWhats: foneWhats, mensagemCobranca: mensagemCobranca,
    linkWhats: linkWhats, MAX_ITENS: MAX_ITENS
  };
  if (typeof module !== 'undefined' && module.exports) module.exports = Core;
  else root.Core = Core;
})(typeof globalThis !== 'undefined' ? globalThis : this);
