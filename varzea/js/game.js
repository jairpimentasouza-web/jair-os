/* Carreira: técnico, semana, finanças, mercado, base, temporada e salvamento */
const ATS = { tatica: 'Tática', motiv: 'Motivação', treino: 'Treino', negoc: 'Negociação', olho: 'Olho clínico', disc: 'Disciplina', midia: 'Comunicação' };
const ATD = { tatica: 'Rendimento do time em campo e entrosamento', motiv: 'Preleções, gritos e moral do elenco', treino: 'Evolução dos jogadores', negoc: 'Preços de compra, venda e salários', olho: 'Precisão do potencial e qualidade da peneira', disc: 'Menos faltas, cartões e indisciplina', midia: 'Imprensa, torcida e pressão no juiz' };
const ORIGENS = {
  boleiro: ['Ex-jogador', 'O vestiário respeita quem já calçou chuteira.', { motiv: 4, tatica: 1, disc: 1 }],
  professor: ['Professor de Educação Física', 'Método, paciência e preparo físico.', { treino: 5, disc: 1 }],
  analista: ['Analista de desempenho', 'Vê o jogo em números e espaços.', { tatica: 5, olho: 2, motiv: -1 }],
  lider: ['Líder comunitário', 'Conhece todo mundo no bairro.', { midia: 4, negoc: 2 }],
  olheiro: ['Olheiro de várzea', 'Acha craque em campo de terra.', { olho: 5, negoc: 1 }],
};
const novoTecnico = (n, or) => { const at = { tatica: 5, motiv: 5, treino: 5, negoc: 5, olho: 5, disc: 5, midia: 5 }; for (const k in ORIGENS[or][2]) at[k] += ORIGENS[or][2][k]; return { n, or, id: 38, at, xp: 0, nivel: 1, pts: 4, lic: 0, curso: 0, rep: 5, din: 800, sal: 0, rel: { diretoria: 60, torcida: 55, elenco: 60, imprensa: 50 }, entrosa: 40, tat: novaTatica(), tit: [], j: 0, v: 0, e: 0, d: 0, ptr: 0, carreira: [] }; };
const noticia = (t, k = '') => { W.news.unshift({ a: W.ano, s: Math.floor(W.dia / 2), t, k }); if (W.news.length > 80) W.news.length = 80; };
const DIV_N = c => c.div.sel ? { id: 'SEL', n: 'Seleção', lic: 0 } : c.div.eu ? NIVEU[c.div.eu] : c.div.es && !c.div.br ? NIVES[c.div.es] : NIVEIS[nivelDe(c)];
const mediaDiv = c => { const n = DIV_N(c).id, l = W.clubes.filter(x => DIV_N(x) && !x.div.int && DIV_N(x).id === n); return sum(l.map(x => x.s)) / l.length; };

function assume(id, novo) {
  const c = clube(id); limpaVaga(id); W.meu = id; const t = W.tec; W.caixa = nice(folhaTip(c) * (novo ? 3 : 2.5)); W.fin = {}; W.finAnt = W.finAnt || null; W.base = []; W.obra = null; W.prop = []; W.vit = []; W.com = { novo: !!novo };
  c.preco = ingressoDe(c.s); c._xi = null; t.rel = { diretoria: 60, torcida: 55, elenco: 60, imprensa: t.rel.imprensa }; t.entrosa = 40; t.sal = nice(folhaTip(c) * .06 + 300);
  t.tat = novaTatica(); t.treino = { foco: 'principais', int: 1 }; Object.assign(t.tat, melhorXI(c, t.tat.slots)); t.carreira.push({ a: W.ano, c: c.n, d: DIV_N(c).n }); peneira(6); objetivo();
  elenco(c).forEach(p => { p.ct = Math.max(p.ct, ri(26, 90)); });
  noticia(`${t.n} é o novo técnico do ${c.n}.`, 'bom');
}
const folhaTip = c => sum(elenco(c).map(p => p.sal));
function objetivo() {
  const c = meu(), n = DIV_N(c), l = W.clubes.filter(x => !x.div.int && (DIV_N(x).id === n.id || x.div.es === n.id)).sort((a, b) => b.s - a.s), k = l.indexOf(c) / l.length;
  W.obj = k < .25 ? { t: n.id === 'BRA' || c.div.eu && nivelDe(c) === 10 ? 'Brigar pelo título' : 'Conquistar o acesso', pos: .2 } : k < .65 ? { t: 'Terminar na metade de cima', pos: .5 } : { t: c.div.eu && nivelDe(c) === 9 ? 'Ficar longe dos últimos lugares' : 'Fugir do rebaixamento', pos: .8 };
}
const patrocinio = c => folhaTip2(c) * 12 * .62;
const folhaTip2 = c => 21 * salarioDe(mediaDiv(c) * .5 + c.s * .5) * fatorSal(c);

/* ---------- calendário ---------- */
const jogosMeus = s => (CAL[s] || []).filter(m => !m.ok && (humano(m.h) || humano(m.a)));
function proximo() { for (let s = W.dia; s < fimAno(); s++) { const l = jogosMeus(s).filter(m => W.noSel ? m.h === W.meu || m.a === W.meu : minha(m.h) || minha(m.a)); if (l.length) return l[0]; } return null; }
const dataDe = s => { if (s >= 100) return new Date(W.ano, 11, 13 + Math.floor((s - 100) * 2.4)); const d = new Date(W.ano, 0, 3 + Math.floor(s / 2) * 7 + (s % 2 ? 6 : 3)); d.setDate(d.getDate() - (new Date(W.ano, 0, 3).getDay())); return d; };
const dataTxt = s => dataDe(s).toLocaleDateString('pt-BR', { day: 'numeric', month: 'short' }).replace('.', '');

/* Anda no calendário até ter algo para o técnico resolver. Devolve {t:'jogo'|'evento'|'fim'|...} */
function avanca(umaSemana) {
  let guard = 0; cada(() => trocaCtx(0));
  while (guard++ < 130) {
    if (acha(() => W.pendEv)) return { t: 'evento' };
    if (acha(() => W.demitido)) return { t: 'demitido' };
    if (W.dia >= fimAno()) return { t: 'fim' };
    const l = jogosMeus(W.dia), mm = l.find(m => minha(m.h) || minha(m.a)) || l[0]; if (mm) { if (!minha(mm.h) && !minha(mm.a)) passa(); return { t: 'jogo', m: mm }; }
    const sem = W.dia % 2 === 1; fechaSlot(); if (sem && umaSemana) return acha(() => W.pendEv) ? { t: 'evento' } : { t: 'semana' };
  }
}
function rodada(menos) { (CAL[W.dia] || []).forEach(m => { if (!m.ok && m !== menos && !humano(m.h) && !humano(m.a)) simRapida(m); }); }
function fechaSlot() {
  rodada();
  if (jogosMeus(W.dia).length) return;
  W.comps.slice().forEach(c => { let g = 0; while (avancaComp(c) === false && g++ < 1 && 0); if (c.fim && !c.pago) premia(c); }); marcaMundial(); (CAL[W.dia] || []).forEach(m => { if (!humano(m.h) && !humano(m.a)) delete m.gols; });
  const sem = W.dia % 2 === 1; W.dia++; if (sem && W.dia <= 100) cada(() => { if (W.meu >= 0) semana(); }); if (W.dia === 100 && fimAno() > 100) convocaTodas(); if (W.dia > 100) cada(() => descansoSel(sem));
}
const PREMIO = { LIB: 60, CDB: 40, SUL: 25, BRA: 45, BRB: 14, BRC: 8, BRD: 5, SUP: 8, RJ1: 8, CPR: 3, RJ2: 3, RJ3: 2.4, RJ4: 2.4, RJ5: 2.4, AM1: 5, AM2: 4, CPA: 5 }; // em semanas de folha
for (const p in LIGAS) { PREMIO[p + 1] = 45; PREMIO[p + 2] = 14; PREMIO['C' + p] = 14; } Object.assign(PREMIO, { UCL: 60, UEL: 30, UEC: 18, UES: 8, MUN: 25 });
const PTEC = { LIB: [30, 15], SUL: [20, 10], CDB: [20, 7], BRA: [25, 10], BRB: [5, 3], BRC: [2, 1], BRD: [2, 1], SUP: [5, 0], RJ1: [15, 3], RJ2: [4, 2], RJ3: [3, 1], RJ4: [2, 1], RJ5: [2, 1], AM1: [2, 1], AM2: [1, 0], CPA: [2, 1], CPR: [4, 1] };
const PTIME = { LIB: [20, 15], SUL: [12, 10], CDB: [10, 7], BRA: [12, 10], BRB: [5, 3], BRC: [2, 1], BRD: [2, 1], SUP: [3, 0], RJ1: [5, 3] };
for (const p in LIGAS) { const f = { ENG: 1.2, POR: .6, FRA: .9 }[p] || 1; PTEC[p + 1] = [Math.round(25 * f), Math.round(10 * f)]; PTIME[p + 1] = [Math.round(12 * f), Math.round(8 * f)]; PTEC[p + 2] = [5, 3]; PTIME[p + 2] = [4, 2]; PTEC['C' + p] = [10, 4]; PTIME['C' + p] = [6, 3]; }
Object.assign(PTEC, { UCL: [32, 16], UEL: [20, 10], UEC: [12, 6], UES: [5, 0], MUN: [15, 5] }); Object.assign(PTIME, { UCL: [22, 15], UEL: [12, 8], UEC: [8, 5], UES: [3, 0], MUN: [10, 5] });
for (const u in ESTADOS) { const f = u === 'SP' ? 1.2 : 'MGRS'.includes(u) ? 1 : ESTADOS[u].m ? .5 : .7; PREMIO[u + 1] = 8; PREMIO[u + 2] = PREMIO['CP' + u] = 3; PTEC[u + 1] = [Math.round(14 * f), 3]; PTIME[u + 1] = [Math.round(5 * f), 2]; PTEC[u + 2] = PTEC['CP' + u] = [4, 2]; }
function premia(c) {
  if (c.sel) return premiaSel(c);
  c.pago = 1; if (c.id === 'RJX' || c.id === 'REP' || c.id[0] === 'X') return; const a = clube(c.fim.camp), b = clube(c.fim.vice);
  a.tit.push([W.ano, c.n]); W.camp[c.id] = a.id; const p = PTEC[c.id] || [1, 0], q = PTIME[c.id] || [1, 0]; a.pt += p[0]; b.pt += p[1]; a.tt += q[0]; b.tt += q[1];
  W.hist.push({ a: W.ano, c: c.n, camp: a.n, vice: b.n });
  cada(() => { if (a.id === W.meu || !(a.div.es && (NIVES[c.id] || c.id.startsWith('CP')) && c.id[2] !== '1' && a.uf !== (W.meu >= 0 && meu().uf)) && !a.div.eu && a.div.int !== 2 || W.meu >= 0 && meu().div.eu || ['UCL', 'MUN'].includes(c.id) || LIGAS[c.id.slice(0, 3)] && c.id[3] === '1') noticia(`${a.n} é campeão: ${c.n} ${W.ano}.`, a.id === W.meu ? 'tit' : '');
  for (const [x, k] of [[a, 1], [b, .4]]) if (x.id === W.meu) { const v = nice(folhaTip2(x) / 4.3 * (PREMIO[c.id] || 2) * k); caixa(v, 'Premiação'); if (k === 1) { W.tec.tit.push([W.ano, c.n, x.n]); W.tec.ptr += p[0]; rel('diretoria', 20); rel('torcida', 25); moral(12); W.tec.rep = clamp(W.tec.rep + 4 + nivelDe(x) * .5, 0, 100); W.tec.xp += 120; W.festa = { c: c.n, v }; } else noticia(`Vice-campeonato rendeu ${din(v)} ao ${x.n}.`); } });
}

/* ---------- a semana do clube ---------- */
function semana() {
  const c = meu(), t = W.tec, sem = Math.floor(W.dia / 2), el = elenco(c);
  semanaCom(sem); caixa(-folha() / 4.33, 'Salários'); caixa(-folhaTip2(c) * .045, 'Manutenção'); t.din += t.sal / 4.33;
  if (W.caixa < 0) { rel('diretoria', W.caixa < -folhaTip2(c) ? -3 : -1); if (sem % 4 === 0) { noticia('Caixa no vermelho: a diretoria está preocupada.', 'ruim'); moral(-2); } }
  // treino
  const T = t.treino, k = (.5 + t.at.treino * .045) * [.6, 1, 1.35][T.int];
  for (const p of el) {
    const f = forcaEm(p.h, p.p), id = p.a < 21 ? 1.25 : p.a < 25 ? 1 : p.a < 29 ? .55 : p.a < 32 ? .2 : 0;
    if (p.les) { p.les--; if (!p.les) noticia(`${p.n} está recuperado de lesão.`, 'bom'); }
    else if (T.foco !== 'folga') {
      const g = clamp((p.pot - f) * .013, 0, .28) * id * k * (.7 + p.mo / 250) * (W.jogou && W.jogou.includes(p.i) ? 1.3 : .75) * (T.foco === 'fisico' || T.foco === 'tatico' ? .45 : 1);
      const princ = { GOL: [0], ZAG: [4], LAT: [4, 1], VOL: [4, 2], MEI: [3], ATA: [5] }[p.p], sec = [1, 2, 6], alvo = T.foco === 'principais' ? princ : sec;
      if (g > 0) { const tot = sum(alvo.map(i => PESO[p.p][i])) || .1; alvo.forEach(i => p.h[i] = clamp(p.h[i] + g / tot / alvo.length * (alvo.length > 1 ? .9 : .75), 1, 99)); sec.forEach(i => p.h[i] = clamp(p.h[i] + g * .2, 1, 99)); }
      if (R() < [.001, .004, .011][T.int] && p.en < 75) { p.les = ri(1, 3); noticia(`${p.n} se machucou no treino.`, 'ruim'); }
    }
    if (p.a >= 32) { const q = (p.a - 31) * .009; for (let i = 0; i < 7; i++) if (i === 1 || R() < .5) p.h[i] = Math.max(1, p.h[i] - q * p.h[i] / 45); }
    p.en = clamp(p.en + ({ folga: 50, fisico: 34 }[T.foco] || 38) - T.int * 4 + (p.c.includes('Resistência') ? 4 : 0) - (p.a > 32 ? 4 : 0), 0, 100);
    p.mo = clamp(p.mo + (70 - p.mo) * .04 + (t.rel.elenco - 55) * .015, 5, 100); if (W.jogou && !W.jogou.includes(p.i) && forca(p) > c.s - 2) p.mo = clamp(p.mo - 1.6, 5, 100);
    if (p.ct > 0) { p.ct--; if (p.ct === 3 || p.ct === 0) noticia(p.ct ? `Contrato de ${p.n} termina em 3 semanas.` : `Contrato de ${p.n} acabou: ele não pode ser escalado.`, 'ruim'); }
  }
  if (T.foco === 'tatico') t.entrosa = clamp(t.entrosa + 2 + t.at.tatica * .12, 0, 100); else t.entrosa += (42 + t.at.tatica - t.entrosa) * .03;
  if (T.foco === 'fisico') el.forEach(p => p.en = Math.min(100, p.en + 3));
  // base
  W.base.forEach(i => { const p = W.jog[i], g = clamp((p.pot - forca(p)) * .012, .02, .35) * (.6 + t.at.treino * .03); for (let j = 0; j < 7; j++) if (j || p.p === 'GOL') p.h[j] = clamp(p.h[j] + g * (PESO[p.p][j] > .1 ? 1 : .4), 1, 99); });
  // obra, curso e nível
  if (W.obra && --W.obra.sem <= 0) { const o = W.obra; W.obra = null; if (o.t === 'cap') { c.cap += o.v; noticia(`Obra pronta: ${o.v} lugares novos.`, 'bom'); } else { c.gram = Math.max(1, c.gram - 1); noticia(`Gramado renovado: agora ${GRAM[c.gram].toLowerCase()}.`, 'bom'); } }
  if (t.curso && --t.curso <= 0) { t.lic++; t.curso = 0; t.xp += 60; noticia(`Você concluiu a ${LICENCAS[t.lic].n}!`, 'tit'); }
  if (R() < .012 && c.gram < 4 && sem % 5 === 0) { c.gram++; noticia('O gramado piorou com o uso.', 'ruim'); }
  for (const k in t.rel) t.rel[k] += (52 - t.rel[k]) * .035;
  t.xp += 4; subNivel(); W.arrec = Math.max(0, (W.arrec || 0) - 1); W.jogou = null;
  mercadoIA(sem); semanaEmp(sem); if (W.promessa === 2) W.promessa = 0;
  if (!W.pendEv && R() < .42) sorteiaEvento();
  if (t.rel.diretoria < 8 && !W.demitido && W.dia > 8) demite();
  else if (!W.pendEv && sem % 6 === 0) convite(false); else if (sem % 6 === 3) conviteSel();
  if (W.sel != null) t.din += salarioDe(clube(W.sel).s) * .3 / 4.33;
}
const xpDe = n => 60 + n * 45;
function subNivel() { const t = W.tec; while (t.xp >= xpDe(t.nivel)) { t.xp -= xpDe(t.nivel); t.nivel++; t.pts += 2; noticia(`Você subiu para o nível ${t.nivel} de técnico: 2 pontos para distribuir.`, 'bom'); } }
function sorteiaEvento() {
  const l = shuffle(EVENTOS.filter(e => e.id !== W.ultEv && e.se())); for (const e of l) { let p = null; if (e.p) { p = e.p(); if (!p) continue; } W.pendEv = { id: e.id, p: p ? p.i : 0 }; W.pendEv.t = e.t({ p }); W.ultEv = e.id; return; }
}
function respondeEvento(k) { const v = W.pendEv; W.pendEv = null; if (v.k === 'selecao') return k === 0 ? assumeSel(v.c) : 'Você agradeceu e recusou a seleção.'; if (v.k === 'convite') return k === 0 ? aceitaConvite(v.c) : 'Você agradeceu e ficou.'; const e = EVENTOS.find(x => x.id === v.id); return e.o[k][1]({ p: W.jog[v.p] }); }
function convite(demit) {
  const t = W.tec, cap = W.meu >= 0 ? meu().s : 0, alvo = 9 + t.rep * .8, naEu = W.meu >= 0 && !!meu().div.eu, trocaCont = R() < (naEu ? .25 : .35), l = W.clubes.filter(c => !c.div.int && !c.b2 && (!c.div.eu || t.rep >= 45) && (demit || !!c.div.eu === (naEu !== trocaCont)) && c.div.br !== 'RES' && !humano(c.id) && DIV_N(c).lic <= t.lic && c.s < alvo + 6 && (demit || c.s > cap + 1.5)).sort((a, b) => b.s - a.s);
  if (demit && naEu) { const q = W.clubes.filter(c => c.div.eu && !c.b2 && !humano(c.id) && c.s <= Math.max(meu().s - 2, 63)).sort((a, b) => b.s - a.s).slice(0, 20); return shuffle(q).slice(0, 3); }
  if (!l.length) return demit ? W.clubes.filter(c => c.div.rj === 'AM2' && !humano(c.id)).slice(0, 3) : null; if (demit) return shuffle(l.slice(0, 14)).slice(0, 3);
  if (t.rep < 12 || R() > .4) return null; const c = pick(l.slice(0, 8)); W.pendEv = { k: 'convite', c: c.id, t: `O ${c.n} (${DIV_N(c).n}) quer você como técnico${c.div.eu ? `, ${c.uf === 'POR' ? 'em' : 'na'} ${PAISES[c.uf]}` : ''}. Salário: ${din(nice(folhaTip(c) * .06 + 300))} por mês.` };
}
function aceitaConvite(id) { largaClube(); assume(id, false); return `Bem-vindo ao ${clube(id).n}!`; }
function largaClube() { const c = meu(); W.base.forEach(i => delete W.jog[i]); elenco(c).forEach(p => { p.fora = 0; p.susp = 0; p.ct = Math.max(p.ct, 30); }); c.s = forcaClube(c); c._xi = null; encheElenco(c); W.meu = -1; }
function demite() { W.demitido = 1; W.tec.rep = clamp(W.tec.rep - 8, 1, 100); noticia(`${meu().n} demite ${W.tec.n}.`, 'ruim'); }

/* ---------- mercado ---------- */
const janela = () => { const s = Math.floor(W.dia / 2); return nv() < 5 || s <= 12 || (s >= 26 && s <= 34); };
function pedida(p) { const c = clube(p.clube), base = valorDe(p) * (c && c.el.length < 20 ? 1.6 : 1.15) * (1 + clamp(p.ct, 0, 104) / 520); return nice(base * (1.12 - W.tec.at.negoc * .012)); }
function salPedido(p) { return nice(salarioDe(forca(p)) * Math.max(fatorSal(meu()), amador(meu()) ? .16 : 0) * (1.14 - W.tec.at.negoc * .012) * (p.a < 22 ? .9 : 1)); }
function interesse(p) { const f = forca(p), s = meu().s + W.tec.rep * .05; return f > s + 13 ? 0 : f > s + 7 ? .3 : 1; }
function propoe(id, val, sal, sem) {
  const p = W.jog[id], c = p.clube >= 0 ? clube(p.clube) : null; if (p.emp) return [0, `${p.n} está emprestado até o fim da temporada.`]; if (c && !janela()) return [0, 'A janela de transferências está fechada.'];
  if (meu().el.length >= 34) return [0, 'Elenco cheio: o limite é de 34 jogadores.']; if (val > W.caixa) return [0, 'Não há dinheiro em caixa para essa proposta.'];
  p.recusa = p.recusa || 0; if (p.recusa === W.ano * 100 + Math.floor(W.dia / 2)) return [0, `${p.n} pediu uma semana antes de ouvir nova proposta.`]; const nao = t => { p.recusa = W.ano * 100 + Math.floor(W.dia / 2); return [0, t]; };
  const hum = c && doOutro(c.id);
  if (c && !hum && val < pedida(p) * rnd(.93, 1.02)) return nao(`O ${c.n} recusou. Eles pensam em algo perto de ${din(pedida(p) * rnd(1, 1.08))}.`);
  const it = interesse(p); if (R() > it) return nao(`${p.n} não quer jogar no ${meu().n} neste momento.`); if (sal < salPedido(p) * rnd(.94, 1.01)) return nao(`${p.n} quer ganhar mais: por volta de ${din(salPedido(p) * 1.03)} por mês.`);
  if (hum) return propHum(p, { v: val, sal, ct: sem }, `${W.tec.n} (${meu().n}) oferece ${din(val)} por ${p.n}.`);
  if (c) { c.el.splice(c.el.indexOf(id), 1); c._xi = null; if (c.el.length < 18) encheElenco(c); } else W.livres.splice(W.livres.indexOf(id), 1);
  if (val) caixa(-val, 'Compra de jogadores'); Object.assign(p, { clube: W.meu, sal, ct: sem, mo: 80, fora: 0, susp: 0 }); meu().el.push(id); W.tec.entrosa = clamp(W.tec.entrosa - 2, 0, 100); noticia(`${p.n} (${p.p}, ${forca(p)}) é reforço do ${meu().n}.`, 'bom'); return [1, `${p.n} assinou! Já pode ser escalado.`];
}
function renova(id, sal, sem) { const p = W.jog[id]; if (sal < salPedido(p) * rnd(.92, 1)) { p.mo -= 3; return [0, `${p.n} achou pouco. Ele pensa em ${din(salPedido(p) * 1.03)}.`]; } p.sal = sal; p.ct = sem; p.mo = clamp(p.mo + 8, 0, 100); return [1, `${p.n} renovou por ${sem >= 104 ? '2 anos' : sem >= 52 ? '1 ano' : '6 meses'}.`]; }
function dispensa(id) { const p = W.jog[id], v = nice(p.sal * Math.min(p.ct, 52) / 4.33 * .4); caixa(-v, 'Rescisões'); tiraDoElenco(id); p.clube = -1; p.ct = 0; W.livres.push(id); moral(-1); return `${p.n} foi dispensado. Rescisão: ${din(v)}.`; }
function tiraDoElenco(id) { const c = meu(), t = W.tec.tat; c.el.splice(c.el.indexOf(id), 1); const k = t.xi.indexOf(id); if (k >= 0) t.xi[k] = 0; const r = t.res.indexOf(id); if (r >= 0) t.res.splice(r, 1); completa(); }
function mercadoIA(sem) {
  W.prop = W.prop.filter(x => (x.hum || --x.sem > 0) && W.jog[x.p] && (W.jog[x.p].emp ? W.jog[x.p].emp.d : W.jog[x.p].clube) === W.meu);
  if (janela()) {
    for (const p of elenco(meu())) if (!p.emp && R() < (p.avenda ? .3 : .012) && !W.prop.some(x => x.p === p.i)) {
      const f = forca(p), cs = W.clubes.filter(c => !humano(c.id) && !c.div.int && Math.abs(c.s - f) < 7 && c.el.length < 27); if (!cs.length) continue; const c = pick(cs), v = nice(valorDe(p) * rnd(.75, 1.25) * (p.avenda ? .92 : 1.1) * (1 + W.tec.at.negoc * .012));
      W.prop.push({ p: p.i, c: c.id, v, sem: 3 }); noticia(`${c.n} oferece ${din(v)} por ${p.n}.`, 'prop');
    }
    if (!SEG) for (let k = 0; k < 5; k++) { // transferências entre outros clubes
      const a = pick(W.clubes), b = pick(W.clubes); if (a === b || humano(a.id) || humano(b.id) || a.div.int || b.div.int || a.el.length < 20 || b.el.length > 24 || Math.abs(a.s - b.s) > 9) continue; const p = W.jog[pick(a.el)]; if (!p || p.p === 'GOL' || p.emp) continue;
      a.el.splice(a.el.indexOf(p.i), 1); b.el.push(p.i); p.clube = b.id; a._xi = b._xi = null;
    }
  }
}
function vende(k) { if (W.prop[k].hum) return aceitaHum(k); const x = W.prop[k], p = W.jog[x.p], c = clube(x.c); if (p.emp) { caixa(x.v, 'Venda de jogadores'); delete p.emp; W.prop.splice(k, 1); return `${p.n} fica no ${c.n}: venda por ${din(x.v)}.`; } if (meu().el.length <= 16) return 'Elenco curto demais: mantenha pelo menos 16 jogadores.'; caixa(x.v, 'Venda de jogadores'); tiraDoElenco(p.i); c.el.push(p.i); c._xi = null; p.clube = c.id; p.avenda = 0; p.sal = nice(salarioDe(forca(p)) * fatorSal(c)); p.ct = 100; W.prop.splice(k, 1); if (forca(p) > meu().s + 3) rel('torcida', -5); return `${p.n} vendido ao ${c.n} por ${din(x.v)}.`; }

/* ---------- base ---------- */
function peneira(n) { const c = meu(); for (let k = 0; k < n && W.base.length < 18; k++) { const q = W.tec.at.olho * .35 + gauss(0, 7) + (R() < .06 ? 16 : 0), a = ri(15, 18), pot = clamp(c.s + 5 + q, 12, 96), p = novoJogador(pick(PLANTEL), clamp(c.s * .5 + rnd(0, 6), 4, 60), a, { am: c.s < 30, clube: -2, uf: c.uf }); p.pot = Math.round(Math.max(pot, forca(p) + 2)); p.ct = 0; W.base.push(p.i); } }
const cpe = p => { const e = 9 - W.tec.at.olho * .4, v = (p.i * 9301 % 1000 / 1000 - .5) * 2 * Math.max(1, e); return Math.round(clamp(p.pot + v, forca(p), 99)); };
function promove(id) { const p = W.jog[id]; W.base.splice(W.base.indexOf(id), 1); p.clube = W.meu; p.ct = 104; p.sal = nice(salPedido(p) * .7); meu().el.push(id); return `${p.n} subiu para o profissional.`; }

/* ---------- estádio, ingressos ---------- */
const custoLugar = c => nice(clamp(12 * Math.exp(c.s * .062), 25, 4000));
function obra(t, v) { const c = meu(); if (W.obra) return 'Já existe uma obra em andamento.'; const custo = t === 'cap' ? v * custoLugar(c) : custoGram(c); if (custo > W.caixa) return 'Falta dinheiro em caixa.'; caixa(-custo, 'Obras'); W.obra = { t, v, sem: t === 'cap' ? clamp(Math.round(v / c.cap * 14) + 3, 3, 26) : 3 }; return `Obra contratada: fica pronta em ${W.obra.sem} semanas.`; }
const custoGram = c => nice(folhaTip2(c) * .9);
function publico(m) {
  const H = clube(m.h), A = clube(m.a), tm = tecDe(m.h), pr = tm && H.preco ? H.preco : ingressoDe(H.s), ideal = ingressoDe(H.s), c = compDe(m.c), dec = c && c.et[m.e].t === 'K' ? 1.35 : 1, tf = tm ? .55 + tm.rel.torcida / 100 : 1;
  return Math.round(clamp(H.tor * tf * dec * clamp(.75 + A.s / Math.max(H.s, 8) * .3, .7, 1.7) * Math.pow(ideal / Math.max(pr, 1), 1.15) * rnd(.85, 1.15), 12, H.cap));
}

/* ---------- depois do jogo ---------- */
function encerra(P, seg) { // seg: segunda conta, quando os dois técnicos se enfrentam
  if (clube(P.m.h).div.sel) return encerraSel(P, seg);
  const m = P.m, t = W.tec, S = P.s[P.u], O = P.s[1 - P.u], amist = m.c === 'AMI'; m.gh = P.pl[0]; m.ga = P.pl[1]; m.gols = P.gols.map(g => g.slice(0, 3)); m.ok = 1; m.pub = P.publico; if (P.pen) { m.ph = P.pen[0]; m.pa = P.pen[1]; }
  const gf = P.pl[P.u], gc = P.pl[1 - P.u], res = gf > gc ? 1 : gf === gc ? 0 : -1; W.jogou = [];
  const eraSusp = elenco(meu()).filter(p => p.susp); if (!amist) eraSusp.forEach(p => p.susp--); elenco(meu()).forEach(p => p.fora = 0);
  for (const i of [0, 1]) for (const q of P.todos(i)) {
    const p = q.p, nota = clamp(q.nt + (i === P.u ? res : -res) * .35, 2, 10); q.nota = nota; if (!amist && !seg) { p.j++; p.g += q.g; p.as += q.as; p.nt += nota; }
    if (i === P.u) { p.en = q.en; W.jogou.push(p.i); p.mo = clamp(p.mo + res * 3 + (nota - 6.3) * 2.2, 5, 100); if (!amist) { if (q.am === 1) { p.ca++; if (++p.ac >= 3) { p.ac = 0; p.susp = 1; noticia(`${p.n} levou o terceiro amarelo e está suspenso.`, 'ruim'); } } if (q.verm) { p.cv++; p.susp = 1; noticia(`${p.n} foi expulso e está suspenso.`, 'ruim'); } } }
    if (q.lesao) { p.les = q.lesao; if (i === P.u) noticia(`${p.n} se machucou: ${p.les} semana${p.les > 1 ? 's' : ''} fora.`, 'ruim'); }
  }
  O.c._xi = null; const c = compDe(m.c), copa = c && c.et[m.e].t === 'K' && nivelDe(meu()) > 6, renda = Math.round(P.publico * (tecDe(m.h) ? P.H.preco : ingressoDe(P.H.s)));
  let meuR = m.h === W.meu ? (copa ? renda / 2 : renda) : copa || amist ? renda / 2 : 0; if (meuR) caixa(Math.round(meuR), 'Bilheteria'); m.renda = Math.round(meuR);
  const dif = forcaClube(meu()) - O.c.s + (P.neutro ? 0 : P.u === 0 ? 3 : -3), esp = 1 / (1 + Math.exp(-dif * .12)), real = (res + 1) / 2, peso = amist ? .25 : 1;
  rel('diretoria', (real - esp) * 11 * peso); rel('torcida', ((real - esp) * 12 + (gf >= 3 && res > 0 ? 2 : 0)) * peso); rel('elenco', res * 1.5 * peso); rel('imprensa', (real - esp) * 5 * peso); delete W.veto1;
  jogoCom(m, res, real, esp); if (W.promessa === 1) { rel('torcida', res > 0 ? 6 : -12); W.promessa = 0; } t.entrosa = clamp(t.entrosa + .8, 0, 100);
  if (!amist) { t.j++; res > 0 ? t.v++ : res ? t.d++ : t.e++; const pt = res > 0 ? 1 + Math.round(nv() / 3) + (P.u ? 1 : 0) : 0; t.ptr += pt; meu().pt += pt; t.xp += res > 0 ? 26 : res === 0 ? 13 : 7; t.rep = clamp(t.rep + (real - esp) * 1.1 * (1 - t.rep / 130) + (res > 0 ? .12 : 0), 1, clamp(20 + nv() * 9, 20, 100)); W.vit.unshift(res); W.vit.length = Math.min(W.vit.length, 6); }
  subNivel(); completa(); return { res, esp };
}
/* corrige a escalação: tira quem não pode jogar e completa */
function completa() {
  const c = meu(), t = W.tec.tat, us = new Set(); t.xi = t.xi.map(i => { const p = W.jog[i]; if (p && (W.noSel ? meu().el.includes(i) : p.clube === W.meu) && apto(p) && !us.has(i)) { us.add(i); return i; } return 0; }); t.res = t.res.filter(i => { const p = W.jog[i]; if (p && (W.noSel ? meu().el.includes(i) : p.clube === W.meu) && apto(p) && !us.has(i)) { us.add(i); return true; } return false; });
  const livres = elenco(c).filter(p => apto(p) && !us.has(p.i)); t.xi.forEach((i, k) => { if (i) return; const [l, d] = t.slots[k], ro = funcao(l, d), cand = livres.concat(t.res.map(x => W.jog[x])).sort((a, b) => efet(b, ro, l) - efet(a, ro, l))[0]; if (!cand) return; t.xi[k] = cand.i; const a = livres.indexOf(cand); if (a >= 0) livres.splice(a, 1); else t.res.splice(t.res.indexOf(cand.i), 1); });
  livres.sort((a, b) => forca(b) - forca(a)); if (!t.res.some(i => W.jog[i].p === 'GOL')) { const g = livres.findIndex(p => p.p === 'GOL'); if (g >= 0) t.res.unshift(livres.splice(g, 1)[0].i); } while (t.res.length < 9 && livres.length) t.res.push(livres.shift().i);
}
function emergencia(m) { // garante um time mínimo em campo
  if (m && !meu().div.sel) vetaEmp(m); if (meu().div.sel) { if (elenco(meu()).filter(apto).length < 14) convoca(meu()); return completa(); }
  const c = meu(), l = elenco(c).filter(apto); let n = 0; while (l.length + n < 13 || !l.some(p => p.p === 'GOL') && n < 1) { const p = novoJogador(!l.some(p => p.p === 'GOL') && n === 0 ? 'GOL' : pick(PLANTEL), c.s * .75, ri(18, 30), { clube: c.id, am: 1 }); p.sal = nice(salarioDe(c.s * .7) * fatorSal(c) * .6); p.ct = 26; c.el.push(p.i); n++; } if (n) noticia(`Faltou gente: ${n} jogador${n > 1 ? 'es' : ''} da vizinhança completou o elenco.`); completa();
}

/* ---------- fim de temporada ---------- */
function fimTemporada() {
  cada(() => { trocaCtx(0); fechaCom(); });
  const cor = compDe('BRA').et[0], r = id => { const c = compDe(id); return rank(c.et[0], 0); }, N = {}; NIVEIS.concat(Object.values(NIVEU), Object.values(NIVES)).forEach(n => N[n.id] = n.n);
  const antes = [], br = {}, rj = {};
  cada(() => antes.push(DIV_N(meu()).id)); W.camp.BRArank = rank(cor, 0);
  const A = r('BRA'), B = r('BRB'), C = r('BRC'), sB = compDe('BRB').sobe, sC = compDe('BRC').sobe, sD = compDe('BRD').sobe;
  A.slice(-4).forEach(i => br[i] = 'BRB'); sB.forEach(i => br[i] = 'BRA'); B.slice(-4).forEach(i => br[i] = 'BRC'); sC.forEach(i => br[i] = 'BRB'); C.slice(-4).forEach(i => br[i] = 'BRD'); sD.forEach(i => br[i] = 'BRC');
  // estadual: classificação geral do Carioca
  const c1 = compDe('RJ1'), x = rank(compDe('RJX').et[0], 0), ord = [c1.fim.camp, c1.fim.vice, ...c1.et[2].pe, ...c1.et[1].pe, ...x]; rj[x[3]] = 'RJ2';
  const c2 = compDe('RJ2'), rep = compDe('REP'); rj[c2.fim.camp] = 'RJ1'; if (rep && rep.fim && rep.fim.camp !== x[2]) { rj[c2.fim.vice] = 'RJ1'; rj[x[2]] = 'RJ2'; }
  const baixo = (id, n, para) => { const l = rank(compDe(id).et[0], 0); l.slice(-n).forEach(i => rj[i] = para); }; const sobe = (id, para) => { const c = compDe(id), l = [c.fim.camp, c.fim.vice]; const fora = []; for (const i of l) if (id === 'AM1' && !profDe(i)) fora.push(i); else rj[i] = para; rank(c.et[0], 0).filter(i => !l.includes(i) && profDe(i)).slice(0, fora.length).forEach(i => rj[i] = para); return fora; };
  sobe('RJ3', 'RJ2'); sobe('RJ4', 'RJ3'); sobe('RJ5', 'RJ4'); const veto = sobe('AM1', 'RJ5'); sobe('AM2', 'AM1'); baixo('RJ2', 2, 'RJ3'); baixo('RJ3', 2, 'RJ4'); baixo('RJ4', 2, 'RJ5'); baixo('RJ5', 2, 'AM1'); baixo('AM1', 2, 'AM2');
  const pr = premios(), ant = W.clubes.map(c => ({ ...c.div })); for (const i in rj) clube(+i).div.rj = rj[i]; for (const i in br) clube(+i).div.br = br[i]; const eu = viraEuropa(); for (const i in eu) clube(+i).div.eu = eu[i];
  equilibraRJ();
  // vagas do RJ na Série D: melhores do Carioca sem divisão nacional
  const nac = i => ['BRA', 'BRB', 'BRC'].includes(clube(i).div.br), vagas = ord.filter(i => !nac(i)).slice(0, 5); W.camp.rj1top = ord.filter(i => !nac(i)).slice(0, 4);
  W.clubes.forEach(c => { if (c.uf === 'RJ' && c.div.br === 'BRD') delete c.div.br; }); vagas.forEach(i => clube(i).div.br = 'BRD');
  viraEstaduais(C.slice(-4));
  let D = W.clubes.filter(c => c.div.br === 'BRD'); if (D.length > 96) D.filter(c => c.uf !== 'RJ').sort((a, b) => !!a.div.es - !!b.div.es || a.s - b.s).slice(0, D.length - 96).forEach(c => { if (c.div.es) delete c.div.br; else c.div.br = 'RES'; }); if (D.length < 96) W.clubes.filter(c => c.div.br === 'RES' || c.div.es && !c.div.br).sort((a, b) => !!a.div.es - !!b.div.es || b.s - a.s).slice(0, 96 - D.length).forEach(c => c.div.br = 'BRD');
  const ordN = Object.fromEntries(NIVEIS.concat(Object.values(NIVEU), Object.values(NIVES)).map(n => [n.id, NIV(n.id)])), rs = []; let vez = 0;
  cada(() => {
  const pais = meu().uf, mov = [], de = antes[vez];
  W.clubes.forEach(c => { for (const k of meu().div.eu ? ['eu'] : ['br', 'rj', 'es']) { if (k !== 'br' && c.uf !== pais) continue; const a = ant[c.id][k], b = c.div[k]; if (a !== b && !(k === 'br' && c.uf !== pais && (!a || !b || a === 'RES' || b === 'RES'))) mov.push([c.id, b && a ? ordN[b] > ordN[a] : !!b, b ? N[b] : 'sem divisão nacional']); } });
  const depois = DIV_N(meu()).id, sub = ordN[depois] - ordN[de], res = { ano: W.ano, mov, pr: { bra: pr.bra, div: pr.div[vez] }, sub, para: N[depois], veto: veto.includes(W.meu), de: N[de], pos: posicao(de) }; vez++;
  if (sub > 0) { rel('diretoria', 25); rel('torcida', 25); W.tec.rep = clamp(W.tec.rep + 7, 0, 100); W.tec.xp += 100; } else if (sub < 0) { rel('diretoria', -28); rel('torcida', -25); W.tec.rep = clamp(W.tec.rep - 5, 1, 100); }
  else if (res.pos && W.obj) { const ok = res.pos[0] / res.pos[1] <= W.obj.pos; rel('diretoria', ok ? 10 : -12); res.obj = ok; }
  W.tec.carreira.push({ a: W.ano, c: meu().n, d: N[de], p: res.pos && res.pos[0] }); rs.push(res); });
  fechaAnoSel(); novaTemporada(rs.map(r => r.sub)); rs[0].outro = rs[1]; return rs[0];
}
function posicao(div) { const c = compDe(div); if (!c) return null; for (let g = 0; g < c.et[0].g.length; g++) { const l = rank(c.et[0], g), k = l.indexOf(W.meu); if (k >= 0) return [k + 1, l.length]; } return null; }
function equilibraRJ() { // mantém o tamanho de cada divisão estadual
  const T = { RJ1: 12, RJ2: 12, RJ3: 12, RJ4: 10, RJ5: 12, AM1: 12, AM2: 12 }, k = Object.keys(T);
  for (let i = 0; i < k.length - 1; i++) { const l = () => W.clubes.filter(c => c.div.rj === k[i]).sort((a, b) => a.s - b.s); while (l().length > T[k[i]]) (l().find(c => !humano(c.id))).div.rj = k[i + 1]; while (l().length < T[k[i]]) { const b = W.clubes.filter(c => c.div.rj === k[i + 1] && !humano(c.id)).sort((a, b) => b.s - a.s)[0]; b.div.rj = k[i]; } }
}
function premios() {
  const melhores = (l, min) => { const el = l.flatMap(elenco).filter(p => p.j >= min); const o = {}; for (const pos of POS) o[pos] = el.filter(p => p.p === pos).sort((a, b) => b.nt / b.j - a.nt / a.j)[0]; const ouro = Object.values(o).filter(Boolean).sort((a, b) => b.nt / b.j - a.nt / a.j)[0], art = el.slice().sort((a, b) => b.g - a.g)[0], f = p => p && { n: p.n, c: clube(p.clube)?.n || '', m: +(p.nt / p.j).toFixed(2), g: p.g, i: p.i }; for (const p of [ouro, art]) if (p) { p.ouro = (p.ouro || 0) + 1; p.st = 1; } return { pos: Object.fromEntries(POS.map(k => [k, f(o[k])])), ouro: f(ouro), art: f(art) }; };
  const bra = melhores(W.clubes.filter(c => c.div.br === 'BRA'), 16), l = [], feito = {};
  cada(() => { const div = DIV_N(meu()); l.push(nivelDe(meu()) < 10 || meu().div.eu ? feito[div.id] ??= { n: div.n, ...melhores(W.clubes.filter(c => !c.div.int && c.div.br !== 'RES' && (DIV_N(c).id === div.id || c.div.es === div.id && nivelDe(c) < 8)), 8) } : null); }); return { bra, div: l };
}
function novaTemporada(subs) {
  fimEmp(); W.ano++; W.dia = 0; cada(() => { delete W.veto1; W.finAnt = W.fin; W.fin = {}; W.prof = nv() >= 2 ? 1 : W.prof; W.tec.id++; });
  for (const c of W.clubes) {
    if (c.div.sel) continue; const eu = humano(c.id), n = nivelDe(c), al = eu ? 0 : mediaDiv2(c);
    if (!eu) { c.s = clamp(c.s + (al - c.s) * .22 + gauss(0, 1.3), 5, c.div.eu ? 95 : 91); if (c.div.int) c.s = clamp(c.s + gauss(0, .8), 50, 86); if (c.b2) c.s = Math.min(c.s, 64); }
    for (const p of elenco(c)) {
      p.a++; p.tot.j += p.j; p.tot.g += p.g; Object.assign(p, { j: 0, g: 0, as: 0, nt: 0, ca: 0, cv: 0, ac: 0 }); if (eu) { p.en = 100; continue; }
      p.les = 0; p.susp = 0; p.ct = ri(30, 100); const f = forcaEm(p.h, p.p), g = p.a < 30 ? (p.pot - f) * (p.a < 22 ? .28 : p.a < 26 ? .2 : .08) : p.a > 32 ? -(p.a - 31) * .8 : 0, k = (f + g) / f; for (let i = 0; i < 7; i++) if (i || p.p === 'GOL') p.h[i] = clamp(p.h[i] * k, 1, 99);
    }
    if (!eu) { for (const p of elenco(c)) { const f = forca(p); if (p.a > 37 || p.a > 33 && R() < .3 || f < c.s - 13 || f > c.s + 11 && R() < .6) { c.el.splice(c.el.indexOf(p.i), 1); if (f > c.s + 11 && p.a < 33) { p.clube = -1; p.ct = 0; W.livres.push(p.i); } else delete W.jog[p.i]; } } c._xi = null; if (c.div.int === 1) W._int = 1; encheElenco(c); delete W._int; } else { const s = forcaClube(c); c.s = s * .7 + c.s * .3; }
    c.tor = c.tor * .7 + torcidaDe(c.s) * .3 * (eu ? .8 + tecDe(c.id).rel.torcida / 250 : 1); if (!eu && c.tor * 1.3 > c.cap && n < 8) c.cap = nice(c.tor * 1.4);
  }
  const dl = new Set(shuffle(W.livres).slice(0, Math.max(0, W.livres.length - 90))); dl.forEach(i => delete W.jog[i]); W.livres = W.livres.filter(i => !dl.has(i)); W.livres.forEach(i => { W.jog[i].a++; }); W.livres = W.livres.filter(i => { if (W.jog[i].a > 37) { delete W.jog[i]; return false; } return true; }); novosLivres(60);
  cada(() => { W.base.forEach(i => W.jog[i].a++); W.base = W.base.filter(i => { if (W.jog[i].a > 21) { noticia(`${W.jog[i].n} passou da idade e deixou a base.`); delete W.jog[i]; return false; } return true; }); peneira(5); noticia('A peneira trouxe garotos novos para a base.', 'bom'); });
  let k = 0; cada(() => { if (subs[k++]) meu().preco = ingressoDe(mediaDiv(meu()) * .5 + meu().s * .5); ajustaSel(); }); montaTemporada(); cada(() => { objetivo(); completa(); W.prop = []; viraCom(); });
}
let _md = {};
function mediaDiv2(c) { if (c.div.int) return c.b ? c.b * .5 + c.s * .5 : c.s; if (c.div.eu) return BASEU[c.div.eu] * .35 + c.b * .65; if (c.div.es && !c.div.br) return EST(c).b[c.div.es[2] - 1]; const id = DIV_N(c).id; const base = { BRA: 78, BRB: 66, BRC: 56, BRD: 44, RJ1: 48, RJ2: 41, RJ3: 33, RJ4: 26, RJ5: 21, AM1: 16, AM2: 11 }[c.div.br === 'RES' ? 'BRD' : id]; return base; }

/* ---------- profissionalização ---------- */
const custoProf = () => nice(folhaTip2(meu()) * 9);
function profissionaliza() { const v = custoProf(); if (W.caixa < v) return 'Falta dinheiro em caixa para a filiação profissional.'; caixa(-v, 'Filiação'); W.prof = 1; rel('diretoria', 8); rel('torcida', 8); return 'Clube filiado como profissional! Se conquistar o acesso, a Série C é sua.'; }
const ARREC = [['Rifa', 1.1, 0], ['Churrasco beneficente', 1.7, .25], ['Festa junina', 2.4, .45]];
function arrecada(k) { if (W.arrec) return `Aguarde ${W.arrec} semana${W.arrec > 1 ? 's' : ''} para pedir de novo à comunidade.`; const [n, m, risco] = ARREC[k]; W.arrec = 5; if (R() < risco - W.tec.at.midia * .015) { const v = nice(ref$() * .5); caixa(-v, 'Eventos'); return `${n}: choveu, pouca gente foi e o prejuízo foi de ${din(v)}.`; } const v = nice(ref$() * m * rnd(.8, 1.3) * (.6 + W.tec.rel.torcida / 120)); caixa(v, 'Eventos'); return `${n} rendeu ${din(v)}!`; }

/* ---------- amistosos ---------- */
function marcaAmistoso(id) {
  let s = -1; for (let k = W.dia; k < SLOTS; k++) if (k % 2 === 0 && !(CAL[k] || []).some(m => [m.h, m.a].includes(W.meu) || [m.h, m.a].includes(id))) { s = k; break; } if (s < 0) return 'Não há data livre.';
  const c = clube(id); if (c.s > meu().s + 14 + W.tec.at.negoc * .8) return `O ${c.n} recusou: não vê vantagem no jogo.`; if (R() < .15) return `O ${c.n} não tem data.`; let a = compDe('AMI'); if (!a) { a = novaComp('AMI', 'Amistoso', 20); a.et.push({ t: 'A', n: 'Amistoso', j: [] }); a.fim = { camp: 0, vice: 0 }; a.pago = 1; }
  const m = { h: W.meu, a: id, s, c: 'AMI', e: 0 }; a.et[0].j.push(m); poeCal(m); return `Amistoso marcado contra o ${c.n}: ${dataTxt(s)}, no seu campo.`;
}

/* ---------- salvamento (IndexedDB) ---------- */
const BD = () => new Promise((ok, no) => { const r = indexedDB.open('varzea', 1); r.onupgradeneeded = () => r.result.createObjectStore('s'); r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error); });
const texto = () => JSON.stringify(W);
async function salva(slot) { try { const b = await BD(); await new Promise((ok, no) => { const t = b.transaction('s', 'readwrite'); t.objectStore('s').put({ w: texto(), em: Date.now(), r: `${W.outro ? [W, W.outro].map(o => `${o.tec.n} (${o.meu >= 0 ? clube(o.meu).n : 'sem clube'})`).sort().join(' e ') : `${W.tec.n}, ${W.meu >= 0 ? meu().n : 'sem clube'}`}, ${W.ano}` }, slot); t.oncomplete = ok; t.onerror = () => no(t.error); }); return true; } catch (e) { return false; } }
async function leSlots() { try { const b = await BD(), o = {}; await new Promise((ok, no) => { const t = b.transaction('s').objectStore('s').openCursor(); t.onsuccess = () => { const c = t.result; if (c) { o[c.key] = c.value; c.continue(); } else ok(); }; t.onerror = no; }); return o; } catch (e) { return {}; } }
function carrega(txt) { const w = JSON.parse(txt, (k, v) => typeof v === 'string' ? v.replace(/[<>"]/g, '') : v); if (!w || !Array.isArray(w.clubes) || !w.jog || !w.tec) throw Error('arquivo inválido'); for (const c of w.clubes) { for (const k of ['c1', 'c2']) if (!/^#[0-9a-f]{6}$/i.test(c[k])) c[k] = '#888888'; if (c.img && !/^data:image\/(png|jpeg|webp);base64,[A-Za-z0-9+/=]+$/.test(c.img)) delete c.img; }
  W = w; const vn = W.clubes.find(c => c.n === 'Vila Nova-MG'); if (vn) vn.n = 'Villa Nova-MG'; poeEuropa(); poeSelecoes(); poeEstaduais(); refazCal(); }
