/* Categorias de base: sub-15, sub-17 e sub-20.
   W.base = ids dos garotos (clube -2). W.cat (de cada técnico) = { tc: técnicos por categoria, ob: semanas de obra, lg: tabelas, r: rodadas jogadas, cp: copa sub-20, pj: projetos especiais, tr: peneira aberta, pw: espera da peneira, tit: títulos, res: últimos placares }
   No jogador: fc = contrato de formação, bj e bg = jogos e gols na base, cria = clube que o formou. No clube: ctb = nível do centro de formação (1 a 5) */
const CATS = ['Sub-15', 'Sub-17', 'Sub-20'], FKB = [.48, .67, .87], FID = { 13: .3, 14: .35, 15: .42, 16: .51, 17: .6, 18: .69, 19: .77, 20: .83 };
const PERS = [['Dedicado', 'É o último a sair do treino. Evolui mais.', 1.22], ['Preguiçoso', 'Tem dias que nem aparece. Evolui menos.', .74], ['Líder', 'Organiza a molecada e puxa o time.', 1.05], ['Tímido', 'Fala pouco e demora a se soltar.', .93], ['Marrento', 'Cresce em jogo grande, mas dá trabalho.', 1], ['Estudioso', 'Entende o jogo e aprende rápido.', 1.12], ['Brincalhão', 'Alegria do vestiário.', .97]];
const ESTB = { form: ['Formador', 'os garotos evoluem mais'], venc: ['Vencedor', 'ganha mais jogos e taças'], olhe: ['Garimpeiro', 'atrai garotos melhores'] };
const PENEIRAS = { bairro: ['Peneira no bairro', .8, 0, 'Oito garotos no campo do clube, três vagas.'], regiao: ['Rede de olheiros', 2.6, 5, 'Olheiros rodam a região e trazem garotos com mais futuro.'], festival: ['Festival de escolinhas', 1.5, 1, 'Dia aberto para as famílias. A torcida adora e aparecem garotos mais novos.'] };
const FASESB = ['oitavas', 'quartas', 'semifinal', 'final'], SEMB = [2, 4, 6, 8];
const persDe = p => PERS[p.i * 7919 % 101 % PERS.length], catDe = p => p.a <= 15 ? 0 : p.a <= 17 ? 1 : 2, garotos = k => W.base.map(i => W.jog[i]).filter(p => k === undefined || catDe(p) === k);
const ctb = () => meu().ctb || (meu().ctb = nv() < 4 ? 1 : nv() < 9 ? 2 : 3), capB = () => 24 + 4 * ctb(), custoCt = () => nice(ref$() * [6, 10, 16, 24][ctb() - 1]), custoFc = p => nice(Math.max(30, salarioDe(cpe(p)) * fatorSal(meu()) * .35));
const nomeCopaB = c => c.div.eu ? 'Copa Jovem Europeia' : nivelDe(c) < 4 ? 'Taça dos Bairros Sub-20' : 'Copinha';
const cats = () => { if (!W.cat) iniciaCat(); return W.cat; };

function novoGaroto(a, bonus = 0) {
  const c = meu(), q = W.tec.at.olho * .35 + bonus + (ctb() - 2) * 1.4 + gauss(0, 7) + (R() < .04 ? 15 : 0), p = novoJogador(pick(PLANTEL), clamp(c.s * FID[a] * rnd(.85, 1.12), 3, 62), a, { am: c.s < 30, clube: -2, uf: c.uf });
  p.pot = Math.round(Math.max(clamp(c.s + 1 + q, 10, 96), forca(p) + 2)); p.ct = 0; return p;
}
function formaBase() { W.base = []; W.cat = null; for (const l of [[13, 13, 14, 14, 14, 15, 15, 15], [16, 16, 16, 16, 17, 17, 17, 17], [18, 18, 18, 18, 19, 19, 19, 20]]) for (const a of l) { const p = novoGaroto(a); if (p.a > 15) p.fc = 1; W.base.push(p.i); } }
/* clubes parecidos com o seu, do mesmo estado ou país quando dá */
function vizinhos(n, sobe = 0) { const c = meu(), l = W.clubes.filter(x => x !== c && !x.div.sel && !x.b2 && !x.div.int && !!x.div.eu === !!c.div.eu), d = x => Math.abs(x.s - c.s - sobe) + (x.uf === c.uf ? 0 : 9); return l.sort((a, b) => d(a) - d(b)).slice(0, n); }
function iniciaCat() {
  W.cat = { tc: [null, null, null], ob: 0, pj: [], tr: null, pw: 0, tit: [], res: [] }; garotos().forEach(p => { if (p.a > 15) p.fc = 1; }); ligasB(); const s = Math.floor(W.dia / 2);
  copaB(s < 2); for (let k = 0; k < 3; k++) W.cat.tc[k] = treinadorB(1); while (W.cat.r < 18 && s >= 9 + W.cat.r * 2) rodadaB(true);
}
function ligasB() { const C = W.cat, v = vizinhos(9).map(c => c.id); C.r = 0; C.res = []; C.lg = CATS.map(() => [W.meu, ...v].map(id => ({ id, p: 0, j: 0, v: 0, gp: 0, gc: 0 }))); }
function copaB(on) { W.cat.cp = { on: on ? 1 : 0, f: 0, n: nomeCopaB(meu()), adv: shuffle(vizinhos(8, meu().s * .03)).slice(0, 4).sort((a, b) => a.s - b.s).map(c => c.id), h: [], j: null }; }
const treinadorB = (n, e) => ({ n: nomeNac('BRA', nv() < 4), e: e || pick(Object.keys(ESTB)), nv: n || ri(1, 3) }), custoTc = t => nice(ref$() * .015 * t.nv * 4.33);
const estB = (k, e) => { const t = cats().tc[k]; return t && t.e === e ? t.nv : 0; };

/* ---------- força e jogos ---------- */
function onzeB(k) { const l = garotos(k).sort((a, b) => forca(b) - forca(a)), g = l.find(p => p.p === 'GOL'); return (g ? [g] : []).concat(l.filter(p => p.p !== 'GOL').slice(0, 10)); }
function forcaB(k) { const c = meu(), l = onzeB(k).map(forca).sort((a, b) => b - a).slice(0, 8), lider = onzeB(k).some(p => persDe(p)[0] === 'Líder'); while (l.length < 8) l.push(c.s * FKB[k] * .7); const t = cats().tc[k]; return sum(l) / 8 * (1 + (t ? t.nv * .01 : -.03) + estB(k, 'venc') * .03 + (lider ? .02 : 0)); }
const forcaAdvB = (c, k) => Math.max(3, c.s) * FKB[k] * (.92 + (c.id * 31 + W.ano * 17 + k * 7) % 100 / 625);
const golsB = (a, b, m = 1) => poisson(clamp(1.4 * m * (a / Math.max(1, b)) ** 2.2, .02, 6));
function marcaB(k, n) { const l = onzeB(k).filter(p => p.p !== 'GOL'), o = []; l.forEach(p => p._w = { ATA: 6, MEI: 3, VOL: 1.2, LAT: 1, ZAG: .8 }[p.p] * forca(p)); for (let g = 0; g < n && l.length; g++) { let r = R() * sum(l.map(p => p._w)), q = l[0]; for (const p of l) if ((r -= p._w) <= 0) { q = p; break; } q.bg = (q.bg || 0) + 1; o.push(q.n); } l.forEach(p => delete p._w); return o; }
function rodadaB(quieto) {
  const C = W.cat, r = C.r++; C.res = [];
  C.lg.forEach((T, k) => { // tabela giratória: 10 clubes, turno e returno
    const fs = T.map(l => l.id === W.meu ? forcaB(k) : forcaAdvB(clube(l.id), k)), ord = [0, ...Array.from({ length: 9 }, (_, i) => (i + r) % 9 + 1)];
    for (let i = 0; i < 5; i++) { let a = ord[i], b = ord[9 - i]; if (r > 8) [a, b] = [b, a]; const x = golsB(fs[a], fs[b], 1.08), y = golsB(fs[b], fs[a], .95); for (const [l, g, s] of [[T[a], x, y], [T[b], y, x]]) { l.j++; l.gp += g; l.gc += s; if (g > s) l.v++; l.p += g > s ? 3 : g === s ? 1 : 0; } if (T[a].id === W.meu || T[b].id === W.meu) { const casa = T[a].id === W.meu, eu = casa ? x : y, ele = casa ? y : x; onzeB(k).forEach(p => { p.bj = (p.bj || 0) + 1; }); C.res[k] = [T[casa ? b : a].id, eu, ele, marcaB(k, eu)]; } }
  });
  if (!quieto && r % 3 === 2) { const ps = C.lg.map((_, k) => `${CATS[k]} em ${posB(k)}º`); noticia(`Base: ${ps.join(', ')}.`); }
  if (C.r === 18) for (let k = 0; k < 3; k++) { const p = posB(k); if (p === 1) { tituloB(`Campeonato ${CATS[k]}`); caixa(nice(ref$() * [.2, .3, .6][k]), 'Base'); if (!quieto) rel('torcida', 2 + k * 2), rel('diretoria', 3); } }
}
function tituloB(n) { W.cat.tit.push([W.ano, n]); W.tec.xp += 40; noticia(`A base é campeã: ${n} ${W.ano}!`, 'tit'); }
const tabB = k => cats().lg[k].slice().sort((a, b) => b.p - a.p || b.v - a.v || (b.gp - b.gc) - (a.gp - a.gc) || b.gp - a.gp), posB = k => tabB(k).findIndex(l => l.id === W.meu) + 1;

/* ---------- copa sub-20, comandada da beira do campo ---------- */
const LANCESB = [
  ['O rival marca lá na frente e a saída de bola está travada.', [['Sair jogando mesmo assim', .25, .22], ['Bola longa para o atacante', .05, -.08], ['Recuar o volante para ajudar', -.08, -.18]]],
  ['Seu camisa 10 está cercado por dois marcadores.', [['Abrir ele na ponta', .18, .02], ['Mandar tabelar por dentro', .3, .2], ['Usar ele de isca e soltar o lateral', .12, .12]]],
  ['A molecada está nervosa e erra passe curto.', [['Conversar com calma', .1, -.12], ['Gritar para acordar o time', .28, .24], ['Mandar tocar de lado até acalmar', -.15, -.22]]],
  ['O lateral adversário sobe e deixa um buraco nas costas.', [['Colocar o mais rápido ali', .32, .1], ['Mandar o ponta acompanhar', -.05, -.2], ['Não mexer em nada', .02, .02]]],
  ['A chuva apertou e o campo virou lama.', [['Chutar de longe', .16, 0], ['Cruzar tudo na área', .2, .12], ['Travar o jogo', -.22, -.25]]],
  ['Um garoto pede para bater todas as faltas.', [['Deixar com ele', .2, 0], ['Manter a jogada ensaiada', .1, -.05], ['Pedir foco na marcação', -.05, -.15]]],
  ['O zagueiro sentiu a perna e quer continuar.', [['Trocar já', -.02, -.1], ['Deixar mais dez minutos', .04, .22], ['Colocar um atacante no lugar', .35, .34]]],
  ['O jogo ficou aberto, lá e cá.', [['Ir para a trocação', .38, .36], ['Povoar o meio', -.05, -.18], ['Segurar os laterais', -.12, -.24]]]];
const forcaCp = () => forcaB(2) * (1 + (W.tec.at.tatica + W.tec.at.motiv - 10) * .006);
function cpComeca() { const c = cats().cp; if (!c.on || c.j) return; c.j = { gh: 0, ga: 0, t: 0, ls: shuffle(LANCESB.map((_, i) => i)).slice(0, 3), log: [] }; onzeB(2).forEach(p => { p.bj = (p.bj || 0) + 1; }); }
/* resolve um terço do jogo com a escolha feita */
function cpJoga(i) {
  const c = W.cat.cp, j = c.j; if (!j || j.t > 2) return; const [, o] = LANCESB[j.ls[j.t]], [nome, at, df] = o[i], a = forcaCp(), b = forcaAdvB(clube(c.adv[c.f]), 2) * (1.01 + c.f * .03), g = golsB(a, b, Math.exp(at) * .36), s = golsB(b, a, Math.exp(df) * .36), adv = clube(c.adv[c.f]).n, q = marcaB(2, g);
  j.gh += g; j.ga += s; const m = () => j.t * 30 + ri(2, 29), l = [...q.map(n => [m(), `Gol de ${n}!`, 1]), ...Array.from({ length: s }, () => [m(), `Gol do ${adv}.`, 0])].sort((x, y) => x[0] - y[0]);
  j.log.push([j.t * 30 + 1, `Sua ordem: ${nome[0].toLowerCase() + nome.slice(1)}.`, 2], ...(l.length ? l : [[m(), pick(['Bola na trave e nada mais.', 'Os goleiros seguraram tudo.', 'Muita luta e pouca chance.', 'Quase! A bola passou raspando.']), 2]])); j.t++; if (j.t === 3 && j.gh !== j.ga) cpFecha();
}
function cpPenal(i) { const j = W.cat.cp.j; if (!j || j.t !== 3 || j.pen) return; const ch = clamp((i ? .52 : .5) + (forcaCp() / forcaAdvB(clube(W.cat.cp.adv[W.cat.cp.f]), 2) - 1) * .3 + (i ? (onzeB(2).some(p => persDe(p)[0] === 'Marrento') ? .1 : -.06) : W.tec.at.treino * .004), .2, .8), ok = R() < ch, x = ri(3, 5), y = ri(1, x - 1); j.pen = ok ? [x, y] : [y, x]; cpFecha(); }
function cpFecha() {
  const C = W.cat, c = C.cp, j = c.j, ok = j.pen ? j.pen[0] > j.pen[1] : j.gh > j.ga, a = clube(c.adv[c.f]).n; j.ok = ok ? 1 : 0; c.h.push([FASESB[c.f], a, j.gh, j.ga, j.pen || 0]); const pl = `${j.gh} x ${j.ga}${j.pen ? `, ${j.pen.join(' a ')} nos pênaltis` : ''}`;
  if (!ok) { c.on = 0; noticia(`${c.n}: a base caiu na fase de ${FASESB[c.f]} para o ${a} (${pl}).`, 'ruim'); return; }
  c.f++; W.tec.xp += 12; const v = nice(ref$() * .15 * c.f); caixa(v, 'Base'); const l = onzeB(2).filter(p => forca(p) < p.pot); if (l.length) { const p = pick(l.slice(0, 5)); p.pot = Math.min(97, p.pot + 1); }
  if (c.f === 4) { c.on = 0; tituloB(c.n); rel('torcida', 9); rel('imprensa', 7); rel('diretoria', 6); caixa(nice(ref$() * 1.5), 'Base'); } else noticia(`${c.n}: a base passou pelo ${a} (${pl}) e vai para a ${FASESB[c.f]}.`.replace('para a quartas', 'para as quartas'), 'bom');
}
function cpAuto() { cpComeca(); while (W.cat.cp.j.t < 3) cpJoga(ri(0, 2)); if (W.cat.cp.j.ok === undefined) cpPenal(ri(0, 1)); const j = W.cat.cp.j, t = `${j.ok ? 'Classificados' : 'Eliminados'}: ${j.gh} x ${j.ga}${j.pen ? `, ${j.pen.join(' a ')} nos pênaltis` : ''}.`; W.cat.cp.j = null; return j.ok && W.cat.cp.f === 4 ? `Campeões! ${t.replace('Classificados: ', '')}` : t; }

/* ---------- semana ---------- */
function semanaBase(sem) {
  const C = cats(), t = W.tec, c = C.cp, custo = sum(C.tc.filter(Boolean).map(custoTc)) / 4.33 + ref$() * .008 * ctb(); caixa(-custo, 'Base');
  if (C.pw > 0) C.pw--; if (C.ob && --C.ob <= 0) { C.ob = 0; meu().ctb = Math.min(5, ctb() + 1); noticia(`Centro de formação pronto: agora no nível ${ctb()}.`, 'bom'); }
  C.pj = C.pj.filter(i => W.base.includes(i));
  for (const p of garotos()) {
    const f = forca(p), k = catDe(p), g = clamp((p.pot - f) * .012, .02, .35) * (.6 + t.at.treino * .03) * [.5, .75, 1][k] * (.76 + .1 * ctb() + (C.tc[k] ? .03 * C.tc[k].nv : -.1) + .07 * estB(k, 'form')) * persDe(p)[2] * (C.pj.includes(p.i) ? 1.4 : 1);
    if (f < p.pot) for (let j = 0; j < 7; j++) if (j || p.p === 'GOL') p.h[j] = clamp(p.h[j] + g * (PESO[p.p][j] > .1 ? 1 : .4), 1, 99);
  }
  while (C.r < 18 && sem >= 9 + C.r * 2) rodadaB();
  if (c.on && !c.j && sem >= SEMB[c.f] && !W.pendEv) { const a = clube(c.adv[c.f]); W.pendEv = { k: 'copinha', c: -9, t: `${c.n}, ${FASESB[c.f]}: o sub-20 enfrenta o ${a.n}. Quer comandar os garotos da beira do campo?` }; }
  // clube maior de olho em quem não tem contrato
  const l = garotos().filter(p => p.a > 15 && !p.fc); if (l.length && R() < .07) { const p = l.sort((a, b) => cpe(b) - cpe(a))[0]; tiraBase(p.i); noticia(`${p.n} saiu de graça: não tinha contrato de formação e assinou com um clube maior.`, 'ruim'); rel('torcida', -2); }
  if (sem === 40) { const v = garotos().filter(p => p.a >= 20); if (v.length) noticia(`Último ano na base: ${v.map(p => p.n).join(', ')}. Suba até dezembro ou eles vão embora.`, 'ruim'); }
  const n = (W.jogou || []).filter(i => W.jog[i] && W.jog[i].cria === W.meu).length; if (n) rel('torcida', Math.min(1.2, n * .35));
}
function tiraBase(id) { W.base.splice(W.base.indexOf(id), 1); if (W.cat) W.cat.pj = W.cat.pj.filter(i => i !== id); delete W.jog[id]; }
/* o clube que formou recebe 5% quando outro clube vende */
function formador(p) { if (p.cria === undefined) return; cada(() => { if (W.meu >= 0 && p.cria === W.meu) { const v = nice(valorDe(p) * .05); caixa(v, 'Clube formador'); noticia(`${p.n}, cria da base, foi vendido de novo: ${din(v)} para o clube.`, 'bom'); } }); }
/* virada do ano: idade, saídas, garotos novos, tabelas e copa novas */
function viraBase() {
  if (W.meu < 0 || W.soCopa) return; const C = cats(), saiu = []; soltaPeneira(); C.pw = 0;
  for (const p of garotos()) { p.a++; p.bj = 0; p.bg = 0; if (p.a > 20) { saiu.push(p.n); tiraBase(p.i); } }
  if (saiu.length) noticia(`${saiu.length > 1 ? 'Passaram' : 'Passou'} da idade e ${saiu.length > 1 ? 'deixaram' : 'deixou'} a base: ${saiu.join(', ')}.`);
  let n = 0; while (n < 7 + ctb() && W.base.length < capB()) { W.base.push(novoGaroto(ri(13, 15), estB(0, 'olhe') * 1.2).i); n++; } if (n) noticia(`${n} garotos novos chegaram à base.`, 'bom');
  const s = garotos().filter(p => p.a > 15 && !p.fc).length; if (s) noticia(`${s} ${s > 1 ? 'garotos precisam' : 'garoto precisa'} de contrato de formação. Sem ele, podem sair de graça.`, 'ruim'); ligasB(); copaB(true);
}

/* ---------- decisões do técnico ---------- */
function promove(id) {
  const p = W.jog[id]; if (!p || !W.base.includes(id)) return 'Ele não está mais na base.'; if (p.a < 16) return `${p.n} tem ${p.a} anos. Só dá para subir a partir dos 16.`;
  W.base.splice(W.base.indexOf(id), 1); const C = cats(); C.pj = C.pj.filter(i => i !== id); p.clube = W.meu; p.cria = W.meu; p.ct = 104; p.sal = nice(salPedido(p) * .7); delete p.fc; meu().el.push(id); rel('torcida', 2); return `${p.n} subiu para o profissional.`;
}
function contrataFc(id) { const p = W.jog[id]; if (!p || p.fc || p.a < 16) return 'Contrato de formação só a partir dos 16 anos.'; const v = custoFc(p); if (W.caixa < v) return 'Falta dinheiro em caixa.'; caixa(-v, 'Base'); p.fc = 1; return `${p.n} assinou contrato de formação.`; }
function contrataTodos() { const l = garotos().filter(p => p.a > 15 && !p.fc).sort((a, b) => cpe(b) - cpe(a)); let n = 0; for (const p of l) if (W.caixa >= custoFc(p)) { contrataFc(p.i); n++; } return n === l.length ? `${n} contrato${n > 1 ? 's' : ''} assinado${n > 1 ? 's' : ''}.` : `${n} de ${l.length} assinados: faltou dinheiro em caixa.`; }
function projeto(id) { const C = cats(); if (C.pj.includes(id)) { C.pj = C.pj.filter(i => i !== id); return `${W.jog[id].n} voltou ao treino normal.`; } if (C.pj.length > 2) return 'Só cabem três projetos especiais. Tire um antes.'; C.pj.push(id); return `${W.jog[id].n} entrou no projeto especial: evolui 40% mais.`; }
function melhoraCt() { const C = cats(), v = custoCt(); if (C.ob) return 'A obra já está em andamento.'; if (ctb() > 4) return 'O centro de formação já está no nível máximo.'; if (W.caixa < v) return `Faltam ${din(v - W.caixa)} em caixa.`; caixa(-v, 'Base'); C.ob = 8 + ctb() * 2; return `Obra começou: fica pronta em ${C.ob} semanas.`; }
function trocaTc(k, t) { const v = custoTc(t); if (W.caixa < v) return 'Falta dinheiro em caixa.'; caixa(-v, 'Base'); cats().tc[k] = t; return `${t.n} assumiu o ${CATS[k]}.`; }
function abrePeneira(t) {
  const C = cats(), [, c, b] = PENEIRAS[t], v = nice(ref$() * c); if (C.tr) return ''; if (C.pw) return `Espere ${C.pw} semana${C.pw > 1 ? 's' : ''} para a próxima peneira.`; if (W.base.length >= capB()) return 'A base está cheia: dispense alguém ou melhore o centro de formação.'; if (W.caixa < v) return 'Falta dinheiro em caixa.';
  caixa(-v, 'Base'); C.pw = 6; C.tr = { v: 3, l: Array.from({ length: 8 }, () => novoGaroto(t === 'festival' ? ri(13, 14) : ri(13, 17), b - 2 + estB(0, 'olhe')).i) }; if (t === 'festival') rel('torcida', 3); return '';
}
function aprova(id) { const C = cats(), T = C.tr; if (!T || !T.l.includes(id) || T.v < 1 || W.base.length >= capB()) return; T.l.splice(T.l.indexOf(id), 1); T.v--; W.base.push(id); if (!T.v || W.base.length >= capB()) soltaPeneira(); }
function soltaPeneira() { const C = W.cat; if (C && C.tr) { C.tr.l.forEach(i => delete W.jog[i]); C.tr = null; } }
