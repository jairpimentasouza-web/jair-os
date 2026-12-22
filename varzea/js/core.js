/* Núcleo: utilidades, jogadores, clubes, competições e simulação rápida */
const R = Math.random;
const rnd = (a, b) => a + R() * (b - a), ri = (a, b) => Math.floor(rnd(a, b + 1));
const pick = a => a[Math.floor(R() * a.length)];
const gauss = (m = 0, s = 1) => m + s * Math.sqrt(-2 * Math.log(1 - R())) * Math.cos(6.283185 * R());
const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
const shuffle = a => { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(R() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
const sum = a => a.reduce((x, y) => x + y, 0);
const wpick = (arr, w) => { const ws = arr.map(w), t = sum(ws); let r = R() * t; for (let i = 0; i < arr.length; i++) { r -= ws[i]; if (r <= 0) return arr[i]; } return arr[arr.length - 1]; };
const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const din = v => { const s = v < 0 ? '−' : ''; v = Math.abs(v); return s + 'R$ ' + (v >= 1e6 ? (v / 1e6).toLocaleString('pt-BR', { maximumFractionDigits: v >= 1e8 ? 0 : 1 }) + ' mi' : v >= 1e4 ? Math.round(v / 1e3).toLocaleString('pt-BR') + ' mil' : Math.round(v).toLocaleString('pt-BR')); };
const nice = v => { if (v < 50) return Math.round(v); const m = 10 ** (Math.floor(Math.log10(v)) - 1); return Math.round(v / m) * m; };

let W = null; // mundo (tudo o que é salvo)

/* ---------- Jogadores ---------- */
const POS = ['GOL', 'LAT', 'ZAG', 'VOL', 'MEI', 'ATA'];
const POSN = { GOL: 'Goleiro', LAT: 'Lateral', ZAG: 'Zagueiro', VOL: 'Volante', MEI: 'Meia', ATA: 'Atacante' };
const HAB = ['Goleiro', 'Agilidade', 'Passe', 'Armação', 'Desarme', 'Finalização', 'Técnica'];
const PESO = { // peso de cada habilidade na força, por função
  GOL: [.78, .12, .05, 0, 0, 0, .05], LAT: [0, .28, .2, .07, .27, .04, .14], ZAG: [0, .18, .12, .02, .52, .03, .13],
  VOL: [0, .15, .24, .1, .33, .05, .13], MEI: [0, .13, .22, .32, .07, .1, .16], ATA: [0, .22, .08, .07, .02, .42, .19],
};
const CARS = ['Armação', 'Cabeceio', 'Cruzamento', 'Desarme', 'Drible', 'Finalização', 'Marcação', 'Passe', 'Resistência', 'Velocidade'];
const CARGOL = ['Colocação', 'Saída do gol', 'Reflexo', 'Defesa de pênalti'];
const CARPOS = {
  LAT: ['Cruzamento', 'Velocidade', 'Marcação', 'Resistência', 'Passe', 'Desarme'], ZAG: ['Cabeceio', 'Desarme', 'Marcação', 'Velocidade', 'Passe'],
  VOL: ['Desarme', 'Marcação', 'Passe', 'Resistência', 'Cabeceio', 'Armação'], MEI: ['Armação', 'Passe', 'Drible', 'Finalização', 'Velocidade', 'Resistência'],
  ATA: ['Finalização', 'Velocidade', 'Cabeceio', 'Drible', 'Cruzamento', 'Armação'],
};
const TROCA = { 'LAT>ZAG': .88, 'ZAG>LAT': .84, 'VOL>MEI': .93, 'MEI>VOL': .88, 'VOL>ZAG': .92, 'ZAG>VOL': .9, 'LAT>VOL': .88, 'VOL>LAT': .88, 'MEI>ATA': .92, 'ATA>MEI': .9, 'LAT>MEI': .88, 'MEI>LAT': .84 };
const adapt = (p, role) => p.p === role ? 1 : p.p === 'GOL' || role === 'GOL' ? .22 : TROCA[p.p + '>' + role] || .78;
const forcaEm = (h, role) => { const w = PESO[role]; let s = 0; for (let i = 0; i < 7; i++) s += h[i] * w[i]; return s; };
const forca = p => Math.round(forcaEm(p.h, p.p));
const lado = (p, l) => l > 32 && l < 68 ? 1 : (l <= 32 ? 'E' : 'D') === p.s || p.s === 'A' ? 1 : .96;
const efet = (p, role, l = 50) => forcaEm(p.h, role) * adapt(p, role) * lado(p, l) * (.75 + .25 * p.en / 100);
const salarioDe = f => nice(120 * Math.exp(f * .095));
const valorDe = p => { const f = forca(p); return nice(600 * Math.exp(f * .125) * (p.a < 21 ? 1.35 : p.a < 25 ? 1.2 : p.a < 29 ? 1 : p.a < 32 ? .65 : p.a < 35 ? .32 : .12) * (1 + clamp((p.pot - f) * .025, 0, .6)) * (p.st ? 1.4 : 1)); };

function novoJogador(pos, f, a, opt = {}) {
  f = clamp(f, 3, 97);
  const h = PESO[pos].map((w, i) => i === 0 ? (pos === 'GOL' ? f + gauss(0, 2) : clamp(gauss(4, 2), 1, 12)) : clamp(f * (w >= .2 ? 1.02 : w >= .1 ? .97 : .72) + gauss(0, 2 + f * .06), 2, 99));
  const k = f / forcaEm(h, pos);
  for (let i = 0; i < 7; i++) if (i || pos === 'GOL') h[i] = Math.round(clamp(h[i] * k, 1, 99) * 10) / 10;
  const cs = shuffle(pos === 'GOL' ? CARGOL : CARPOS[pos].concat(R() < .15 ? [pick(CARS)] : [])), c = [cs[0]];
  if (R() < .82 && cs[1] !== cs[0]) c.push(cs[1]);
  const nac = opt.nac || sorteiaNac(opt.uf), p = { i: ++W.pid, n: opt.n || nomeNac(nac, opt.am), nac, a, p: pos, s: pick(pos === 'LAT' ? ['E', 'D'] : ['E', 'D', 'D', 'A']), h, c,
    pot: Math.round(clamp(f + Math.max(0, (27 - a)) * rnd(.3, 2.6) + rnd(0, 2), f, 98)), en: 100, mo: ri(60, 85), sal: 0, ct: ri(20, 96), clube: opt.clube ?? -1,
    j: 0, g: 0, as: 0, nt: 0, ca: 0, cv: 0, ac: 0, susp: 0, les: 0, tot: { j: 0, g: 0 } };
  p.sal = salarioDe(f); W.jog[p.i] = p; return p;
}
const NIV = id => NIVES[id] ? id[2] === '1' ? 6 : 5 : NIVEU[id] ? id[3] === '1' ? 10 : 9 : NIVEIS.findIndex(n => n.id === id);
const nivelDe = c => c.div.eu ? c.div.eu[3] === '1' ? 10 : 9 : c.div.br === 'RES' ? 7 : c.div.br ? NIV(c.div.br) : c.div.rj ? NIV(c.div.rj) : c.div.es ? NIV(c.div.es) : 7; // índice na escada
const amador = c => c.div.rj && c.div.rj.startsWith('AM') && !c.div.br;
const fatorSal = c => { const n = nivelDe(c); return n < 2 ? .16 : n < 4 ? .55 : 1; }; // ajuda de custo no amador

const PLANTEL = ['GOL', 'GOL', 'LAT', 'LAT', 'LAT', 'LAT', 'ZAG', 'ZAG', 'ZAG', 'ZAG', 'VOL', 'VOL', 'VOL', 'MEI', 'MEI', 'MEI', 'MEI', 'ATA', 'ATA', 'ATA', 'ATA'];
function encheElenco(c, s = c.s) {
  const conta = {}; c.el.forEach(i => { const p = W.jog[i]; conta[p.p] = (conta[p.p] || 0) + 1; });
  PLANTEL.forEach((pos, k) => {
    if ((conta[pos] = (conta[pos] || 0) - 1) >= 0) return;
    const tit = [0, 2, 3, 6, 7, 10, 11, 13, 14, 17, 18].includes(k);
    const f = s + (tit ? gauss(1, 2.2) : gauss(-4.5, 2.5)), a = clamp(Math.round(gauss(25.5, 4.4)), 17, 38);
    const p = novoJogador(pos, f, a, { uf: c.uf, am: s < 26, clube: c.id });
    p.sal = nice(p.sal * fatorSal(c)); c.el.push(p.i);
  });
  c._xi = null;
}
const elenco = c => c.el.map(i => W.jog[i]).filter(Boolean);

/* ---------- Formações e escalação ---------- */
const FORMAS = {
  '4-4-2': [[50, 4], [12, 24], [37, 20], [63, 20], [88, 24], [37, 40], [63, 40], [22, 58], [78, 58], [38, 80], [62, 80]],
  '4-3-3': [[50, 4], [12, 25], [37, 20], [63, 20], [88, 25], [50, 39], [32, 56], [68, 56], [18, 78], [50, 84], [82, 78]],
  '4-2-3-1': [[50, 4], [12, 25], [37, 20], [63, 20], [88, 25], [37, 40], [63, 40], [18, 62], [50, 62], [82, 62], [50, 84]],
  '3-5-2': [[50, 4], [27, 20], [50, 18], [73, 20], [8, 42], [36, 40], [64, 40], [92, 42], [50, 60], [38, 81], [62, 81]],
  '5-4-1': [[50, 4], [10, 24], [30, 18], [50, 16], [70, 18], [90, 24], [38, 39], [62, 39], [22, 56], [78, 56], [50, 80]],
  '4-5-1': [[50, 4], [12, 24], [37, 20], [63, 20], [88, 24], [50, 37], [30, 47], [70, 47], [24, 60], [76, 60], [50, 82]],
  '3-4-3': [[50, 4], [27, 20], [50, 18], [73, 20], [10, 44], [38, 42], [62, 42], [90, 44], [22, 78], [50, 84], [78, 78]],
};
function funcao(l, d) {
  if (d < 10) return 'GOL';
  if (d < 32) return l < 21 || l > 79 ? 'LAT' : 'ZAG';
  if (d < 47) return l < 16 || l > 84 ? 'LAT' : 'VOL';
  return d < 70 ? 'MEI' : 'ATA';
}
const apto = p => p && !p.les && !p.susp && p.ct > 0 && !p.fora;
function melhorXI(c, slots, filtro = apto) {
  const livres = elenco(c).filter(filtro), xi = Array(11).fill(0);
  const ordem = slots.map((s, i) => i).sort((a, b) => ({ GOL: 0, LAT: 1, ZAG: 2, ATA: 3, VOL: 4, MEI: 5 }[funcao(...slots[a])] - { GOL: 0, LAT: 1, ZAG: 2, ATA: 3, VOL: 4, MEI: 5 }[funcao(...slots[b])]));
  for (const i of ordem) {
    const [l, d] = slots[i], ro = funcao(l, d); let b = null, bv = -1;
    for (const p of livres) { const v = efet(p, ro, l); if (v > bv) { bv = v; b = p; } }
    if (b) { xi[i] = b.i; livres.splice(livres.indexOf(b), 1); }
  }
  const res = [], gol = livres.filter(p => p.p === 'GOL').sort((a, b) => forca(b) - forca(a))[0];
  if (gol) res.push(gol.i);
  livres.filter(p => p !== gol && p.p !== 'GOL').sort((a, b) => forca(b) - forca(a)).slice(0, 8).forEach(p => res.push(p.i));
  return { xi, res };
}
const novaTatica = (f = '4-4-2') => ({ form: f, slots: FORMAS[f].map(s => s.slice()), estilo: 0, foco: 0, marc: 1, linha: 1, xi: [], res: [], pen: 0 });
function escalaIA(c) { // escalação dos clubes do computador, com cache
  if (c._xi && c._xi.xi.every(i => W.jog[i] && (c.div.sel || W.jog[i].clube === c.id) && !W.jog[i].les)) return c._xi;
  const f = Object.keys(FORMAS)[c.id * 7 % 7], t = novaTatica(f); Object.assign(t, melhorXI(c, t.slots, p => !p.les && !(p.emp && W.veto1 === c.id && p.emp.d === W.meu)));
  t.estilo = 0; t.foco = c.id % 3; Object.defineProperty(c, '_xi', { value: t, writable: true, enumerable: false, configurable: true });
  c._f = sum(t.xi.map((i, k) => W.jog[i] ? efet({ ...W.jog[i], en: 100 }, funcao(...t.slots[k]), t.slots[k][0]) : 0)) / 11;
  return t;
}
function forcaClube(c) {
  const h = tecDe(c.id); if (h && h.tat.xi.length === 11) { const t = h.tat; return sum(t.xi.map((i, k) => W.jog[i] ? efet(W.jog[i], funcao(...t.slots[k]), t.slots[k][0]) : 2)) / 11; }
  escalaIA(c); return c._f;
}

/* ---------- Clubes ---------- */
const torcidaDe = s => 60 * Math.exp(s * .082);
const ingressoDe = s => nice(clamp(3.4 * Math.exp(s * .0305), 5, 90));
function novoClube(d, div) {
  const id = W.clubes.length, tor = torcidaDe(d.s);
  const c = { id, n: d.n, uf: d.uf, c1: d.c1, c2: d.c2, s: d.s, cid: d.cid || (d.uf ? 'Interior' : ''), est: d.est || (d.s < 25 ? 'Campo do ' + d.n : 'Estádio do ' + d.n), cap: d.cap || nice(tor * 1.6), div, el: [], tor, gram: d.s < 26 ? 4 : d.s < 45 ? 3 : d.s < 62 ? 2 : 1,
    tecn: pick(NOMES) + ' ' + pick(SOBRE), pt: Math.round(d.s * d.s / 60), tt: 0, tit: [] };
  W.clubes.push(c); return c;
}
const GRAM = ['', 'Excelente', 'Muito bom', 'Ruim', 'Péssimo'];
const clube = id => W.clubes[id];
const meu = () => W.clubes[W.meu];

function criaMundo() {
  W = { v: 1, ano: 2027, dia: 0, pid: 0, jog: {}, clubes: [], comps: [], news: [], hist: [], livres: [], meu: -1, tec: null, camp: {} };
  const add = (lista, div) => lista.forEach(d => { const c = novoClube(d, { ...div }); });
  add(DADOS.BRA, { br: 'BRA' }); add(DADOS.BRB, { br: 'BRB' }); add(DADOS.BRC, { br: 'BRC' });
  add(DADOS.RJ1, { rj: 'RJ1' }); add(DADOS.RJ2, { rj: 'RJ2' }); add(DADOS.RJ3, { rj: 'RJ3' }); add(DADOS.RJ4, { rj: 'RJ4' }); add(DADOS.RJ5, { rj: 'RJ5' }); add(DADOS.AM1, { rj: 'AM1' }); add(DADOS.AM2, { rj: 'AM2' });
  for (const n of ['Flamengo', 'Fluminense', 'Vasco da Gama', 'Botafogo', 'Volta Redonda']) W.clubes.find(c => c.n === n).div.rj = 'RJ1';
  for (const n of ['Bangu', 'Boavista', 'Madureira', 'Nova Iguaçu', 'Portuguesa-RJ']) W.clubes.find(c => c.n === n).div.br = 'BRD';
  const fora = ['Monte Roraima', 'Humaitá', 'Parnahyba', 'Laguna'], naD = d => !fora.includes(d.n);
  add(DADOS.BRD.filter(naD), { br: 'BRD' }); add(DADOS.RES.concat(DADOS.BRD.filter(d => !naD(d))), { br: 'RES' });
  let falta = 96 - W.clubes.filter(c => c.div.br === 'BRD').length;
  for (const c of W.clubes) if (falta > 0 && c.div.br === 'RES') { c.div.br = 'BRD'; falta--; }
  add(DADOS.INT, { int: 1 });
  W.clubes.forEach(c => { W._int = c.div.int; encheElenco(c); }); delete W._int; poeEuropa(); poeSelecoes(); poeEstaduais(); poeRivais();
  novosLivres(140);
}
function novosLivres(n) {
  for (let k = 0; k < n; k++) { const f = 6 + 62 * R() ** 1.5, p = novoJogador(pick(PLANTEL), f, ri(18, 37), { am: f < 26, nac: f > 40 && R() < .3 ? nacFora() : 'BRA' }); p.ct = 0; W.livres.push(p.i); }
}

/* ---------- Competições ----------
   slot do calendário = semana*2 + (0 meio de semana | 1 fim de semana) */
const fds = s => s * 2 + 1, meio = s => s * 2, faixa = (a, b, f = fds) => Array.from({ length: b - a + 1 }, (_, i) => f(a + i));
const SLOTS = 100;
function turno(times, voltas = 1) {
  const t = times.slice(); if (t.length % 2) t.push(-1);
  const n = t.length, rod = [];
  for (let r = 0; r < n - 1; r++) {
    const js = []; for (let i = 0; i < n / 2; i++) { const a = t[i], b = t[n - 1 - i]; if (a >= 0 && b >= 0) js.push((r + i) % 2 ? [a, b] : [b, a]); }
    rod.push(js); t.splice(1, 0, t.pop());
  }
  return voltas === 2 ? rod.concat(rod.map(j => j.map(([a, b]) => [b, a]))) : rod;
}
function novaComp(k, n, ord) { const c = { id: k, n, ord, et: [], fim: null }; W.comps.push(c); return c; }
/* etapa de pontos: grupos = [[ids]], rod = lista de rodadas ou null (gera) */
function etapaLiga(c, nome, grupos, voltas, slots, rodadas) {
  const e = { t: 'L', n: nome, g: grupos, j: [] };
  if (!rodadas) { rodadas = []; grupos.forEach(g => turno(shuffle(g), voltas).forEach((js, r) => (rodadas[r] = rodadas[r] || []).push(...js))); }
  rodadas.forEach((js, r) => js.forEach(([a, b]) => e.j.push({ h: a, a: b, s: slots[r], r: r + 1, c: c.id, e: c.et.length })));
  c.et.push(e); e.j.forEach(poeCal); return e;
}
/* mata-mata: pares [a,b]; em ida e volta, 'a' decide em casa */
function etapaMata(c, nome, pares, slots, neutro) {
  const e = { t: 'K', n: nome, p: pares, ve: [], pe: [], legs: slots.length, j: [] };
  pares.forEach(([a, b], i) => {
    if (slots.length === 1) e.j.push({ h: a, a: b, s: slots[0], c: c.id, e: c.et.length, k: i, dec: 1, neutro });
    else e.j.push({ h: b, a: a, s: slots[0], c: c.id, e: c.et.length, k: i, r: 1 }, { h: a, a: b, s: slots[1], c: c.id, e: c.et.length, k: i, r: 2, dec: 1 });
  });
  c.et.push(e); e.j.forEach(poeCal); return e;
}
let CAL = [];
const poeCal = m => { (CAL[m.s] = CAL[m.s] || []).push(m); };
function refazCal() { CAL = []; W.comps.forEach(c => c.et.forEach(e => e.j.forEach(poeCal))); }
const compDe = id => W.comps.find(c => c.id === id);

function tabela(e, gi = 0) {
  const t = {}; e.g[gi].forEach(id => t[id] = { id, p: 0, j: 0, v: 0, e: 0, d: 0, gp: 0, gc: 0, ...(e.ini && e.ini[id]), f: [] });
  for (const m of e.j) if (m.ok) {
    const h = t[m.h], a = t[m.a];
    if (h) { h.j++; h.gp += m.gh; h.gc += m.ga; if (m.gh > m.ga) { h.v++; h.p += 3; h.f.push('V'); } else if (m.gh === m.ga) { h.e++; h.p++; h.f.push('E'); } else { h.d++; h.f.push('D'); } }
    if (a) { a.j++; a.gp += m.ga; a.gc += m.gh; if (m.ga > m.gh) { a.v++; a.p += 3; a.f.push('V'); } else if (m.gh === m.ga) { a.e++; a.p++; a.f.push('E'); } else { a.d++; a.f.push('D'); } }
  }
  return Object.values(t).sort((x, y) => y.p - x.p || y.v - x.v || (y.gp - y.gc) - (x.gp - x.gc) || y.gp - x.gp || x.id - y.id);
}
const rank = (e, g) => tabela(e, g).map(l => l.id);
/* junta grupos: melhores campanhas primeiro */
const geral = (e, pos) => e.g.map((_, g) => tabela(e, g)[pos]).filter(Boolean).sort((x, y) => y.p - x.p || y.v - x.v || (y.gp - y.gc) - (x.gp - x.gc)).map(l => l.id);
const semear = v => { const o = []; for (let i = 0; i < v.length / 2; i++) o.push([v[i], v[v.length - 1 - i]]); return o; };
const porForca = v => v.slice().sort((a, b) => clube(b).s - clube(a).s);

const G27A = ['Flamengo', 'Vasco da Gama', 'Bangu', 'Sampaio Corrêa-RJ', 'Volta Redonda', 'Nova Iguaçu'];
function montaTemporada() {
  W.comps = []; CAL = [];
  const div = (k, v) => W.clubes.filter(c => c.div[k] === v).map(c => c.id);
  // Carioca A
  let c = novaComp('RJ1', 'Campeonato Carioca', 1); const t1 = div('rj', 'RJ1');
  let gA, gB;
  if (W.ano === 2027) { gA = G27A.map(n => W.clubes.find(x => x.n === n).id); if (gA.some(i => !t1.includes(i))) gA = null; }
  if (gA) gB = shuffle(t1.filter(i => !gA.includes(i))); else { const o = porForca(t1); gA = o.filter((_, i) => i % 4 === 0 || i % 4 === 3); gB = o.filter(i => !gA.includes(i)); }
  gA = shuffle(gA);
  etapaLiga(c, 'Taça Guanabara', [gA, gB], 1, [1, 3, 5, 7, 9, 11].map(x => x + 2), Array.from({ length: 6 }, (_, r) => gA.map((a, i) => { const b = gB[(i + r) % 6]; return (r + i) % 2 ? [a, b] : [b, a]; })));
  for (const [k, n, o, s0] of [['RJ2', 'Carioca Série A2', 2, 16], ['RJ3', 'Carioca Série B1', 3, 18], ['RJ4', 'Carioca Série B2', 4, 18], ['RJ5', 'Carioca Série C', 5, 14]]) {
    c = novaComp(k, n, o); const t = div('rj', k); etapaLiga(c, { RJ2: 'Taça Santos Dumont', RJ3: 'Taça Corcovado', RJ4: 'Taça Maracanã', RJ5: 'Primeira fase' }[k], [t], 1, faixa(s0, s0 + t.length));
  }
  for (const [k, n, o] of [['AM1', 'Amador da Capital 1ª Divisão', 6], ['AM2', 'Amador da Capital 2ª Divisão', 7]]) { c = novaComp(k, n, o); etapaLiga(c, 'Pontos corridos', [div('rj', k)], 2, faixa(6, 27)); }
  // Copa amadora: 24 clubes, 8 folgam na 1ª fase
  c = novaComp('CPA', 'Copa Rio Amador da Capital', 8); const am = porForca(div('rj', 'AM1')).concat(shuffle(div('rj', 'AM2'))); c.bye = am.slice(0, 8);
  etapaMata(c, 'Primeira fase', semear(am.slice(8)), [fds(29)]);
  // Copa Rio: 32 clubes sem divisão nacional A/B/C
  c = novaComp('CPR', 'Copa Rio', 9);
  const cr = ['RJ1', 'RJ2', 'RJ3', 'RJ4', 'RJ5'].flatMap(k => porForca(div('rj', k)).filter(i => !['BRA', 'BRB', 'BRC'].includes(clube(i).div.br))).slice(0, 32);
  etapaMata(c, 'Primeira fase', semear(cr), [meio(33)]);
  // Nacionais
  c = novaComp('BRA', 'Brasileiro Série A', 0); etapaLiga(c, 'Pontos corridos', [div('br', 'BRA')], 2, faixa(11, 48));
  c = novaComp('BRB', 'Brasileiro Série B', 0.1); etapaLiga(c, 'Fase de classificação', [div('br', 'BRB')], 2, [...faixa(11, 46), meio(23), meio(38)].sort((a, b) => a - b));
  c = novaComp('BRC', 'Brasileiro Série C', 0.2); etapaLiga(c, 'Primeira fase', [div('br', 'BRC')], 1, faixa(13, 35));
  c = novaComp('BRD', 'Brasileiro Série D', 0.3); const UFS = 'RR AM RO AC AP PA MA TO PI CE RN PB PE AL SE BA GO DF MT MS MG ES RJ SP PR SC RS'.split(' ');
  const dd = div('br', 'BRD').sort((a, b) => UFS.indexOf(clube(a).uf) - UFS.indexOf(clube(b).uf) || a - b), gd = []; for (let i = 0; i < 96; i += 6) gd.push(dd.slice(i, i + 6));
  etapaLiga(c, 'Fase de grupos', gd, 2, faixa(13, 22));
  // Copa do Brasil: 64 clubes
  c = novaComp('CDB', 'Copa do Brasil', 0.4);
  const base = [...div('br', 'BRA'), ...div('br', 'BRB')], ex = new Set(base); // depois: copas estaduais, campeões estaduais, Série C e Série D
  for (const i of [W.camp.CPR, W.camp.CPA, W.camp.RJ2, ...(W.camp.rj1top || porForca(t1).filter(i => !ex.has(i))).slice(0, 4), ...(W.camp.esC || []), ...(W.camp.esV || []), ...porForca(div('br', 'BRC')), ...porForca(div('br', 'BRD'))]) if (i !== undefined && ex.size < 64) ex.add(i);
  const s64 = porForca([...ex]);
  etapaMata(c, 'Primeira fase', s64.slice(0, 32).map((a, i) => [s64[63 - i], a]), [meio(9)]);
  // Libertadores e Sul-Americana
  const ints = W.clubes.filter(x => x.div.int === 1).map(x => ({ id: x.id, v: x.s + gauss(0, 5) })).sort((a, b) => b.v - a.v).map(x => x.id);
  const bra = W.camp.BRArank || div('br', 'BRA'); const lib = [...new Set([W.camp.CDB, W.camp.LIB, W.camp.SUL, ...bra].filter(i => i !== undefined && clube(i).div.br === 'BRA' || i !== undefined && i === W.camp.CDB))].slice(0, 7);
  const sul = bra.filter(i => !lib.includes(i) && clube(i).div.br === 'BRA').slice(0, 6);
  for (const [k, n, br, es] of [['LIB', 'Libertadores', lib, ints.slice(0, 32 - lib.length)], ['SUL', 'Sul-Americana', sul, ints.slice(32 - lib.length, 64 - lib.length - sul.length)]]) {
    c = novaComp(k, n, k === 'LIB' ? 0.5 : 0.6);
    const pot = porForca([...br, ...es]), N = Math.floor(pot.length / 4), gs = Array.from({ length: N }, () => []);
    for (let p = 0; p < 4; p++) shuffle(pot.slice(p * N, p * N + N)).forEach((id, i) => gs[i].push(id));
    etapaLiga(c, 'Fase de grupos', gs, 2, [14, 15, 19, 20, 24, 25].map(meio));
  }
  if (W.camp.BRA !== undefined && W.camp.CDB !== undefined) { c = novaComp('SUP', 'Supercopa Rei', 0.7); let b = W.camp.CDB; if (b === W.camp.BRA) b = (W.camp.BRArank || [])[1]; etapaMata(c, 'Final', [[W.camp.BRA, b]], [meio(2)], 1); }
  montaEstaduais(); montaEuropa(); montaSelecoes();
}

/* O que vem depois de cada etapa. Devolve true quando a competição acabou. */
function avancaComp(c) {
  const e = c.et[c.et.length - 1], n = c.et.length;
  if (c.fim || !e.j.every(m => m.ok)) return false;
  if (e.t === 'K') { e.ve = []; e.pe = []; e.p.forEach(([a, b], i) => { const v = vencedor(e, i); e.ve.push(v); e.pe.push(v === a ? b : a); }); }
  const V = e.ve, fim = (camp, vice) => { c.fim = { camp, vice }; return true; };
  const chave = v => { const o = []; for (let i = 0; i < v.length; i += 2) o.push([v[i], v[i + 1]]); return o; };
  const seg = (nome, slots, neutro) => { etapaMata(c, nome, chave(V), slots, neutro); return false; };
  const k = c.id, sel = avancaSel(c, e, n, V, fim, seg); if (sel !== undefined) return sel; const es = avancaEst(c, e, n, V, fim, seg); if (es !== undefined) return es; const eu = avancaEuropa(c, e, n, V, fim, seg); if (eu !== undefined) return eu;
  if (k === 'BRA' || k === 'AM1' || k === 'AM2') { const r = rank(e, 0); return fim(r[0], r[1]); }
  if (k === 'RJ1') {
    if (n === 1) {
      const A = rank(e, 0), B = rank(e, 1);
      etapaMata(c, 'Quartas de final', [[A[0], A[3]], [B[1], B[2]], [B[0], B[3]], [A[1], A[2]]], [fds(7)]);
      const x = novaComp('RJX', 'Carioca: Grupo X (rebaixamento)', 1.1); etapaLiga(x, 'Turno e returno', [[A[4], A[5], B[4], B[5]]], 2, [15, 16, 17, 18, 19, 20]); return false;
    }
    if (n === 2) return seg('Semifinais', [fds(8), fds(9)]);
    if (n === 3) return seg('Final', [fds(10)], 1);
    return fim(V[0], e.pe[0]);
  }
  if (k === 'RJX') { const r = rank(e, 0); return fim(r[0], r[1]); }
  if (['RJ2', 'RJ3', 'RJ4', 'RJ5'].includes(k)) {
    const s = Math.floor(e.j[e.j.length - 1].s / 2);
    if (n === 1) { const r = rank(e, 0); etapaMata(c, 'Semifinais', [[r[0], r[3]], [r[1], r[2]]], [fds(s + 1), fds(s + 2)]); return false; }
    if (n === 2) return seg('Final', [fds(s + 1), fds(s + 2)]);
    if (k === 'RJ2') { const x = compDe('RJX'); if (x && x.fim) { const r = novaComp('REP', 'Repescagem do Carioca', 1.2); etapaMata(r, 'Vaga na elite', [[rank(x.et[0], 0)[2], e.pe[0]]], [fds(46), fds(47)]); } }
    return fim(V[0], e.pe[0]);
  }
  if (k === 'REP' || k === 'SUP') return fim(V[0], e.pe[0]);
  if (k === 'CPA') {
    if (n === 1) { etapaMata(c, 'Oitavas de final', c.bye.map((b, i) => [b, V[i]]), [fds(30)]); return false; }
    return n === 5 ? fim(V[0], e.pe[0]) : seg(['', '', 'Quartas de final', 'Semifinais', 'Final'][n], [fds(29 + n)], n === 4);
  }
  if (k === 'CPR') return n === 5 ? fim(V[0], e.pe[0]) : seg(['', 'Oitavas de final', 'Quartas de final', 'Semifinais', 'Final'][n], [[], [34, 35], [36, 37], [39, 40], [42, 43]][n].map(meio));
  if (k === 'BRB') {
    if (n === 1) { const r = rank(e, 0); etapaMata(c, 'Playoff de acesso', [[r[2], r[5]], [r[3], r[4]]], [fds(47), fds(48)]); return false; }
    const r = rank(c.et[0], 0); c.sobe = [r[0], r[1], ...V]; return fim(r[0], r[1]);
  }
  if (k === 'BRC') {
    if (n === 1) { const r = rank(e, 0); etapaLiga(c, 'Quadrangulares', [[r[0], r[3], r[4], r[7]], [r[1], r[2], r[5], r[6]]], 2, faixa(36, 41)); return false; }
    if (n === 2) { const a = rank(e, 0), b = rank(e, 1); c.sobe = [a[0], b[0], a[1], b[1]]; etapaMata(c, 'Final', [[a[0], b[0]]], [fds(43), fds(44)]); return false; }
    return fim(V[0], e.pe[0]);
  }
  if (k === 'BRD') {
    if (n === 1) { const g = e.g.map((_, i) => rank(e, i)), p = []; for (let i = 0; i < 16; i += 2) p.push([g[i][0], g[i + 1][3]], [g[i + 1][1], g[i][2]], [g[i + 1][0], g[i][3]], [g[i][1], g[i + 1][2]]); etapaMata(c, 'Segunda fase', p, [fds(23), fds(24)]); return false; }
    if (n === 5) c.sobe = V.slice();
    return n === 7 ? fim(V[0], e.pe[0]) : seg(['', '', 'Terceira fase', 'Oitavas de final', 'Quartas de final (acesso)', 'Semifinais', 'Final'][n], [23 + (n - 1) * 2, 24 + (n - 1) * 2].map(fds));
  }
  if (k === 'CDB') return n === 6 ? fim(V[0], e.pe[0]) : seg(['', 'Segunda fase', 'Oitavas de final', 'Quartas de final', 'Semifinais', 'Final'][n], [[], [12], [17, 18], [28, 29], [37, 39], [45]][n].map(meio), n === 5);
  if (k === 'LIB' || k === 'SUL') {
    if (n === 1) { let a = geral(e, 0), b = geral(e, 1); if (a.length % 2) { b = b.slice(0, 8 - a.length + b.length); } const alvo = 16; const q = a.concat(b, geral(e, 2)).slice(0, alvo); const ini = q.slice(0, 8), ad = q.slice(8).reverse(); const o = [0, 7, 3, 4, 1, 6, 2, 5]; etapaMata(c, 'Oitavas de final', o.map(i => [ini[i], ad[i]]), [30, 31].map(meio)); return false; }
    return n === 5 ? fim(V[0], e.pe[0]) : seg(['', '', 'Quartas de final', 'Semifinais', 'Final'][n], [[], [], [34, 35], [41, 42], [47]][n].map(meio), n === 4);
  }
}
function vencedor(e, i) {
  const [a, b] = e.p[i]; let ga = 0, gb = 0, pa = 0, pb = 0;
  for (const m of e.j) if (m.k === i) { if (m.h === a) { ga += m.gh; gb += m.ga; pa += m.ph || 0; pb += m.pa || 0; } else { ga += m.ga; gb += m.gh; pa += m.pa || 0; pb += m.ph || 0; } }
  return ga !== gb ? (ga > gb ? a : b) : pa >= pb ? a : b;
}
/* o placar do jogo decisivo exige pênaltis? */
function precisaPen(m, gh, ga) {
  if (!m.dec) return false;
  const e = compDe(m.c).et[m.e]; if (e.legs === 1) return gh === ga;
  const ida = e.j.find(x => x.k === m.k && x !== m); return ida.ga + gh === ida.gh + ga;
}

/* ---------- Simulação rápida ---------- */
const poisson = l => { let k = 0, p = 1; const L = Math.exp(-l); do { k++; p *= R(); } while (p > L); return k - 1; };
function simRapida(m) {
  if (clube(m.h).div.sel) return simSel(m);
  const H = clube(m.h), A = clube(m.a), d = forcaClube(H) - forcaClube(A), n = m.neutro ? 1.24 : 0;
  m.gh = poisson(clamp((n || 1.42) * Math.exp(d * .045), .12, 7)); m.ga = poisson(clamp((n || 1.08) * Math.exp(-d * .045), .1, 6.5));
  anotaR(m); m.gols = [];
  for (const [c, g, s] of [[H, m.gh, 0], [A, m.ga, 1]]) {
    const t = escalaIA(c), xi = t.xi.map(i => W.jog[i]).filter(Boolean), nota = clamp(6.3 + (s ? m.ga - m.gh : m.gh - m.ga) * .3, 4.5, 8);
    xi.forEach(p => { p.j++; p.nt += nota + gauss(0, .5); });
    for (let k = 0; k < g; k++) {
      const q = wpick(xi, p => ({ ATA: 4, MEI: 2.4, VOL: 1.1, LAT: .8, ZAG: .9, GOL: .002 }[p.p]) * (p.h[5] + 45) / (1 + p.g * .02)); q.g++; q.nt += .8;
      const as = wpick(xi, p => p === q ? 0 : ({ ATA: 2, MEI: 4, VOL: 1.5, LAT: 2, ZAG: .4, GOL: .05 }[p.p]) * (p.h[2] + 5)); if (R() < .72) { as.as++; as.nt += .4; }
      m.gols.push([ri(1, 90), s, q.n]);
    }
    if (R() < .02) { const p = pick(xi); p.les = ri(1, 6); c._xi = null; }
  }
  m.gols.sort((a, b) => a[0] - b[0]);
  if (precisaPen(m, m.gh, m.ga)) { const r = penAuto(); m.ph = r[0]; m.pa = r[1]; }
  m.ok = 1;
}
function penAuto() { let a = 0, b = 0, i = 0; for (; i < 5; i++) { a += R() < .76; b += R() < .76; } while (a === b) { a += R() < .76; b += R() < .76; } return [a, b]; }
