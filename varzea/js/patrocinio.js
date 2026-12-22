/* Patrocínios e TV. Marcas inventadas.
   W.com (de cada técnico) = { ct: contratos por espaço, of: propostas por espaço, tv: pacote escolhido, tvOk, live, v: vitórias no ano, B: receita-base do ano }
   A receita-base (patrocinio(c), em game.js) se divide entre a TV (parteTv) e os quatro espaços da camisa. */
const ESPACOS = { mas: ['Peito', .48, 'o principal da camisa'], cos: ['Costas', .18, 'acima do número'], man: ['Manga', .14, 'nos dois braços'], mat: ['Material esportivo', .2, 'fabrica o uniforme'] };
const TIPOS = {
  fixo: { n: 'Fixo', f: 1, t: () => 'Todo mês a mesma quantia.' },
  meta: { n: 'Por meta', f: .72, t: o => `Mais ${din(o.b)} no fim do ano se ${txtMeta(o)}.` },
  vit: { n: 'Por vitória', f: .6, t: o => `Mais ${din(o.b)} a cada vitória oficial.` },
  longo: { n: 'Dois anos', f: .92, t: o => `Luvas de ${din(o.b)} na assinatura. Vale até o fim de ${o.ate}.` }
};
const MARCAS = [
  ['Padaria Pão Quente', 'Açougue do Nilo', 'Mercadinho Boa Praça', 'Depósito Tijolo Forte', 'Bar da Esquina', 'Oficina do Careca', 'Pet Shop Focinho', 'Academia Suor', 'Gás do Tião', 'Lanches da Dalva'],
  ['Mercados Bom Cesto', 'Construtora Alicerce', 'Cerveja Quintal', 'Laticínios Serra Clara', 'Tintas Arco', 'Viação Ligeirinha', 'Farmácias Alívio', 'Café Terreiro', 'Móveis Encaixe', 'Internet Fio Solto'],
  ['Banco Meridião', 'Seguros Guarita', 'Aéreas Asa Larga', 'Energia Solara', 'Telefonia Alô', 'Automóveis Ligeiro', 'Entregas Já Foi', 'Cartão Moeda', 'Refrigerante Bolha', 'Pneus Asfalto']];
const APOSTAS = ['Bolão do Tonho', 'Palpite Certeiro', 'Aposta Canarinho'], CONFEC = ['Raiz Uniformes', 'Malha do Povo', 'Ginga Esportes', 'Camisa Doze', 'Faixa e Fio', 'Drible Uniformes'];
const PACOTES = {
  bloco: ['Bloco da liga', 'Parte fixa, parte por jogo transmitido e parte pela posição final. Rende mais para quem vai bem.'],
  solo: ['Negociar sozinho', 'Valor fechado o ano todo, conforme sua Negociação. Não ganha por jogo nem por posição, e a imprensa critica.'],
  aberta: ['TV aberta', 'Paga menos, mas passa mais jogos. A torcida gosta e as próximas propostas de patrocínio sobem.']
};
const parteTv = c => { const d = DIV_N(c).id; if (NIVEU[d]) return d[3] === '1' ? .5 : .35; if (NIVES[d]) return d[2] === '1' ? (EST(c).m ? .06 : .12) : 0; return { BRA: .45, BRB: .3, BRC: .12, BRD: .06, RJ1: .12 }[d] || 0; };
const faixaM = () => nv() < 4 ? 0 : nv() < 9 ? 1 : 2, muitos = () => nv() >= 8;
const base$ = () => patrocinio(meu()), tvAno = () => base$() * parteTv(meu()), espaco$ = k => base$() * (1 - parteTv(meu())) * ESPACOS[k][1];
const txtMeta = o => o.vm ? `vencer ${o.vm} jogos` : o.pm === 1 ? `terminar em 1º (${o.dv})` : `terminar entre os ${o.pm} primeiros (${o.dv})`;

/* contratos do técnico no comando; criados na primeira consulta, quando as competições já existem */
function com() { if (!W.com || !W.com.of) iniciaCom(!!(W.com && W.com.novo)); return W.com; }
function iniciaCom(novo) {
  W.com = { ct: {}, of: {}, tv: 'bloco', v: 0, B: base$() }; if (novo) { propostas(); return; }
  for (const k in ESPACOS) W.com.ct[k] = { ...oferta(k, 'fixo'), hu: 60 }; // quem chega no meio do ano herda contratos simples
}
function oferta(k, tipo, marca, valor) {
  const C = W.com, t = W.tec, usa = Object.values(C.ct).concat(Object.values(C.of).flat()).map(x => x.n), livre = l => pick(l.filter(n => !usa.includes(n) && n !== marca).concat(usa.length > 30 ? l : [])) || pick(l);
  const ap = !marca && k !== 'mat' && tipo !== 'longo' && R() < .16, animo = (.85 + t.rel.torcida / 420 + t.rel.imprensa / 1400) * (C.tv === 'aberta' ? 1.08 : 1);
  const o = { k, tp: tipo, n: marca || livre(ap ? APOSTAS : k === 'mat' ? CONFEC : MARCAS[faixaM()]), ate: W.ano + (tipo === 'longo' ? 1 : 0) }, cheio = (valor || espaco$(k) * animo * rnd(.9, 1.12)) * (ap ? 1.3 : 1);
  if (ap) o.ap = 1; o.v = nice(cheio * TIPOS[tipo].f);
  if (tipo === 'vit') o.b = nice(cheio * .44 / (muitos() ? 22 : 9)); if (tipo === 'longo') o.b = nice(cheio * .16);
  if (tipo === 'meta') { o.b = nice(cheio * .6); const p = posicao(DIV_N(meu()).id); if (p && W.obj) { o.pm = Math.max(1, Math.round(p[1] * W.obj.pos * .85)); o.dv = DIV_N(meu()).n; } else o.vm = muitos() ? 22 : 10; }
  return o;
}
function propostas(k0) { const C = W.com; for (const k of k0 ? [k0] : Object.keys(ESPACOS)) if (!C.ct[k]) { const ren = (C.of[k] || []).filter(o => o.ren); C.of[k] = ren; shuffle(Object.keys(TIPOS)).slice(0, 3 - ren.length).forEach(t => C.of[k].push(oferta(k, t))); } }
const vagos = () => Object.keys(ESPACOS).filter(k => !com().ct[k]);

/* ---------- negociar ---------- */
function fechaOferta(k, i) {
  const C = com(), o = C.of[k] && C.of[k][i]; if (!o || C.ct[k]) return 'Essa proposta não vale mais.';
  C.ct[k] = { ...o, hu: o.ren ? 70 : 60 }; delete C.of[k]; if (o.tp === 'longo') caixa(o.b, 'Patrocínio'); rel('diretoria', 2);
  if (o.ap) { rel('torcida', -5); rel('imprensa', -4); } noticia(`${o.n} fechou com o ${meu().n}: ${ESPACOS[k][0].toLowerCase()}, ${din(o.v / 12)} por mês.`, 'bom');
  return o.ap ? `Fechado com ${o.n}. Parte da torcida reclamou de ver aposta na camisa.` : `Fechado com ${o.n}: ${din(o.v / 12)} por mês.`;
}
function pedeMais(k, i) {
  const C = com(), o = C.of[k] && C.of[k][i]; if (!o || o.ped) return 'Essa marca já respondeu.'; o.ped = 1;
  if (sorte('negoc', .3)) { const m = rnd(1.08, 1.2); o.v = nice(o.v * m); if (o.b) o.b = nice(o.b * m); return `${o.n} subiu a proposta para ${din(o.v / 12)} por mês.`; }
  if (R() < .5) { C.of[k].splice(i, 1); return `${o.n} desistiu do negócio.`; } return `${o.n} manteve o valor.`;
}
function escolheTv(p) {
  const C = com(); if (C.tvOk || !parteTv(meu()) || !PACOTES[p]) return 'O pacote de TV já foi definido neste ano.'; C.tv = p; C.tvOk = 1;
  if (p === 'solo') { C.solo = .84 + W.tec.at.negoc * .016; rel('imprensa', -8); return `Contrato próprio: ${din(tvAno() * C.solo)} no ano.`; } if (p === 'aberta') { rel('torcida', 6); return 'Mais jogos na TV aberta. A torcida comemorou.'; } return 'O clube ficou no bloco da liga.';
}
const custoLive = () => nice(base$() * .035);
function ligaLive() { const v = custoLive(); if (com().live) return 'As transmissões já estão no ar.'; if (W.caixa < v) return 'Falta dinheiro em caixa para o equipamento.'; caixa(-v, 'Transmissão'); W.com.live = 1; rel('torcida', 3); return 'Câmera comprada. Os jogos em casa vão passar na internet.'; }

/* ---------- dinheiro ---------- */
const fixoTv = C => C.tv === 'solo' ? C.solo : C.tv === 'aberta' ? .78 : .4;
function semanaCom(sem) {
  const C = com(), tv = tvAno();
  for (const k in ESPACOS) { const o = C.ct[k]; caixa((o ? o.v : espaco$(k) * .5) / 50, 'Patrocínio'); if (o) { o.hu = clamp(o.hu + (W.tec.rel.imprensa - 50) * .012 + (58 - o.hu) * .02, 0, 100); if (o.hu < 15) { delete C.ct[k]; noticia(`${o.n} rompeu o contrato: cansou da má fase do clube.`, 'ruim'); rel('diretoria', -6); propostas(k); } } }
  if (tv) caixa(tv * fixoTv(C) / 50, 'Cota de TV');
  if (sem % 6 === 5 && vagos().length) { propostas(); noticia('Chegaram novas propostas de patrocínio.', 'bom'); }
}
/* este jogo passa na TV? devolve quanto o clube recebe (0 = passa sem pagar por jogo; null = não passa) */
function tvDe(m) {
  if (m.c === 'AMI' || W.noSel || clube(m.h).div.sel || !parteTv(meu())) return null; const c = compDe(m.c), mata = c && c.et[m.e] && c.et[m.e].t === 'K', C = com();
  const p = .36 + (rival(m.h, m.a) ? .2 : clube(m.h).uf === clube(m.a).uf && muitos() ? .1 : 0) + (mata ? .25 : 0) + (C.tv === 'aberta' ? .25 : 0), h = (m.h * 31 + m.a * 57 + m.s * 7 + W.ano * 13) % 100 / 100;
  return h >= p ? null : C.tv === 'bloco' ? nice(tvAno() * .3 / (muitos() ? 24 : 9) * (mata ? 1.5 : 1)) : 0;
}
function jogoCom(m, res, real, esp) {
  const C = com(), v = tvDe(m), tv = v !== null; if (v) caixa(v, 'Cota de TV'); if (tv) m.tv = 1; if (m.c === 'AMI') return;
  if (tv) rel('imprensa', res * 1.2); if (res > 0) C.v++;
  for (const k in C.ct) { const o = C.ct[k]; o.hu = clamp(o.hu + (real - esp) * (tv ? 6 : 4), 0, 100); if (o.tp === 'vit' && res > 0) caixa(o.b, 'Bônus'); }
  if (C.live && !parteTv(meu()) && m.h === W.meu) { caixa(nice(base$() * .0045 * W.tec.rel.torcida / 55), 'Transmissão'); rel('torcida', .4); rel('imprensa', .5); }
}
/* fim do ano: metas e parte da TV pela posição. Roda antes de os clubes mudarem de divisão */
function fechaCom() {
  if (W.meu < 0 || W.soCopa) return; const C = com(), p = posicao(DIV_N(meu()).id), tv = tvAno();
  if (tv && C.tv === 'bloco' && p) { const v = nice(tv * .6 * (1 - (p[0] - 1) / Math.max(1, p[1] - 1))); if (v) { caixa(v, 'Cota de TV'); noticia(`A TV pagou ${din(v)} pela ${p[0]}ª posição.`, 'bom'); } }
  for (const k in C.ct) { const o = C.ct[k]; if (o.tp !== 'meta' || o.pago) continue; o.pago = 1; if (o.vm ? C.v >= o.vm : p && p[0] <= o.pm) { caixa(o.b, 'Bônus'); noticia(`Meta batida: ${o.n} pagou ${din(o.b)}.`, 'bom'); } else noticia(`Meta não batida: ${o.n} não pagou o bônus.`, 'ruim'); }
}
/* começo do ano: contratos vencem, os que ficam são corrigidos pela divisão nova e chegam propostas */
function viraCom() {
  if (W.meu < 0 || W.soCopa) return; const C = com(), q = clamp(base$() / Math.max(1, C.B), .6, 1.6), saiu = []; C.B = base$(); C.v = 0; C.tv = 'bloco'; C.tvOk = 0; delete C.solo; C.of = {};
  for (const k in ESPACOS) { const o = C.ct[k]; if (!o) continue; if (o.ate >= W.ano) { if (Math.abs(q - 1) > .08) { o.v = nice(o.v * q); noticia(`${o.n} corrigiu o contrato: agora ${din(o.v / 12)} por mês.`, q > 1 ? 'bom' : 'ruim'); } continue; } delete C.ct[k]; saiu.push([k, o]); }
  for (const [k, o] of saiu) if (o.hu >= 55 && !o.ap) C.of[k] = [{ ...oferta(k, 'fixo', o.n, espaco$(k) * (1 + (o.hu - 45) / 220)), ren: 1 }];
  propostas(); const n = vagos().length; if (n) noticia(`${n === 1 ? 'Um espaço da camisa está livre' : n + ' espaços da camisa estão livres'}: veja as propostas em Patrocínio.`, 'bom');
}
/* placas em volta do campo */
function placas(c) { const X = c.id === W.meu ? W.com : W.outro && c.id === W.outro.meu ? W.outro.com : null, l = X && X.ct ? Object.values(X.ct).map(o => o.n) : [], n = nivelDe(c), b = MARCAS[n < 4 ? 0 : n < 9 ? 1 : 2]; for (let i = 0; l.length < 5; i++) { const q = b[(c.id + i * 3) % b.length]; if (!l.includes(q)) l.push(q); } return l; }
const mestre = () => W.com && W.com.ct && W.com.ct.mas;
