// Joga carreiras inteiras sem interface: node test/simula.js [temporadas] [clube]
const run = require('./run.js')(['data.js', 'core.js', 'match.js', 'events.js', 'game.js']);
const T = +(process.argv[2] || 4), C = process.argv[3] || 'Realengo FC';
console.log(run(`
criaMundo(); W.tec = novoTecnico('Teste', 'professor'); assume(W.clubes.find(c => c.n === ${JSON.stringify(C)}).id, true); montaTemporada(); W.prof = 1;
const out = []; let tj = 0, g = 0, erros = [];
for (let t = 0; t < ${T}; t++) {
  let n = 0, a; const c0 = W.caixa;
  while ((a = avanca()).t !== 'fim') {
    if (++n > 400) throw Error('travou ' + a.t);
    if (a.t === 'evento') { respondeEvento(W.pendEv.k ? 1 : 0); continue; }
    if (a.t === 'demitido') { W.demitido = 0; const l = convite(true); out.push('DEMITIDO de ' + meu().n); largaClube(); assume(l[0].id); continue; }
    emergencia(); elenco(meu()).filter(p => p.ct < 4).forEach(p => renova(p.i, salPedido(p) * 1.1, 104)); if (n % 3 === 0) { Object.assign(W.tec.tat, melhorXI(meu(), W.tec.tat.slots)); }
    rodada(a.m); const P = new Partida(a.m, { auto: 1, publico: publico(a.m) }); P.ateOFim(); if (precisaPen(a.m, ...P.pl)) P.pen = penAuto(); encerra(P); tj++; g += P.pl[0] + P.pl[1];
    if (!meu().el.every(i => W.jog[i])) erros.push('jogador fantasma');
  }
  const nm = meu().n, dv = DIV_N(meu()).n, rs = [W.tec.rel.diretoria, W.tec.rel.torcida, W.tec.rel.elenco].map(Math.round), fin = JSON.stringify(Object.fromEntries(Object.entries(W.fin).map(([k, v]) => [k, Math.round(v)])));
  const r = fimTemporada(); for (const [k, q] of Object.entries({ BRA: 20, BRB: 20, BRC: 24, BRD: 96, RJ1: 12, RJ2: 12, RJ3: 12, RJ4: 10, RJ5: 12, AM1: 12, AM2: 12 })) { const x = W.clubes.filter(c => c.div.br === k || c.div.rj === k).length; if (x !== q) erros.push(r.ano + ' ' + k + '=' + x); }
  out.push([r.ano, nm, dv, 'pos', r.pos, '->', r.para, 'caixa', Math.round(c0), Math.round(W.caixa), 'força', forcaClube(meu()).toFixed(1), 'rep', W.tec.rep.toFixed(0), 'nv', W.tec.nivel, rs, 'ouro', r.pr.bra.ouro && r.pr.bra.ouro.n + ' ' + r.pr.bra.art.g + 'g'].join(' ') + '\\n   ' + fin);
}
out.push('jogos ' + tj + ' gols/jogo ' + (g / tj).toFixed(2) + ' save KB ' + Math.round(texto().length / 1024) + ' jogadores ' + Object.keys(W.jog).length + ' erros ' + JSON.stringify(erros));
const s = texto(); carrega(s); if (texto() !== s) out.push('SAVE DIFERENTE'); out.join('\\n')`));
