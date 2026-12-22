/* Empréstimos até o fim da temporada.
   p.emp = { d: clube dono, s: parte do salário paga por quem recebe (0 a 1), op: preço da opção de compra (0 = sem), f: força na saída, j, g: jogos e gols antes } */
const semRest = () => Math.ceil((SLOTS - W.dia) / 2);
const pagoPor = p => p.emp ? p.emp.s : 1;
const emprestados = () => Object.values(W.jog).filter(p => p.emp && p.emp.d === W.meu); // meus, jogando fora
const recebidos = () => elenco(meu()).filter(p => p.emp);
const MAXREC = 5, MAXEMP = 8;
const corte11 = c => elenco(c).map(forca).sort((a, b) => b - a)[10] || 0;
const moveJog = (p, para) => { const c = clube(p.clube); if (c.id === W.meu) tiraDoElenco(p.i); else { c.el.splice(c.el.indexOf(p.i), 1); c._xi = null; } para.el.push(p.i); para._xi = null; p.clube = para.id; p.avenda = 0; p.fora = 0; };
const fichaEmp = (p, s, op) => ({ d: p.clube, s, op, f: forca(p), j: p.j, g: p.g });

/* ---------- pegar emprestado ---------- */
/* por que não dá para pedir; '' quando o dono conversa */
function motivoEmp(p, corte) {
  const c = p.clube >= 0 ? clube(p.clube) : null; if (!c) return 'Ele não tem clube.'; if (p.emp) return 'Ele já está emprestado até o fim da temporada.';
  const f = forca(p); if (doOutro(c.id)) return interesse(p) === 0 ? `${p.n} não quer jogar no ${meu().n} neste momento.` : ''; if (f >= (corte ?? corte11(c)) && p.a > 18) return `O ${c.n} não empresta titular.`;
  if (c.el.length <= 18) return `O ${c.n} está com o elenco curto.`; if (f < meu().s - 9) return `O ${c.n} só empresta para quem vai dar jogo a ele.`;
  if (f > meu().s + 6 || interesse(p) === 0) return `${p.n} não quer jogar no ${meu().n} neste momento.`; return '';
}
const opcaoEmp = p => nice(pedida(p) * 1.15);
const taxaEmp = (p, s, op) => nice(valorDe(p) * ((s < 1 ? .08 : .03) + (op ? .03 : 0)) * semRest() / 50 * (1.12 - W.tec.at.negoc * .012));
function pegaEmp(id, s, op) {
  const p = W.jog[id]; if (!janela()) return [0, 'A janela de transferências está fechada.']; const nao = motivoEmp(p); if (nao) return [0, nao];
  if (recebidos().length >= MAXREC) return [0, `O limite é de ${MAXREC} jogadores emprestados no elenco.`]; if (meu().el.length >= 34) return [0, 'Elenco cheio: o limite é de 34 jogadores.'];
  const sem = W.ano * 100 + Math.floor(W.dia / 2); if (p.recusa === sem) return [0, `O ${clube(p.clube).n} pediu uma semana para pensar.`];
  const v = taxaEmp(p, s, op); if (v > W.caixa) return [0, 'Não há dinheiro em caixa para a taxa.'];
  if (doOutro(p.clube)) return propHum(p, { emp: 1, s, op: op ? opcaoEmp(p) : 0, v }, `${W.tec.n} (${meu().n}) pede ${p.n} emprestado: taxa de ${din(v)} e paga ${s * 100}% do salário${op ? `, com opção de compra por ${din(opcaoEmp(p))}` : ''}.`);
  if (R() > (s < 1 ? .7 : .9) * Math.max(interesse(p), .5)) { p.recusa = sem; return [0, `O ${clube(p.clube).n} recusou desta vez. Tente de novo na semana que vem.`]; }
  const c = clube(p.clube), preco = op ? opcaoEmp(p) : 0; if (v) caixa(-v, 'Empréstimos'); const e = fichaEmp(p, s, preco); moveJog(p, meu()); p.emp = e; p.ct = Math.max(p.ct, semRest() + 2); p.mo = 78; p.susp = 0; W.tec.entrosa = clamp(W.tec.entrosa - 1.5, 0, 100);
  noticia(`${p.n} (${p.p}, ${forca(p)}) chega emprestado pelo ${c.n} até o fim do ano.`, 'bom'); return [1, `${p.n} chegou por empréstimo! Já pode ser escalado.`];
}
function compraEmp(id) { const p = W.jog[id], v = p.emp && p.emp.op; if (!v) return 'Este empréstimo não tem opção de compra.'; if (v > W.caixa) return 'Não há dinheiro em caixa para a compra.'; caixa(-v, 'Compra de jogadores'); delete p.emp; p.ct = 104; p.sal = Math.max(p.sal, salPedido(p)); p.mo = clamp(p.mo + 10, 0, 100); noticia(`${p.n} agora é do ${meu().n} em definitivo.`, 'bom'); return `Compra feita: ${p.n} assinou por 2 anos.`; }
function devolve(id) { const p = W.jog[id]; if (meu().el.length <= 14) return 'Elenco curto demais para devolver.'; const c = clube(p.emp.d); moveJog(p, c); delete p.emp; return `${p.n} voltou para o ${c.n}.`; }

/* ---------- emprestar ---------- */
/* clubes interessados: a lista só muda de um mês para o outro */
function interessados(p) {
  const f = forca(p), mes = Math.floor(W.dia / 8) + W.ano * 13, h = c => ((c.id * 7919 + p.i * 104729 + mes * 1299709) % 9973) / 9973, eu = !!meu().div.eu;
  return W.clubes.filter(c => !humano(c.id) && !c.div.int && !c.b2 && !!c.div.eu === eu && c.el.length < 27 && c.s > f - 9 && c.s < f + 7).sort((a, b) => h(a) - h(b)).slice(0, 4)
    .map(c => ({ c, s: f > c.s ? 1 : h(c) * 1e4 % 2 < 1 ? .5 : .75, tit: f >= elenco(c).filter(q => q.p === p.p).map(forca).sort((a, b) => b - a)[p.p === 'GOL' ? 0 : 1] })).sort((a, b) => b.tit - a.tit);
}
function empresta(id, cid) {
  const p = W.jog[id], x = p.clube === W.meu && !p.emp && interessados(p).find(q => q.c.id === cid); if (!x) return 'Esse clube desistiu.'; if (!janela()) return 'A janela de transferências está fechada.';
  if (meu().el.length <= 16) return 'Elenco curto demais: mantenha pelo menos 16 jogadores.'; if (emprestados().length >= MAXEMP) return `O limite é de ${MAXEMP} jogadores emprestados.`;
  if (p.ct <= semRest()) return `O contrato de ${p.n} acaba antes do fim do ano. Renove primeiro.`;
  W.prop = W.prop.filter(q => q.p !== id); const e = fichaEmp(p, x.s, 0); moveJog(p, x.c); p.emp = e; p.susp = 0; noticia(`${p.n} vai jogar emprestado no ${x.c.n}.`); return `${p.n} emprestado ao ${x.c.n} até o fim do ano.`;
}
function chamaVolta(id) { const p = W.jog[id]; if (!janela()) return 'Só dá para chamar de volta com a janela aberta.'; if (meu().el.length >= 34) return 'Elenco cheio: o limite é de 34 jogadores.'; W.prop = W.prop.filter(q => q.p !== id); return volta(p) + ' Já pode ser escalado.'; }
function volta(p) { const e = p.emp, c = clube(p.clube), f = forca(p); moveJog(p, clube(e.d)); delete p.emp; p.en = 100; p.mo = 70; const t = `${p.n} voltou do ${c.n}: ${p.j - e.j} jogos, ${p.g - e.g} gols, força ${e.f} para ${f}.`; noticia(t, 'bom'); return t; }

/* ---------- toda semana ---------- */
function semanaEmp(sem) {
  for (const p of emprestados()) {
    const c = clube(p.clube), f = forcaEm(p.h, p.p), joga = escalaIA(c).xi.includes(p.i); const h = doOutro(c.id); if (!h) { if (p.les) p.les--; if (p.ct > 0) p.ct--; } // no clube do outro técnico, quem cuida é ele
    const g = h ? 0 :  clamp((p.pot - f) * .013, 0, .28) * (p.a < 21 ? 1.25 : p.a < 25 ? 1 : p.a < 29 ? .55 : 0) * (joga ? 1.05 : .55); if (g > 0) { const k = (f + g) / f; for (let i = 0; i < 7; i++) if (i || p.p === 'GOL') p.h[i] = clamp(p.h[i] * k, 1, 99); }
    if (sem % 8 === 5) noticia(`Emprestado: ${p.n} tem ${p.j - p.emp.j} jogos e ${p.g - p.emp.g} gols no ${c.n}. Força ${forca(p)}.`);
    if (sem === 45 && !h && p.j - p.emp.j >= 12 && R() < .5) { const v = nice(valorDe(p) * rnd(.9, 1.2)); W.prop.push({ p: p.i, c: c.id, v, sem: 5 }); noticia(`O ${c.n} gostou de ${p.n} e oferece ${din(v)} para ficar com ele.`, 'prop'); }
  }
  if (sem === 43) for (const p of recebidos()) noticia(`O empréstimo de ${p.n} acaba no fim do ano.${p.emp.op ? ` A opção de compra custa ${din(p.emp.op)}.` : ''}`);
  if (SEG || !janela() || sem > 34 || sem % 2) return;
  for (let k = 0; k < 45; k++) { // garotos sem espaço, entre os outros clubes
    const a = pick(W.clubes), b = pick(W.clubes); if (a === b || humano(a.id) || humano(b.id) || a.div.int || b.div.int || b.b2 || !!a.div.eu !== !!b.div.eu || a.el.length < 21 || b.el.length > 24) continue;
    const xi = escalaIA(a).xi, p = elenco(a).find(q => q.a < 24 && q.p !== 'GOL' && !q.emp && !xi.includes(q.i) && Math.abs(forca(q) - b.s) < 6); if (!p) continue; const e = fichaEmp(p, 1, 0); moveJog(p, b); p.emp = e;
  }
}
/* fim da temporada: todo mundo volta para o dono */
function fimEmp() {
  cada(() => { for (const p of Object.values(W.jog)) if (p.emp) { if (p.emp.d === W.meu) volta(p); else if (p.clube === W.meu && !doOutro(p.emp.d)) { noticia(`${p.n} voltou para o ${clube(p.emp.d).n}: o empréstimo acabou.`); moveJog(p, clube(p.emp.d)); delete p.emp; } } });
  for (const p of Object.values(W.jog)) if (p.emp) { moveJog(p, clube(p.emp.d)); delete p.emp; }
}
/* emprestado não enfrenta o próprio dono */
function vetaEmp(m) { const adv = clube(m.h === W.meu ? m.a : m.h); for (const p of elenco(meu())) if (p.emp && p.emp.d === adv.id) p.fora = 1; if (elenco(adv).some(p => p.emp && p.emp.d === W.meu)) { adv._xi = null; W.veto1 = adv.id; } else delete W.veto1; }
