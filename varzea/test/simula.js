// Joga carreiras inteiras sem interface: node test/simula.js [temporadas] [clube]
const run = require('./run.js')(['data.js', 'europa.js', 'selecoes.js', 'core.js', 'match.js', 'events.js', 'game.js']);
const T = +(process.argv[2] || 4), C = process.argv[3] || 'Realengo FC';
console.log(run(`
criaMundo(); W.tec = novoTecnico('Teste', 'professor'); assume(W.clubes.find(c => c.n === ${JSON.stringify(C)}).id, true); montaTemporada(); W.prof = 1; const SEL = ${JSON.stringify(process.argv[4] || '')}; let js = 0; if (SEL) assumeSel(selDe(SEL).id);
const out = []; let tj = 0, g = 0, erros = [];
for (let t = 0; t < ${T}; t++) {
  let n = 0, a; const c0 = W.caixa;
  while ((a = avanca()).t !== 'fim') {
    if (++n > 400) throw Error('travou ' + a.t);
    if (a.t === 'evento') { respondeEvento(W.pendEv.k ? 1 : 0); continue; }
    if (a.t === 'demitido') { W.demitido = 0; const l = convite(true); out.push('DEMITIDO de ' + meu().n); largaClube(); assume(l[0].id); continue; }
    trocaCtx(minha(a.m.h) && clube(a.m.h).div.sel || clube(a.m.a).div.sel); if (W.noSel) { js++; const adv = clube(a.m.h === W.meu ? a.m.a : a.m.h); if (adv.el.length < 18) convoca(adv); if (meu().el.length < 16) erros.push('lista curta'); } emergencia(); if (!W.noSel) elenco(meu()).filter(p => p.ct < 4).forEach(p => renova(p.i, salPedido(p) * 1.1, 104)); if (n % 3 === 0) { Object.assign(W.tec.tat, melhorXI(meu(), W.tec.tat.slots)); }
    rodada(a.m); const P = new Partida(a.m, { auto: 1, publico: publico(a.m) }); P.ateOFim(); if (precisaPen(a.m, ...P.pl)) P.pen = penAuto(); if (!(P.publico >= 0) || !W.tec.rel || Object.values(W.tec.rel).some(v => !(v >= 0))) erros.push('número inválido'); encerra(P); trocaCtx(0); tj++; g += P.pl[0] + P.pl[1];
    if (!meu().el.every(i => W.jog[i])) erros.push('jogador fantasma');
  }
  const nm = meu().n, dv = DIV_N(meu()).n, rs = [W.tec.rel.diretoria, W.tec.rel.torcida, W.tec.rel.elenco].map(Math.round), fin = JSON.stringify(Object.fromEntries(Object.entries(W.fin).map(([k, v]) => [k, Math.round(v)])));
  const pend = W.comps.filter(c => !c.fim).map(c => c.id); if (pend.length) erros.push('sem fim ' + pend); const cp = {}; CAL.forEach((l, s) => { cp[s] = {}; (l || []).forEach(m => [m.h, m.a].forEach(i => cp[s][i] = (cp[s][i] || 0) + 1)); if (Object.entries(cp[s]).some(([i, x]) => x > 1 && clube(+i).div.eu)) erros.push('choque ' + s); }); const cu = ['UCL', 'UEL', 'UEC'].map(k => { const c = compDe(k); if (c.et[0].g[0].length !== 36 || new Set(c.et[0].g[0]).size !== 36) erros.push(k + ' participantes'); const h = {}; c.et[0].j.forEach(m => h[m.h] = (h[m.h] || 0) + 1); if (Object.values(h).some(x => x !== (k === 'UEC' ? 3 : 4))) erros.push(k + ' mando'); if (new Set(c.et[0].j.map(m => [m.h, m.a].sort().join())).size !== c.et[0].j.length) erros.push(k + ' repetido'); return clube(c.fim.camp).n; }).concat(clube(compDe('MUN').fim.camp).n, Object.keys(LIGAS).map(p => clube(compDe(p + 1).fim.camp).n)); const tr = W.comps.filter(c => c.torneio).map(c => c.n + ' ' + c.et[0].g.flat().length + ': ' + clube(c.fim.camp).n + ' x ' + clube(c.fim.vice).n + ' (' + c.et.map(e => e.j.length) + ') art ' + (artSel(c)[0] || {}).n + ' ' + (artSel(c)[0] || {}).g + 'g'); if (W.sel != null) tr.push(clube(W.sel).n + ' jogos ' + js + ' conf ' + Math.round(W.selT.rel.diretoria)); js = 0; const r = fimTemporada(); cu.push(...tr); for (const [k, q] of Object.entries({ BRA: 20, BRB: 20, BRC: 24, BRD: 96, RJ1: 12, RJ2: 12, RJ3: 12, RJ4: 10, RJ5: 12, AM1: 12, AM2: 12, ENG1: 20, ENG2: 24, ESP1: 20, ESP2: 22, ITA1: 20, ITA2: 20, ALE1: 18, ALE2: 18, FRA1: 18, FRA2: 18, POR1: 18, POR2: 18 })) { const x = W.clubes.filter(c => c.div.br === k || c.div.rj === k || c.div.eu === k).length; if (x !== q) erros.push(r.ano + ' ' + k + '=' + x); }
  out.push([r.ano, nm, dv, 'pos', r.pos, '->', r.para, 'caixa', Math.round(c0), Math.round(W.caixa), 'força', forcaClube(meu()).toFixed(1), 'rep', W.tec.rep.toFixed(0), 'nv', W.tec.nivel, rs, 'ouro', r.pr.bra.ouro && r.pr.bra.ouro.n + ' ' + r.pr.bra.art.g + 'g'].join(' ') + '\\n   ' + fin + '\\n   ' + cu.join(', '));
}
out.push('jogos ' + tj + ' gols/jogo ' + (g / tj).toFixed(2) + ' save KB ' + Math.round(texto().length / 1024) + ' jogadores ' + Object.keys(W.jog).length + ' erros ' + JSON.stringify(erros));
const s = texto(); carrega(s); if (texto() !== s) out.push('SAVE DIFERENTE'); out.join('\\n')`));
