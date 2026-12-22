/* Seleções: nacionalidade dos jogadores, eliminatórias, copas continentais e Copa do Mundo.
   Linha: código|nome|confederação|força|cor1|cor2|língua dos nomes. Força e cores são estimativas. */
const CONF = { S: 'América do Sul', E: 'Europa', F: 'África', A: 'Ásia', N: 'América do Norte e Central', O: 'Oceania' };
const SELS = `BRA|Brasil|S|90|ffdf00|009c3b|br
ARG|Argentina|S|91|75aadb|ffffff|sa
URU|Uruguai|S|82|5cbfeb|111111|sa
COL|Colômbia|S|83|fcd116|003893|sa
EQU|Equador|S|81|ffdd00|0b3a8f|sa
PAR|Paraguai|S|78|d2001f|ffffff|sa
CHI|Chile|S|74|d2001f|0b3a8f|sa
PER|Peru|S|72|ffffff|d2001f|sa
VEN|Venezuela|S|73|7a1f2b|f7c600|sa
BOL|Bolívia|S|69|007934|ffffff|sa
FRA|França|E|92|0b2a6b|ffffff|fr
ESP|Espanha|E|92|c60b1e|ffc400|es
ENG|Inglaterra|E|90|ffffff|0b2a5b|en
POR|Portugal|E|89|c8102e|046a38|pt
ALE|Alemanha|E|87|ffffff|111111|de
HOL|Holanda|E|87|f36c21|ffffff|nl
ITA|Itália|E|84|0b57b8|ffffff|it
BEL|Bélgica|E|83|d2001f|111111|nl
CRO|Croácia|E|83|ffffff|d2001f|sl
NOR|Noruega|E|84|c8102e|0b2a5b|no
SUI|Suíça|E|81|d2001f|ffffff|de
DIN|Dinamarca|E|81|c8102e|ffffff|no
AUT|Áustria|E|80|d2001f|ffffff|de
TUR|Turquia|E|82|d2001f|ffffff|tr
UCR|Ucrânia|E|79|ffd500|005bbb|sl
SER|Sérvia|E|78|c8102e|0b3a8f|sl
POL|Polônia|E|78|ffffff|d2001f|sl
SUE|Suécia|E|79|fecc02|0b57b8|no
TCH|Tchéquia|E|76|d2001f|0b3a8f|sl
ESC|Escócia|E|77|0b2a5b|ffffff|en
HUN|Hungria|E|76|c8102e|00703c|sl
GAL|País de Gales|E|77|d2001f|00703c|en
GRE|Grécia|E|77|0b57b8|ffffff|gr
ROM|Romênia|E|75|fcd116|0b3a8f|sl
SVK|Eslováquia|E|74|0b57b8|ffffff|sl
SLO|Eslovênia|E|74|ffffff|0b57b8|sl
IRL|Irlanda|E|74|009a44|ffffff|en
BOS|Bósnia|E|75|0b3a8f|f7c600|sl
ALB|Albânia|E|73|d2001f|111111|sl
GEO|Geórgia|E|74|ffffff|d2001f|sl
FIN|Finlândia|E|71|ffffff|0b57b8|no
ISL|Islândia|E|71|0b3aa8|d2001f|no
MAR|Marrocos|F|85|c1272d|006233|ar
SEN|Senegal|F|83|ffffff|00853f|af
CIV|Costa do Marfim|F|79|f77f00|009e60|af
NIG|Nigéria|F|80|008751|ffffff|af
EGI|Egito|F|78|d2001f|111111|ar
AGL|Argélia|F|79|ffffff|006233|ar
CAM|Camarões|F|77|007a5e|ce1126|af
GAN|Gana|F|76|ffffff|111111|af
TUN|Tunísia|F|75|e70013|ffffff|ar
MLI|Mali|F|75|14b53a|fcd116|af
RDC|RD Congo|F|77|007fff|f7d618|af
AFS|África do Sul|F|73|ffb81c|007749|en
BFA|Burkina Faso|F|74|009e49|ef2b2d|af
CPV|Cabo Verde|F|72|003893|ffffff|pt
GUI|Guiné|F|72|ce1126|fcd116|af
ZAM|Zâmbia|F|69|198a00|ef7d00|af
ANG|Angola|F|71|cc092f|111111|pt
GAB|Gabão|F|70|fcd116|3a75c4|af
UGA|Uganda|F|68|fcdc04|111111|af
BEN|Benim|F|68|008751|fcd116|af
JAP|Japão|A|82|0b1f6b|ffffff|jp
COR|Coreia do Sul|A|79|d2001f|111111|kr
IRA|Irã|A|77|ffffff|d2001f|ar
AUS|Austrália|A|77|ffcd00|00843d|en
SAU|Arábia Saudita|A|72|006c35|ffffff|ar
CAT|Catar|A|71|8a1538|ffffff|ar
UZB|Uzbequistão|A|74|ffffff|0b7fc0|sl
IRQ|Iraque|A|71|007a3d|ffffff|ar
JOR|Jordânia|A|72|ffffff|ce1126|ar
EAU|Emirados Árabes|A|71|ffffff|00732f|ar
OMA|Omã|A|67|d2001f|ffffff|ar
BAH|Bahrein|A|66|ce1126|ffffff|ar
CHN|China|A|66|de2910|ffde00|jp
SIR|Síria|A|65|ce1126|ffffff|ar
PLT|Palestina|A|65|ffffff|007a3d|ar
TAI|Tailândia|A|65|0b2a8f|d2001f|jp
EUA|Estados Unidos|N|80|ffffff|0b2a5b|en
MEX|México|N|80|006847|ffffff|sa
CAN|Canadá|N|79|d2001f|ffffff|en
PAN|Panamá|N|74|d2001f|0b3a8f|sa
CRC|Costa Rica|N|72|d2001f|0b2a8f|sa
JAM|Jamaica|N|70|fed100|009b3a|en
HON|Honduras|N|69|ffffff|0b7fc0|sa
CUW|Curaçao|N|68|002b7f|f9e814|nl
HAI|Haiti|N|68|00209f|d21034|fr
GUA|Guatemala|N|66|ffffff|4997d0|sa
SAV|El Salvador|N|65|0b47af|ffffff|sa
TRI|Trinidad e Tobago|N|65|ce1126|111111|en
NZL|Nova Zelândia|O|69|ffffff|111111|en`.split('\n').map(l => { const [k, n, cf, s, c1, c2, li] = l.split('|'); return { k, n, cf, s: +s, c1: '#' + c1, c2: '#' + c2, li }; });
const NAC = { ...PAISES }; const SELP = {}; for (const s of SELS) { NAC[s.k] = s.n; SELP[s.k] = s; }
const UFSA = { AR: 'ARG', UY: 'URU', CL: 'CHI', PY: 'PAR', CO: 'COL', EC: 'EQU', PE: 'PER', BO: 'BOL', VE: 'VEN' };
POOL.ar = ['Youssef,Mohamed,Achraf,Hakim,Karim,Omar,Ali,Hassan,Ahmed,Bilal,Amine,Tarek,Sami,Rachid,Khalid,Nabil,Ismail,Walid', 'El Amrani,Benali,Hassan,Mansour,Saleh,Haddad,Bouazza,Khalil,Ibrahim,Mahmoud,Nasser,Ziani,Belkacem,Al Harbi,Rahimi,Karimi,Sabri,Fathi'].map(s => s.split(','));
POOL.af = ['Mamadou,Ibrahima,Cheikh,Moussa,Kwame,Samuel,Emmanuel,Abdoulaye,Victor,Serge,Franck,Yaya,Kofi,Chidi,Boubacar,Joseph,Christian,Seydou', 'Diop,Ndiaye,Sarr,Traoré,Koné,Touré,Keita,Mensah,Boateng,Okafor,Adeyemi,Eze,Mbemba,Ngoma,Kouassi,Bamba,Camara,Ouédraogo,Eto,Balogun'].map(s => s.split(','));
POOL.jp = ['Takumi,Daichi,Ritsu,Kaoru,Hiroki,Yuto,Ao,Ko,Wataru,Junya,Takehiro,Shuto,Keito,Yuki,Ren,Sota', 'Tanaka,Suzuki,Sato,Ito,Yamamoto,Nakamura,Kobayashi,Watanabe,Mori,Endo,Ueda,Hayashi,Ogawa,Maeda,Fujita,Ishii'].map(s => s.split(','));
POOL.kr = ['Min-jae,Heung-min,Kang-in,Hee-chan,In-beom,Ji-sung,Seung-ho,Woo-young,Jae-sung,Young-gwon,Tae-hwan,Hyun-jun', 'Kim,Lee,Park,Choi,Jung,Kang,Cho,Yoon,Jang,Lim,Han,Oh'].map(s => s.split(','));
/* de onde vêm os estrangeiros que jogam na Europa (pesos) */
const FORA = Object.entries({ BRA: 14, ARG: 10, FRA: 8, POR: 5, HOL: 6, ESP: 5, URU: 4, COL: 4, EQU: 2, PAR: 2, CHI: 1, NIG: 4, SEN: 4, CIV: 4, MAR: 5, GAN: 3, CAM: 3, AGL: 3, EGI: 1, MLI: 2, RDC: 2, BEL: 5, DIN: 4, CRO: 4, SER: 3, SUE: 3, NOR: 3, AUT: 3, SUI: 3, POL: 3, UCR: 2, TUR: 2, JAP: 4, COR: 2, EUA: 3, CAN: 2, MEX: 2, ENG: 3, ITA: 3, ALE: 4, ESC: 2, GAL: 2, IRL: 2, TCH: 1, SVK: 1, GEO: 1, HUN: 1, BOS: 1 }), FORAT = FORA.reduce((s, x) => s + x[1], 0);
const nacFora = () => { let r = R() * FORAT; for (const [k, v] of FORA) if ((r -= v) <= 0) return k; return 'BRA'; };
/* nacionalidade de quem nasce num clube daquele lugar */
function sorteiaNac(uf) { if (uf && W._int && UFSA[uf]) return UFSA[uf]; if (!uf || !PAISES[uf]) return 'BRA'; return R() < (LIGAS[uf] ? .38 : .25) ? nacFora() : uf; }
function nomeNac(nac, am) {
  const li = nac === 'BRA' ? 'br' : SELP[nac] ? SELP[nac].li : LINGUA[nac] || 'sl';
  if (li === 'br') return am ? R() < .32 ? pick(APEL) : nomeBR() : R() < .07 ? pick(APEL) : nomeBR();
  if (li === 'sa') return pick(NOMES_ES) + ' ' + pick(SOBRE_ES); const q = POOL[li]; return pick(q[0]) + ' ' + pick(q[1]);
}
const nomeBR = () => R() < .13 ? pick(NOMES) + ' ' + pick(NOMES) : pick(NOMES) + ' ' + pick(SOBRE);
/* jogos salvos antes das seleções: deduz a nacionalidade pelo sobrenome e pelo clube */
function deduzNac(p) {
  const c = p.clube >= 0 ? clube(p.clube) : null, uf = c && c.uf, so = p.n.slice(p.n.indexOf(' ') + 1), tem = li => POOL[li] && POOL[li][1].includes(so);
  if (PAISES[uf] && tem(LINGUA[uf] || 'sl')) return uf; if (c && c.div.int === 1) return UFSA[uf] || 'ARG'; if (!PAISES[uf]) return 'BRA'; if (SOBRE_ES.includes(so)) return pick(['ARG', 'ARG', 'URU', 'COL', 'EQU', 'PAR']);
  for (const [li, ks] of Object.entries({ en: ['ENG', 'ENG', 'ESC', 'EUA'], es: ['ESP'], it: ['ITA'], de: ['ALE', 'AUT', 'SUI'], fr: ['FRA', 'FRA', 'SEN', 'CIV'], nl: ['HOL', 'BEL'], no: ['NOR', 'DIN', 'SUE'], sl: ['CRO', 'SER', 'POL'], tr: ['TUR'], gr: ['GRE'], pt: ['BRA', 'POR'] })) if (tem(li)) return pick(ks); return 'BRA';
}

/* ---------- criação e convocação ---------- */
function poeSelecoes() {
  if (W.sels) return; W.sels = 1; for (const i in W.jog) if (!W.jog[i].nac) W.jog[i].nac = deduzNac(W.jog[i]);
  for (const d of SELS) { const c = novoClube({ n: d.n, c1: d.c1, c2: d.c2, s: d.s, est: d.k === 'BRA' ? 'Maracanã' : 'Estádio Nacional', cap: d.k === 'BRA' ? 78838 : nice(20000 + (d.s - 60) * 1500), cid: CONF[d.cf] }, { int: 3, sel: d.cf }); c.nac = d.k; c.b = d.s; c.pt = 0; c.tor = c.cap * .85; c.gram = 1; c.tecn = nomeNac(d.k); }
}
const selDe = k => W.clubes.find(c => c.nac === k);
const LISTA = { GOL: 3, LAT: 4, ZAG: 4, VOL: 4, MEI: 4, ATA: 4 };
const elegivel = (p, c) => p.nac === c.nac && (p.clube >= -1 || p.clube === -3) && p.a < 39;
function porNac() { const o = {}; for (const i in W.jog) { const p = W.jog[i]; if (p.clube >= -1 && !p.les) (o[p.nac] = o[p.nac] || []).push([p, forca(p)]); } for (const k in o) o[k].sort((a, b) => b[1] - a[1]); return o; }
/* completa a lista de 23: primeiro quem joga no mundo do jogo, depois quem atua em ligas de fora */
function convoca(c, idx = porNac()) {
  c.el = c.el.filter(i => W.jog[i] && !(W.jog[i].les > 1)); const tem = new Set(c.el), l = idx[c.nac] || [];
  for (const pos of POS) { let n = LISTA[pos] - c.el.filter(i => W.jog[i].p === pos).length, tit = pos === 'GOL' ? 1 : 2;
    for (const [p, f] of l) if (n > 0 && c.el.length < 23 && p.p === pos && f >= c.s - 7 && !tem.has(p.i)) { c.el.push(p.i); tem.add(p.i); n--; tit--; }
    while (n-- > 0 && c.el.length < 23) { const p = novoJogador(pos, c.s + (tit-- > 0 ? gauss(.5, 2) : gauss(-3.5, 2)), ri(21, 33), { nac: c.nac, clube: -3 }); p.ct = 100; c.el.push(p.i); } }
  c._xi = null;
}
function limpaSel(c) { c.el.forEach(i => { if (W.jog[i] && W.jog[i].clube === -3) delete W.jog[i]; }); c.el = []; c._xi = null; }
function convocaTodas() {
  const ids = new Set(); W.comps.forEach(c => { if (c.torneio) c.et[0].g.flat().forEach(i => ids.add(i)); }); const idx = porNac();
  ids.forEach(i => convoca(clube(i), idx)); cada(() => { const meus = []; if (W.clu === undefined && W.meu >= 0) ids.forEach(i => { const c = clube(i); c.el.forEach(j => { if (W.jog[j].clube === W.meu) { meus.push(`${W.jog[j].n} (${c.n})`); W.jog[j].mo = clamp(W.jog[j].mo + 6, 5, 100); } }); });
  if (meus.length) noticia(`Convocados do clube: ${meus.join(', ')}.`, 'bom'); if (W.sel != null && ids.has(W.sel)) noticia('A lista final da seleção está pronta. Ajuste na aba Seleção.', 'bom'); });
}
const minha = i => i === W.meu || W.sel != null && i === W.sel || W.noSel && i === W.clu;

/* ---------- o técnico na seleção ---------- */
const limiteSel = () => 46 + W.tec.rep * .58;
const vagasSel = () => W.clubes.filter(c => c.div.sel && !humano(c.id) && c.s <= limiteSel()).sort((a, b) => b.s - a.s).slice(0, 8);
function assumeSel(id) {
  const c = clube(id); limpaVaga(id); W.sel = id; convoca(c); const tat = novaTatica(); Object.assign(tat, melhorXI(c, tat.slots, p => !p.les)); W.selT = { tat, rel: { diretoria: 60, torcida: 60, elenco: 60, imprensa: 50 }, entrosa: 45 }; W.selSusp = {}; W.tec.carreira.push({ a: W.ano, c: c.n, d: 'Seleção' });
  if (W.comps.length && !W.comps.some(k => k.sel && k.et.some(e => e.j.some(m => !m.ok && (m.h === id || m.a === id) && !k.torneio)))) amistososSel(); noticia(`${W.tec.n} é o novo técnico da seleção: ${c.n}.`, 'tit'); return `Você agora também comanda a seleção: ${c.n}. Convoque na aba Seleção.`;
}
function deixaSel(t) { trocaCtx(0); const c = clube(W.sel); noticia(t || `${W.tec.n} deixou a seleção: ${c.n}.`, t ? 'ruim' : ''); W.comps.forEach(k => { if (k.id === 'AMS') k.et[0].j = k.et[0].j.filter(m => m.ok || m.h !== c.id && m.a !== c.id); }); refazCal(); if (W.dia < 100) limpaSel(c); W.sel = null; W.selT = null; }
function conviteSel() { if (W.sel != null || W.pendEv || R() > .4) return; const l = vagasSel().slice(0, 5); if (!l.length) return; const c = pick(l); W.pendEv = { k: 'selecao', c: c.id, t: `A federação procurou você. A vaga é na seleção: ${c.n}, força ${Math.round(c.s)}. Dá para acumular com o clube.` }; }
/* troca o "meu time" entre clube e seleção; tática, ambiente e suspensões são separados */
function trocaCtx(sel) {
  if (W.soCopa || !!W.noSel === !!sel || sel && W.sel == null) return; const t = W.tec, x = W.selT; for (const k of ['tat', 'rel', 'entrosa']) [t[k], x[k]] = [x[k], t[k]];
  if (sel) { W.clu = W.meu; W.meu = W.sel; W.noSel = 1; W.selP = {}; elenco(meu()).forEach(p => { W.selP[p.i] = [p.susp, p.fora, p.ct]; p.susp = W.selSusp[p.i] || 0; p.fora = 0; p.ct = Math.max(p.ct, 1); if (!humano(p.clube) && W.dia < 100) p.en = 100; }); }
  else { for (const i in W.selP) { const p = W.jog[i]; if (p) { W.selSusp[i] = p.susp; [p.susp, p.fora, p.ct] = W.selP[i]; } } W.meu = W.clu; delete W.clu; delete W.noSel; delete W.selP; }
}
function chama(i) { const c = meu(); if (c.el.length >= 23) return 'A lista já tem 23. Corte alguém antes.'; const p = W.jog[i]; if (c.el.includes(i)) return 'Ele já está na lista.'; c.el.push(i); if (W.selP) { W.selP[i] = [p.susp, p.fora, p.ct]; p.susp = W.selSusp[i] || 0; p.fora = 0; p.ct = Math.max(p.ct, 1); } completa(); return `${p.n} foi convocado.`; }
function corta(i) { const c = meu(), p = W.jog[i]; if (c.el.length <= 16) return 'Mantenha pelo menos 16 na lista.'; if (p.p === 'GOL' && elenco(c).filter(q => q.p === 'GOL').length < 2) return 'Leve pelo menos um goleiro.'; tiraDoElenco(i); if (W.selP && W.selP[i]) { [p.susp, p.fora, p.ct] = W.selP[i]; delete W.selP[i]; } return `${p.n} foi cortado.`; }

/* ---------- calendário das seleções (ciclo de quatro anos) ----------
   resto 3: eliminatórias continentais; 0: copas continentais; 1: eliminatórias da Copa; 2: Copa do Mundo */
const fimAno = () => W.comps.some(c => c.torneio) ? 108 : SLOTS, LETRAS = 'ABCDEFGHIJKL';
const novaSel = (id, n, ord, z, leg, torneio) => { const c = novaComp(id, n, ord); c.sel = 1; c.z = z; c.leg = leg; if (torneio) c.torneio = 1; return c; };
function sorteiaGrupos(ids, N) { // potes por força, separando confederações
  const o = porForca(ids), t = o.length / N; let mel = null, mc = 1e9;
  for (let k = 0; k < 150 && mc > 0; k++) { const g = Array.from({ length: N }, () => []); for (let p = 0; p < t; p++) shuffle(o.slice(p * N, p * N + N)).forEach((id, i) => g[i].push(id)); let cu = 0; if (new Set(o.map(i => clube(i).div.sel)).size > 1) g.forEach(q => { const n = {}; q.forEach(i => { const f = clube(i).div.sel; n[f] = (n[f] || 0) + 1; }); for (const f in n) cu += Math.max(0, n[f] - (f === 'E' || N === 4 && f === 'S' ? N === 4 ? 3 : 2 : 1)); }); if (cu < mc) { mc = cu; mel = g; } } return mel;
}
const doConf = f => W.clubes.filter(c => c.div.sel === f).map(c => c.id);
const ordemConf = f => (W.selQ && W.selQ[f]) || doConf(f).map(i => [i, clube(i).s + gauss(0, 3)]).sort((a, b) => b[1] - a[1]).map(x => x[0]);
const DATAS = [1, 3, 5, 7, 8, 22, 32, 44, 46].map(s => s * 2);
function montaSelecoes() {
  if (!W.sels) return; const y = W.ano % 4, q6 = [3, 7, 22, 32, 44, 46].map(meio), C = y === 1 ? 'da Copa: ' : '';
  if (y === 3 || y === 1) {
    const volta = y === 1 && W.selIda, ids = doConf('S'), rod = volta ? W.selIda.map(js => js.map(([a, b]) => [b, a])) : turno(shuffle(ids)); if (y === 3) W.selIda = rod;
    let c = novaSel('QSA', 'Eliminatórias da Copa: América do Sul', 40, [6, 0], `Turno em um ano, returno dois anos depois, com os pontos somados. Os seis primeiros vão à Copa e o sétimo pode ir pela repescagem.`); etapaLiga(c, y === 3 ? 'Turno' : 'Returno', [ids], 1, DATAS, rod); if (volta && W.selSA) c.et[0].ini = W.selSA;
    c = novaSel('QUE', y === 1 ? 'Eliminatórias da Copa: Europa' : 'Eliminatórias da Eurocopa', 41, [y === 1 ? 1 : 3, 0], y === 1 ? 'O primeiro de cada grupo vai à Copa, com os oito melhores segundos.' : 'Os três primeiros de cada grupo vão à Eurocopa.'); etapaLiga(c, 'Fase de grupos', sorteiaGrupos(doConf('E'), 8), 2, q6);
    c = novaSel('QAF', y === 1 ? 'Eliminatórias da Copa: África' : 'Eliminatórias da Copa Africana', 42, [y === 1 ? 1 : 3, 0], y === 1 ? 'O primeiro de cada grupo vai à Copa, com os quatro melhores segundos.' : 'Os três primeiros e o melhor quarto vão à Copa Africana.'); etapaLiga(c, 'Fase de grupos', sorteiaGrupos(doConf('F'), 5), 2, q6);
    c = novaSel('QNA', y === 1 ? 'Eliminatórias da Copa: América do Norte e Central' : 'Eliminatórias da Copa América', 43, [2, 0], `Os dois primeiros de cada grupo vão à ${y === 1 ? 'Copa' : 'Copa América'}.`); etapaLiga(c, 'Fase de grupos', sorteiaGrupos(doConf('N'), 3), 2, q6);
    if (y === 1) { c = novaSel('QAS', 'Eliminatórias da Copa: Ásia', 44, [2, 0], 'Os dois primeiros de cada grupo vão à Copa.'); etapaLiga(c, 'Fase de grupos', sorteiaGrupos(doConf('A'), 4), 2, q6); }
  } else if (y === 0) { const S = ordemConf('S'); torneio('SCA', 'Copa América', [...S, ...ordemConf('N').slice(0, 6)], 4); torneio('SEU', 'Eurocopa', ordemConf('E').slice(0, 24), 6); torneio('SAF', 'Copa Africana de Nações', ordemConf('F').slice(0, 16), 4); torneio('SAS', 'Copa da Ásia', ordemConf('A').slice(0, 16), 4); } else montaCopa();
  cada(() => { if (W.sel != null && !W.comps.some(k => k.sel && !k.torneio && k.et[0].j.some(m => m.h === W.sel || m.a === W.sel))) amistososSel(); });
}
function montaCopa() {
  const L = {}; for (const f in CONF) L[f] = ordemConf(f); const casa = { 2030: ['ESP', 'POR', 'MAR', 'ARG', 'URU', 'PAR'], 2034: ['SAU'] }[W.ano] || []; if (W.soCopa) cada(() => casa.push(clube(W.sel).nac));
  casa.forEach(k => { const c = selDe(k), l = L[c.div.sel]; l.unshift(...l.splice(l.indexOf(c.id), 1)); });
  const Q = { S: 6, E: 16, F: 9, A: 8, N: 6, O: 1 }, v = [], rep = []; for (const f in Q) { v.push(...L[f].slice(0, Q[f])); if ('SFAN'.includes(f)) rep.push(L[f][Q[f]]); } v.push(...rep.map(i => [i, clube(i).s + gauss(0, 4)]).sort((a, b) => b[1] - a[1]).slice(0, 2).map(x => x[0]));
  torneio('SWC', 'Copa do Mundo', v, 12);
}
const LEGT = { 12: 'Os dois primeiros de cada grupo e os oito melhores terceiros avançam.', 6: 'Os dois primeiros de cada grupo e os quatro melhores terceiros avançam.', 4: 'Os dois primeiros de cada grupo avançam.' };
function torneio(id, n, ids, N) { const c = novaSel(id, n, id === 'SWC' ? 38 : 39, [2, 0], LEGT[N], 1), e = etapaLiga(c, 'Fase de grupos', sorteiaGrupos(ids, N), 1, [100, 101, 102]); e.j.forEach(m => m.neutro = 1); }
function amistososSel() {
  const c = clube(W.sel), l = W.clubes.filter(x => x.div.sel && !humano(x.id) && Math.abs(x.s - c.s) < 12), ds = [5, 8, 22, 32, 44].map(meio).filter(s => s >= W.dia); if (!ds.length) return; let k = compDe('AMS'); if (!k) { k = novaSel('AMS', 'Amistosos da seleção', 45, [0, 0], ''); k.et.push({ t: 'A', n: 'Amistosos', j: [] }); k.fim = { camp: 0, vice: 0 }; k.pago = 1; }
  shuffle(l).slice(0, ds.length).forEach((x, i) => { const m = i % 2 ? { h: x.id, a: c.id } : { h: c.id, a: x.id }; Object.assign(m, { s: ds[i], c: 'AMS', e: 0, r: 1 }); k.et[0].j.push(m); poeCal(m); });
}
const FASE = { 32: 'Fase de 32', 16: 'Oitavas de final', 8: 'Quartas de final', 4: 'Semifinais', 2: 'Final' };
function avancaSel(c, e, n, V, fim, seg) {
  if (!c.sel) return undefined; if (!c.torneio) { const r = rank(e, 0); return fim(r[0], r[1]); }
  if (n > 1) return V.length === 1 ? fim(V[0], e.pe[0]) : seg(FASE[V.length], [e.j[0].s + 1], 1);
  const N = e.g.length, K = { 12: 32, 6: 16, 4: 8 }[N], q = [...geral(e, 0), ...geral(e, 1), ...geral(e, 2)].slice(0, K), gr = i => e.g.findIndex(g => g.includes(i));
  let ch = [0]; while (ch.length < K / 2) { const t = ch.length * 2; ch = ch.flatMap(x => [x, t - 1 - x]); } const p = ch.map(x => [q[x], q[K - 1 - x]]);
  for (let i = 0; i < p.length; i++) if (gr(p[i][0]) === gr(p[i][1])) { const j = p.findIndex((y, j) => j !== i && gr(y[0]) !== gr(p[i][1]) && gr(p[i][0]) !== gr(y[1])); if (j >= 0) [p[i][1], p[j][1]] = [p[j][1], p[i][1]]; }
  etapaMata(c, FASE[K], p, [103], 1); return false;
}
function simSel(m) {
  const H = clube(m.h), A = clube(m.a), d = H.s - A.s, n = m.neutro ? 1.24 : 0; m.gh = poisson(clamp((n || 1.42) * Math.exp(d * .05), .12, 7)); m.ga = poisson(clamp((n || 1.08) * Math.exp(-d * .05), .1, 6.5)); m.gols = []; const k = compDe(m.c);
  for (const [c, g, s] of [[H, m.gh, 0], [A, m.ga, 1]]) { const el = elenco(c); for (let x = 0; x < g; x++) { let nm = c.n; if (el.length) { const q = wpick(el, p => ({ ATA: 4, MEI: 2.4, VOL: 1, LAT: .7, ZAG: .8, GOL: 0 }[p.p]) * Math.exp((forca(p) - c.s) * .12)); nm = q.n; golSel(k, q, c.id); } m.gols.push([ri(1, 90), s, nm]); } }
  m.gols.sort((a, b) => a[0] - b[0]); if (precisaPen(m, m.gh, m.ga)) [m.ph, m.pa] = penAuto(); m.ok = 1;
}
function golSel(k, p, sel) { if (!k || !k.torneio) return; k.art = k.art || {}; const a = k.art[p.i] = k.art[p.i] || { n: p.n, s: sel, g: 0 }; a.g++; }
const artSel = k => Object.values(k.art || {}).sort((a, b) => b.g - a.g);
/* fim de jogo da seleção: sem dinheiro de clube, mas vale carreira */
function encerraSel(P, seg) {
  const m = P.m, t = W.tec, k = compDe(m.c), O = P.s[1 - P.u].c; m.gh = P.pl[0]; m.ga = P.pl[1]; m.gols = P.gols.map(g => g.slice(0, 3)); m.ok = 1; m.pub = P.publico; if (P.pen) { m.ph = P.pen[0]; m.pa = P.pen[1]; }
  const gf = P.pl[P.u], gc = P.pl[1 - P.u], res = gf > gc ? 1 : gf === gc ? 0 : -1, am = m.c === 'AMS', passou = P.pen ? P.pen[P.u] > P.pen[1 - P.u] : res > 0; elenco(meu()).forEach(p => { if (p.susp && !am) p.susp--; });
  for (const i of [0, 1]) for (const q of P.todos(i)) { const p = q.p; q.nota = clamp(q.nt + (i === P.u ? res : -res) * .35, 2, 10); for (let g = 0; g < q.g && !seg; g++) golSel(k, p, P.s[i].c.id); if (i === P.u) { p.en = q.en; if (q.verm && !am) { p.susp = 1; noticia(`${p.n} foi expulso e desfalca a seleção.`, 'ruim'); } } if (q.lesao) p.les = q.lesao; }
  const dif = meu().s - O.s + (P.neutro ? 0 : P.u ? -3 : 3), esp = 1 / (1 + Math.exp(-dif * .12)), real = P.pen ? passou ? .75 : .3 : (res + 1) / 2, peso = am ? .5 : k.torneio ? 1.6 : 1.2;
  rel('diretoria', (real - esp) * 14 * peso); rel('torcida', (real - esp) * 14 * peso); rel('elenco', res * 2 * peso); t.entrosa = clamp(t.entrosa + 2, 0, 100);
  if (!am) { t.j++; res > 0 ? t.v++ : res ? t.d++ : t.e++; t.xp += res > 0 ? 40 : res ? 10 : 20; t.rep = clamp(t.rep + (real - esp) * 2 * peso * (1 - t.rep / 130) + (res > 0 ? .3 : 0), 1, 100); } W.selVit = [res, ...(W.selVit || [])].slice(0, 6); subNivel(); completa(); if (!humano(O.id) && (!O.el.some(i => i) || !k.torneio)) limpaSel(O); return { res, esp };
}
function premiaSel(c) {
  c.pago = 1; if (!c.torneio) return; const a = clube(c.fim.camp), b = clube(c.fim.vice); a.tit.push([W.ano, c.n]); W.hist.push({ a: W.ano, c: c.n, camp: a.n, vice: b.n }); cada(() => { noticia(`${a.n} conquista a ${c.n} de ${W.ano}.`, a.id === W.sel ? 'tit' : '');
  if (a.id === W.sel) { const wc = c.id === 'SWC'; W.tec.tit.push([W.ano, c.n, a.n]); W.tec.rep = clamp(W.tec.rep + (wc ? 20 : 10), 0, 100); W.tec.xp += wc ? 400 : 200; W.selT && (W.selT.rel.diretoria = 95); W.festa = { c: `${c.n} de ${W.ano}`, v: 0, sel: a.id }; } });
}
/* recuperação entre os jogos do torneio */
function descansoSel(impar) { if (W.sel == null) return; elenco(clube(W.sel)).forEach(p => { p.en = clamp(p.en + 24, 0, 100); if (impar && p.les) p.les--; }); }
/* virada do ano: guarda classificações, avalia o técnico e desfaz as listas */
function fechaAnoSel() {
  if (!W.sels) return; const Q = {}; for (const [id, f] of [['QUE', 'E'], ['QAF', 'F'], ['QNA', 'N'], ['QAS', 'A']]) { const c = compDe(id); if (c) Q[f] = [0, 1, 2, 3].flatMap(p => geral(c.et[0], p)); }
  const s = compDe('QSA'); if (s) { const T = tabela(s.et[0]); Q.S = T.map(l => l.id); W.selSA = Object.fromEntries(T.map(({ id, p, j, v, e, d, gp, gc }) => [id, { p, j, v, e, d, gp, gc }])); } if (W.ano % 4 === 1 || W.ano % 4 === 3) W.selQ = Q; else W.selQ = null;
  cada(() => { if (W.sel != null && W.selT.rel.diretoria < 22) deixaSel(`A federação trocou o comando da seleção: ${clube(W.sel).n}.`); });
  for (const c of W.clubes) if (c.div.sel) { if (!humano(c.id)) limpaSel(c); else c.el = c.el.filter(i => { const p = W.jog[i]; if (p && p.clube === -3 && ++p.a > 35) { delete W.jog[i]; return false; } return p; }); c.s = clamp(c.s + (c.b - c.s) * .3 + gauss(0, 1), 58, 94); }
  cada(() => { if (W.sel != null) W.selT.rel.diretoria += (55 - W.selT.rel.diretoria) * .4; W.selSusp = {}; });
}
/* depois da virada: jogador que sumiu do mundo sai da lista */
function ajustaSel() { if (W.sel == null) return; const c = clube(W.sel); convoca(c); }
/* modo só Copa: um ou dois técnicos, cada um com sua seleção, e o torneio inteiro */
function iniciaCopa(id, id2, t2) {
  const base = i => ({ sel: i, noSel: 1, clu: -1, meu: -1, fin: {}, caixa: 0, prop: [], base: [], vit: [], selSusp: {}, obj: { t: 'Ir o mais longe possível', pos: 1 } });
  Object.assign(W, { ano: 2030, dia: 100, soCopa: 1, comps: [] }, base(id)); if (t2) { if (t2.n === W.tec.n) t2.n += ' 2'; W.outro = { ...base(id2), tec: t2, news: [] }; } CAL = []; montaCopa(); convocaTodas();
  cada(() => { const c = clube(W.sel), t = W.tec; W.meu = W.sel; t.tat = novaTatica(); t.entrosa = 50; t.rep = 60; Object.assign(t.tat, melhorXI(c, t.tat.slots)); completa(); t.carreira.push({ a: W.ano, c: c.n, d: 'Seleção' }); });
}
