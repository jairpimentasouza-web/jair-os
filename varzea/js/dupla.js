/* Dois técnicos no mesmo jogo, um de cada vez no mesmo aparelho.
   Os campos de W listados em CTX são de quem está no comando; os do outro técnico ficam guardados em W.outro.
   passa() troca os dois de lugar, e o resto do mundo (clubes, jogadores, competições) é um só. */
const CTX = ['meu', 'tec', 'caixa', 'fin', 'finAnt', 'base', 'obra', 'prop', 'vit', 'obj', 'prof', 'jogou', 'arrec', 'promessa', 'ultEv', 'pendEv', 'demitido', 'festa', 'news', 'sel', 'selT', 'selSusp', 'selVit', 'selP', 'noSel', 'clu', 'veto1', 'pronto', 'com', 'cat', 'cla'];
let SEG = false; // verdadeiro na segunda passada de cada(): o que é do mundo só roda na primeira
function guarda() { const n = {}; for (const k of CTX) if (W[k] !== undefined) { n[k] = W[k]; delete W[k]; } return n; }
function passa() { const o = W.outro; if (!o) return; const n = guarda(); Object.assign(W, o); W.outro = n; }
function cada(f) { f(); if (!W.outro) return; passa(); SEG = true; try { f(); } finally { SEG = false; passa(); } }
/* procura quem atende à condição e deixa essa pessoa no comando */
function acha(f) { if (f()) return true; if (!W.outro) return false; passa(); if (f()) return true; passa(); return false; }
const doOutro = i => { const o = W.outro; return !!o && (i === o.meu || o.sel != null && i === o.sel || !!o.noSel && i === o.clu); };
const humano = i => minha(i) || doOutro(i);
const tecDe = i => i === W.meu ? W.tec : W.outro && i === W.outro.meu ? W.outro.tec : null;
const profDe = i => i === W.meu ? W.prof : W.outro && i === W.outro.meu ? W.outro.prof : 1;

/* ---------- entrar e sair ---------- */
function preparaTec(t, niv) { W.tec = t; t.lic = NIVEIS[niv].lic; t.rep = clamp(5 + niv * 7, 5, 70); t.din = nice(800 * (1 + niv * niv)); W.prof = niv >= 2 ? 1 : 0; }
function entraTec(t, id, niv) {
  trocaCtx(0); if (t.n === W.tec.n) t.n += ' 2'; W.outro = guarda(); W.meu = -1; W.news = []; W.fin = {}; preparaTec(t, niv); assume(id, true); completa(); passa(); W.pronto = W.outro.pronto = 0; noticia(`${t.n} chegou: agora são dois técnicos. O clube do outro lado é o ${clube(id).n}.`, 'bom');
}
function saiTec() { trocaCtx(0); if (W.sel != null) deixaSel(); largaClube(); passa(); delete W.outro; W.pronto = 0; W.prop = W.prop.filter(x => !x.hum); }
/* quando alguém assume um clube ou seleção, somem propostas e convites que contavam com ele */
function limpaVaga(id) { const o = W.outro; if (!o) return; if (o.prop) o.prop = o.prop.filter(x => x.c !== id); if (o.pendEv && o.pendEv.c === id) o.pendEv = null; }

/* ---------- negócios entre os dois ---------- */
function propHum(p, x, t) { const c = W.meu; passa(); W.prop = W.prop.filter(q => !(q.hum && q.p === p.i)); W.prop.push({ p: p.i, c, sem: 1, hum: 1, ...x }); W.pronto = 0; noticia(t, 'prop'); passa(); return [1, `Proposta enviada. ${W.outro.tec.n} responde quando você passar a vez.`]; }
function aceitaHum(k) {
  const x = W.prop[k], p = W.jog[x.p], o = W.outro, tira = t => { W.prop.splice(k, 1); return t; };
  if (!o || o.meu !== x.c || !p || p.clube !== W.meu || p.emp) return tira('Essa proposta não vale mais.'); const b = clube(x.c);
  if (o.caixa < x.v) return tira(`O ${b.n} não tem mais dinheiro para isso.`); if (b.el.length >= 34) return `O elenco do ${b.n} está cheio.`; if (meu().el.length <= 16) return 'Elenco curto demais: mantenha pelo menos 16 jogadores.';
  if (x.emp) { if (emprestados().length >= MAXEMP) return `O limite é de ${MAXEMP} jogadores emprestados.`; if (elenco(b).filter(q => q.emp).length >= MAXREC) return `O ${b.n} já tem ${MAXREC} emprestados.`; }
  const cat = x.emp ? 'Empréstimos' : 'jogadores', e = x.emp && fichaEmp(p, x.s, x.op); if (x.v) caixa(x.v, x.emp ? cat : 'Venda de ' + cat); if (!x.emp && forca(p) > meu().s + 3) rel('torcida', -5);
  W.prop = W.prop.filter(q => q.p !== p.i); moveJog(p, b); p.susp = 0; p.mo = 80; if (e) { p.emp = e; p.ct = Math.max(p.ct, semRest() + 2); } else { p.sal = x.sal; p.ct = x.ct; }
  const de = meu().n; passa(); if (x.v) caixa(-x.v, x.emp ? cat : 'Compra de ' + cat); W.tec.entrosa = clamp(W.tec.entrosa - 2, 0, 100); noticia(`${p.n} (${p.p}, ${forca(p)}) ${x.emp ? 'chega emprestado pelo' : 'é reforço e vem do'} ${de}.`, 'bom'); completa(); passa();
  return x.emp ? `${p.n} emprestado ao ${b.n} até o fim do ano.` : `${p.n} vendido ao ${b.n} por ${din(x.v)}.${negocioR(p, b.id)}`;
}
function recusaHum(x) { const p = W.jog[x.p], n = W.tec.n; passa(); noticia(`${n} recusou a proposta por ${p.n}.`, 'ruim'); passa(); }

/* ---------- jogo entre os dois ---------- */
/* fecha a partida; quando os dois estão em campo, cada um recebe a sua parte */
function encerraJogo(P) {
  const r = encerra(P); if (!P.duelo) return r;
  const m = P.m, renda = m.renda, v = P.pen ? +(P.pen[1] > P.pen[0]) : P.pl[0] === P.pl[1] ? -1 : +(P.pl[1] > P.pl[0]); (W.duelos = W.duelos || []).push({ a: W.ano, c: m.c === 'AMI' || m.c === 'AMS' ? 'Amistoso' : compDe(m.c).n, h: clube(m.h).n, f: clube(m.a).n, gh: m.gh, ga: m.ga, v: v < 0 ? '' : P.s[v].tec.n });
  P.u = 1 - P.u; passa(); encerra(P, true); passa(); P.u = 1 - P.u; if (renda !== undefined) m.renda = renda; return r;
}
