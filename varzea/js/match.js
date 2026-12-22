/* Partida ao vivo: simulação de posse, lance a lance, com os 22 jogadores em campo.
   Campo em % (x 0-100 comprimento, y 0-100 largura). O lado 0 ataca para a direita. */
const ESTILOS = ['Equilibrado', 'Ataque total', 'Contra-ataque'], FOCOS = ['Livre', 'Pelo meio', 'Pelas laterais'], MARCS = ['', 'Leve', 'Pesada', 'Muito pesada'], LINHAS = ['Baixa', 'Média', 'Alta'];
const metros = (dx, dy) => Math.hypot(dx * 1.05, dy * .68);

class Partida {
  constructor(m, opt = {}) {
    this.m = m; this.H = clube(m.h); this.A = clube(m.a); this.u = m.h === W.meu ? 0 : m.a === W.meu ? 1 : -1; this.neutro = !!m.neutro; this.duelo = !!tecDe(m.h) && !!tecDe(m.a);
    this.gram = this.H.gram; this.seg = 0; this.tempo = 1; this.acr = 0; this.fim = false; this.log = []; this.pl = [0, 0]; this.pend = null; this.auto = !!opt.auto;
    this.bola = { x: 50, y: 50 }; this.modo = 'saida'; this.pos = R() < .5 ? 0 : 1; this.ini = this.pos; this.gols = []; this.publico = opt.publico || 0;
    this.st = [0, 1].map(() => ({ fin: 0, alvo: 0, esc: 0, fal: 0, imp: 0, pas: 0, pok: 0, pos: 0, xg: 0, ama: 0, ver: 0, des: 0 }));
    this.s = [this.H, this.A].map((c, i) => this.montaLado(c, i));
    preparaR(this); this.formacao(); this.s.forEach(S => S.on.forEach(q => { q.x = q.tx; q.y = q.ty; })); this.dono = this.s[this.pos].on[9]; this.dono.x = 50; this.dono.y = 50;
  }
  montaLado(c, i) {
    const tec = tecDe(c.id), eu = !!tec, t = eu ? tec.tat : escalaIA(c);
    const S = { c, i, eu, tec, tat: { ...t, slots: t.slots.map(s => s.slice()) }, subs: 0, on: [], banco: t.res.slice(), saiu: [], boost: [], bon: 1, usado: [] };
    if (eu) S.bon = 1 + tec.at.tatica * .0022 + (tec.entrosa - 50) * .0006;
    else S.bon = 1 + (this.neutro ? 0 : i === 0 ? .012 : -.012);
    if (eu) S.bon += this.neutro ? 0 : i === 0 ? .02 + .02 * tec.rel.torcida / 100 : -.012;
    S.on = t.xi.map((id, k) => { const q = this.jog(S, W.jog[id], t.slots[k]); if (q) q.num = k + 1; return q; }).filter(Boolean); return S;
  }
  jog(S, p, slot, k) {
    if (!p) return null;
    const role = funcao(...slot);
    return { p, S, l: slot[0], d: slot[1], role, ad: adapt(p, role) * lado(p, slot[0]), en: p.en, dia: clamp(gauss(1, .055), .86, 1.14), x: 50, y: 50, px: 50, py: 50, num: 0, am: 0, g: 0, as: 0, nt: 6, ruim: gauss(0, 9), des: 0, fin: 0, min0: Math.floor(this.min || 0) };
  }
  get min() { return this.seg / 60; }
  at(q, k) { // habilidade efetiva
    const S = q.S; let v = q.p.h[k] * q.ad * q.dia * S.bon * (.72 + .28 * q.en / 100) * (.93 + .1 * q.p.mo / 100);
    for (const b of S.boost) if (b.ate > this.min && b.h.includes(k)) v *= b.k;
    if ((k === 2 || k === 6) && this.gram > 2) v *= this.gram === 3 ? .97 : .94;
    return v;
  }
  tem(q, c) { return q.p.c.includes(c); }
  dep(q) { return q.S.i ? 100 - q.x : q.x; } lat(q) { return q.S.i ? 100 - q.y : q.y; }
  bd(i) { return i ? 100 - this.bola.x : this.bola.x; } bl(i) { return i ? 100 - this.bola.y : this.bola.y; }
  poe(S, l, d) { return S.i ? { x: 100 - d, y: 100 - l } : { x: d, y: l }; }
  goleiro(S) { return S.on.find(q => q.role === 'GOL') || S.on[0]; }
  narra(t, tipo = '', i = -1, extra) { const mi = this.min; this.log.push({ m: this.relogio(), t, k: tipo, i, ...extra }); }
  relogio() { const b = this.tempo === 1 ? 45 : 90, m = Math.floor(this.min) + 1; return m > b ? b + '+' + (m - b) : '' + m; }

  formacao() { // posições-alvo de todos, conforme a bola
    for (const S of this.s) {
      const tem = this.pos === S.i, bd = this.bd(S.i), bl = this.bl(S.i), e = S.tat.estilo;
      const av = (e === 1 ? 3 : e === 2 ? -4 : 0) + (S.tat.linha - 1) * (tem ? 2 : 5);
      for (const q of S.on) {
        let d, l;
        if (this.modo === 'saida') { d = Math.min(q.d * .56 + 2, 47); l = q.l; if (q.role === 'GOL') d = 4; }
        else if (q.role === 'GOL') { d = clamp(3 + bd * .11, 3, 14); l = 50 + (bl - 50) * .14; }
        else {
          d = tem ? q.d * .6 + bd * .44 + av : q.d * .5 + bd * .4 - 4 + av;
          if (tem && q.role === 'LAT' && bd > 45) d += 9; if (tem && q.role === 'ATA') d += 3 + (e === 2 ? 5 : 0);
          l = q.l + (bl - q.l) * (tem ? .12 : .3); if (tem && S.tat.foco === 2 && q.l !== 50) l += q.l < 50 ? -2 : 2;
          if (!tem) { const own = metros(this.dep(q) - bd, this.lat(q) - bl); if (own < 14) { d += (bd - d) * .55; l += (bl - l) * .55; } }
          d += q.ruim * .45; l += q.ruim * .5 * (q.p.i % 2 ? 1 : -1); d = clamp(d, 6, 93); l = clamp(l, 3, 97);
        }
        const t = this.poe(S, l, d); q.tx = t.x; q.ty = t.y;
      }
    }
  }
  anda(dt) {
    if (R() < .3) for (const S of this.s) for (const q of S.on) q.ruim = q.ruim * .7 + gauss(0, 6);
    this.formacao();
    for (const S of this.s) for (const q of S.on) {
      if (q === this.dono) continue;
      const dx = q.tx - q.x, dy = q.ty - q.y, m = metros(dx, dy), v = (this.modo === 'saida' ? 30 : 3.6 + 1.8) * dt, k = m > v ? v / m : 1; q.x += dx * k; q.y += dy * k;
    }
  }
  perto(S, x, y, semGol = true) { let b = null, bm = 1e9; for (const q of S.on) { if (semGol && q.role === 'GOL') continue; const m = metros(q.x - x, q.y - y); if (m < bm) { bm = m; b = q; } } return [b || S.on[0], bm]; }
  passa(q, para = null) { this.dono = q; this.pos = q.S.i; this.bola.x = q.x; this.bola.y = q.y; }
  gasta(dt) {
    const esf = [1, 1, 1.12, 1.25];
    for (const S of this.s) { const k = dt / 60 * (.62 * esf[S.tat.marc] + (S.tat.linha === 2 ? .1 : 0) + (S.tat.estilo === 1 ? .08 : 0)); for (const q of S.on) if (q.role !== 'GOL') q.en = Math.max(8, q.en - k * (this.tem(q, 'Resistência') ? .72 : 1) * (q.p.a > 32 ? 1.2 : 1) * (this.gram > 2 ? 1.08 : 1)); else q.en = Math.max(40, q.en - k * .2); }
  }
  /* ---- um lance ---- */
  passo() {
    if (this.fim || this.pend) return null;
    for (const S of this.s) for (const q of S.on) { q.px = q.x; q.py = q.y; }
    const de = { x: this.bola.x, y: this.bola.y }; let dt = 2, tipo = 'passe';
    this.lance = null;
    if (this.modo === 'saida') { const [q] = this.perto(this.s[this.pos], 50, 50); this.modo = 'jogo'; this.passa(q); dt = 2; }
    else if (this.modo === 'escanteio') { this.modo = 'jogo'; dt = 3; tipo = 'cruza'; this.cruza(true); }
    else if (this.modo === 'falta') { this.modo = 'jogo'; dt = 2.5; tipo = this.faltaDireta(); }
    else if (this.modo === 'penalti') { const r = this.cobraPenalti(); if (!r) return null; dt = 3; tipo = 'chute'; }
    else { const r = this.age(); dt = r[0]; tipo = r[1]; }
    this.seg += dt; this.st[this.pos].pos += dt; this.gasta(dt); this.anda(dt);
    if (this.modo === 'jogo' && this.dono) { this.bola.x = this.dono.x; this.bola.y = this.dono.y; }
    const parado = this.parada || 0; this.parada = 0; if (parado) { this.seg += parado; this.gasta(parado * .4); }
    this.eventos(); this.relogioFim();
    return { de, ate: this.lance || { x: this.bola.x, y: this.bola.y }, dt, parado, tipo };
  }
  age() {
    const q = this.dono, S = q.S, O = this.s[1 - S.i], D = this.dep(q), L = this.lat(q), gol = metros(100 - D, 50 - L);
    if (q.role === 'GOL' && D < 25) return this.passe(q, 0);
    const [m, dm] = this.perto(O, q.x, q.y), mk = O.tat.marc, press = clamp(1 - dm / 9, 0, 1) * [0, .85, 1.05, 1.2][mk];
    const central = 1 - Math.abs(L - 50) / 75;
    let pc = (gol < 10 ? .5 : gol < 16 ? .25 : gol < 21 ? .14 : gol < 27 ? .07 : gol < 33 ? .022 : 0) * central * (q.role === 'ATA' ? 1.15 : q.role === 'ZAG' ? .6 : 1) * (this.tem(q, 'Finalização') ? 1.15 : 1);
    if (S.tat.estilo === 1) pc *= 1.06;
    if (R() < pc * .82) return this.chute(q, gol, press, false);
    if (press > .25 && R() < press * .36) { // duelo
      const def = this.at(m, 4) * .65 + this.at(m, 1) * .35 + mk * 2.2 + (this.tem(m, 'Desarme') ? 3 : 0) + (this.tem(m, 'Marcação') ? 2 : 0), ata = this.at(q, 6) * .6 + this.at(q, 1) * .4 + (this.tem(q, 'Drible') ? 5 : 0);
      const disc = (O.eu ? 1 - O.tec.at.disc * .012 : 1) * (m.am ? .55 : 1), pf = [0, .17, .22, .27][mk] * disc * (this.gram > 2 ? 1.15 : 1) * (D > 84 && L > 21 && L < 79 ? .17 : 1);
      if (R() < pf) return this.falta(q, m, D, L);
      if (R() < clamp(.45 + (def - ata) * .0065, .12, .85)) { m.des++; m.nt += .045; q.nt -= .02; this.st[O.i].des++; this.passa(m); return [1.6, 'roubo']; }
      q.nt += .04; const t = this.poe(S, clamp(L + rnd(-6, 6), 3, 97), Math.min(95, D + rnd(5, 11))); q.x = t.x; q.y = t.y; this.bola.x = q.x; this.bola.y = q.y; return [1.9, 'conduz'];
    }
    if (D > 74 && (L < 24 || L > 76) && R() < (this.tem(q, 'Cruzamento') ? .55 : .32)) return this.cruza(false);
    if (R() < (press < .1 ? .3 : .08)) { const t = this.poe(S, clamp(L + rnd(-4, 4) + (S.tat.foco === 1 ? (50 - L) * .1 : 0), 3, 97), Math.min(94, D + rnd(3, 8))); q.x = t.x; q.y = t.y; this.bola.x = q.x; this.bola.y = q.y; return [1.9, 'conduz']; }
    return this.passe(q, press);
  }
  passe(q, press) {
    const S = q.S, O = this.s[1 - S.i], D = this.dep(q), L = this.lat(q), arm = this.at(q, 3), pas = this.at(q, 2) + (this.tem(q, 'Passe') ? 4 : 0);
    let b = null, bv = -1e9, bi = null; const cont = S.tat.estilo === 2 && D < 60;
    for (const t of S.on) {
      if (t === q || (t.role === 'GOL' && (D > 35 || R() < .7))) continue;
      const dT = this.dep(t), lT = this.lat(t), m = metros(t.x - q.x, t.y - q.y); if (m < 3 || m > (this.tem(q, 'Armação') ? 52 : 42)) continue;
      const [, ab] = this.perto(O, t.x, t.y); const g = dT - D;
      let v = g * (cont ? .047 : .045) + Math.min(ab, 10) * .15 - Math.abs(m - 15) * .035 + gauss(0, 1.08 - arm * .0012);
      if (S.tat.foco === 1) v += .3 - Math.abs(lT - 50) * .012; else if (S.tat.foco === 2) v += Math.abs(lT - 50) * .003 - .08;
      if (S.tat.estilo === 1) v += g * .003; if (dT > 78) v += .3 + arm * .0008;
      if (v > bv) { bv = v; b = t; bi = { m, ab, g, dT }; }
    }
    if (!b) b = S.on.find(t => t !== q), bi = { m: 20, ab: 5, g: 0, dT: 50 };
    const st = this.st[S.i]; st.pas++;
    if (bi.g > 9 && bi.dT > 74 && R() < .075) { st.imp++; this.lance = { x: b.x, y: b.y }; if (R() < .3) this.narra(`Impedimento de ${b.p.n}.`, '', S.i); this.parada = 14; this.passa(this.perto(O, b.x, b.y)[0]); return [1.5, 'passe']; }
    const [md] = this.perto(O, b.x, b.y), defv = this.at(md, 4) * .6 + this.at(md, 1) * .4;
    let ps = .945 - bi.m * .0052 - (bi.ab < 2.5 ? .16 : bi.ab < 5 ? .07 : 0) - press * .09 + (pas - defv) * .0024 - Math.max(0, bi.g - 12) * .0045 - (O.tat.marc - 1) * .012 - (O.tat.linha === 2 ? .018 : 0) - (100 - pas) * .0004 - .012;
    if (O.tat.estilo === 2 && bi.dT > 70) ps -= .05; if (O.tat.estilo === 1 && bi.dT > 50) ps += .05; if (O.tat.linha === 2 && bi.g > 9) ps += .07; if (O.tat.linha === 0 && bi.dT > 72) ps -= .03;
    const dt = 1.3 + bi.m / 13;
    if (R() < clamp(ps, .3, .985)) { st.pok++; q.nt += .004; b.pas = q; this.ult = q; this.passa(b); return [dt, 'passe']; }
    q.nt -= .012;
    if (R() < .27) { const y = b.y < 50 ? 1 : 99; this.lance = { x: b.x, y }; this.parada = 9; const [n] = this.perto(O, b.x, y); n.x = b.x; n.y = y < 50 ? 2 : 98; this.passa(n); return [dt, 'passe']; }
    const [n] = this.perto(O, b.x, b.y, bi.dT < 88); n.x += (b.x - n.x) * .7; n.y += (b.y - n.y) * .7; n.des++; this.st[O.i].des++; this.ult = null; this.passa(n); return [dt, 'passe'];
  }
  cruza(esc) {
    const S = this.s[this.pos], O = this.s[1 - S.i]; const q = this.dono, ar = S.on.filter(t => t !== q && t.role !== 'GOL').sort((a, b) => (this.dep(b) + (this.tem(b, 'Cabeceio') ? 14 : 0) + (esc && b.role === 'ZAG' ? 55 : 0)) - (this.dep(a) + (this.tem(a, 'Cabeceio') ? 14 : 0) + (esc && a.role === 'ZAG' ? 55 : 0))).slice(0, 4), b = pick(ar);
    const qual = this.at(q, 2) + (this.tem(q, 'Cruzamento') ? 9 : 0), t = this.poe(S, rnd(38, 62), rnd(88, 94)); this.st[S.i].pas++;
    const zs = O.on.filter(z => z.role === 'ZAG' || z.role === 'LAT' || z.role === 'VOL'), z = pick(zs.length ? zs : O.on), gk = this.goleiro(O);
    const pa = clamp((S.tat.foco === 2 ? .43 : .3) + (qual - this.at(z, 4)) * .004 + (this.tem(b, 'Cabeceio') ? .1 : 0) - (this.tem(z, 'Cabeceio') ? .07 : 0) - (this.tem(gk, 'Saída do gol') ? .05 : 0), .08, .55);
    if (R() < pa) { b.x = t.x; b.y = t.y; b.pas = q; this.st[S.i].pok++; this.ult = q; this.passa(b); const g = metros(100 - this.dep(b), 50 - this.lat(b)); this.chute(b, g, .5, true); return [2.6, 'cruza']; }
    if (R() < .22) { this.lance = t; this.escanteio(S, false); return [2, 'cruza']; }
    const n = R() < .35 ? gk : z; n.x = t.x; n.y = t.y; this.passa(n); return [2, 'cruza'];
  }
  chute(q, gol, press, cabeca, falta) {
    const S = q.S, O = this.s[1 - S.i], gk = this.goleiro(O), st = this.st[S.i], fin = this.at(q, 5) + (this.tem(q, 'Finalização') ? 4 : 0) + (cabeca && this.tem(q, 'Cabeceio') ? 8 : 0);
    const def = gk.role === 'GOL' ? this.at(gk, 0) + (this.tem(gk, 'Reflexo') || this.tem(gk, 'Colocação') ? 3 : 0) : 3;
    const xg = clamp(.43 * Math.exp(-gol * .095) * (1 - press * .3) * (cabeca ? .62 : 1), .01, .7), pg = clamp((falta ? .055 : xg) * Math.exp((fin - def) * .013), .004, .85);
    st.fin++; st.xg += falta ? .055 : xg; q.fin++; const cy = 50 + (S.i ? -1 : 1) * rnd(-4.2, 4.2), gx = S.i ? 0 : 100, r = R(), bom = xg > .2;
    const jeito = cabeca ? 'cabeceia' : falta ? 'bate a falta' : gol > 20 ? 'arrisca de longe' : 'finaliza';
    if (r < pg) { st.alvo++; this.lance = { x: gx + (S.i ? -1.4 : 1.4), y: cy }; this.gol(q, S, O, cabeca, falta, gol); return [1.3, 'gol']; }
    const s2 = R();
    if (s2 < .36) {
      st.alvo++; gk.nt += .12 + xg * .8; this.lance = { x: gx, y: cy };
      if (bom || R() < .35) this.narra(pick([`${q.p.n} ${jeito}, ${gk.p.n} ${bom ? 'faz grande defesa!' : 'defende firme.'}`, `${gk.p.n} salva! ${q.p.n} ${jeito} e o goleiro espalma.`]), bom ? 'q' : '', S.i);
      if (R() < .38) this.escanteio(S, true); else { this.parada = 6; this.passa(gk); }
    } else if (s2 < .56) { const [z] = this.perto(O, q.x, q.y); z.nt += .06; this.lance = { x: (q.x + gx) / 2, y: (q.y + cy) / 2 }; if (R() < .45) this.escanteio(S, true); else this.passa(R() < .5 ? z : q); }
    else {
      const trave = R() < .07; this.lance = { x: gx + (S.i ? -2 : 2), y: trave ? (R() < .5 ? 44.6 : 55.4) : cy + (cy > 50 ? rnd(5, 14) : rnd(-14, -5)) };
      if (trave) this.narra(`Na trave! ${q.p.n} ${jeito} e a bola explode no poste!`, 'q', S.i); else if (bom || R() < .3) this.narra(pick([`${q.p.n} ${jeito} e manda para fora${bom ? '. Que chance perdida!' : '.'}`, `${q.p.n} ${jeito}: por cima do gol.`]), bom ? 'q' : '', S.i);
      q.nt -= bom ? .15 : .03; this.parada = 18; this.passa(gk);
    }
    return [1.3, 'chute'];
  }
  gol(q, S, O, cab, falta, dist, pen) {
    this.pl[S.i]++; q.g++; q.nt += 1.1; let as = this.ult && this.ult.S === S && this.ult !== q && !falta && !pen ? this.ult : null; if (as) { as.as++; as.nt += .6; }
    this.goleiro(O).nt -= .3; O.on.forEach(z => { if (z.role === 'ZAG' || z.role === 'LAT') z.nt -= .12; }); S.on.forEach(z => z.nt += .08);
    const como = pen ? 'de pênalti' : falta ? 'de falta, no ângulo' : cab ? 'de cabeça' : dist > 21 ? 'de fora da área' : 'na saída do goleiro';
    this.gols.push([Math.floor(this.min) + 1, S.i, q.p.n, q.p.i]); this.narra(`GOL do ${S.c.n}! ${q.p.n} marca ${como}${as ? `, com passe de ${as.p.n}` : ''}.`, 'gol', S.i, { pl: this.pl.slice() });
    this.golAgora = S.i + 1; this.parada = 42; this.pos = 1 - S.i; this.modo = 'saida'; this.dono = this.perto(O, 50, 50)[0]; this.bola.x = 50; this.bola.y = 50;
  }
  escanteio(S, conta) { this.st[S.i].esc++; this.modo = 'escanteio'; this.pos = S.i; this.parada = 20; const c = S.on.filter(q => q.role !== 'GOL' && q.role !== 'ZAG'), q = (c.length ? c : S.on).slice().sort((a, b) => this.at(b, 2) - this.at(a, 2))[0]; this.bola.x = S.i ? .5 : 99.5; this.bola.y = R() < .5 ? .8 : 99.2; q.x = this.bola.x; q.y = this.bola.y; this.dono = q; }
  falta(q, m, D, L) {
    const S = q.S, O = m.S; this.st[O.i].fal++; m.nt -= .06; const area = D > 84 && L > 21 && L < 79, mk = O.tat.marc, disc = (O.eu ? 1 - O.tec.at.disc * .012 : 1) * this.nervo; this.parada = 16;
    const r = R();
    if (r < .004 * mk * disc) { this.expulsa(m, `Vermelho direto! ${m.p.n} entra forte em ${q.p.n}.`); }
    else if (r < ([0, .13, .145, .16][mk] + (area ? .2 : 0)) * disc) { m.am++; this.st[O.i].ama++; m.nt -= .2; if (m.am === 2) this.expulsa(m, `Segundo amarelo: ${m.p.n} está expulso!`); else this.narra(`Amarelo para ${m.p.n}, falta em ${q.p.n}.`, 'am', O.i); }
    if (R() < .012 + (mk - 1) * .006 + (this.gram > 2 ? .005 : 0)) this.machuca(q);
    if (area) { this.narra(`PÊNALTI para o ${S.c.n}! ${m.p.n} derruba ${q.p.n}.`, 'pen', S.i); this.modo = 'penalti'; this.pos = S.i; this.parada = 45; this.bola.x = S.i ? 10.5 : 89.5; this.bola.y = 50; if (this.dono.S !== S) this.dono = this.perto(S, 90, 50)[0]; return [1.5, 'falta']; }
    if (this.dono.S !== S || !S.on.includes(this.dono)) this.passa(this.perto(S, q.x, q.y)[0]);
    if (metros(100 - D, 50 - L) < 32) { this.modo = 'falta'; this.parada = 28; }
    return [1.3, 'falta'];
  }
  faltaDireta() {
    const S = this.s[this.pos], b = S.on.filter(q => q.role !== 'GOL').sort((a, c) => this.at(c, 5) + this.at(c, 6) - this.at(a, 5) - this.at(a, 6))[0], q = this.dono; const x = q.x, y = q.y; if (b !== q) { [q.x, q.y] = [b.x, b.y]; b.x = x; b.y = y; }
    this.passa(b); this.ult = null; const g = metros(100 - this.dep(b), 50 - this.lat(b)); if (R() < .6 && g < 29) { this.chute(b, g, .4, false, true); return 'chute'; } this.cruza(false); return 'cruza';
  }
  expulsa(m, txt) { this.st[m.S.i].ver++; m.verm = 1; m.nt -= 1.2; this.narra(txt, 'ver', m.S.i); this.tira(m); }
  tira(m) { const S = m.S; S.on.splice(S.on.indexOf(m), 1); S.saiu.push(m); if (this.dono === m) this.passa(this.perto(S, m.x, m.y)[0]); if (m.role === 'GOL') { const n = S.on.slice().sort((a, b) => b.p.h[0] - a.p.h[0])[0]; if (!m.trocado) { n.role = 'GOL'; n.d = 4; n.l = 50; n.ad = adapt(n.p, 'GOL'); } } }
  machuca(q) {
    if (q.role === 'GOL' && R() < .6) return; const sem = R() < .6 ? ri(1, 3) : R() < .85 ? ri(4, 9) : ri(10, 26); q.lesao = sem; const S = q.S; this.narra(`${q.p.n} sente a pancada e pede atendimento.`, 'les', S.i);
    if (S.eu && !this.auto) { this.pend = { t: 'lesao', q }; } else if (!this.subIA(S, q)) { q.dia *= .75; }
  }
  /* pênalti durante o jogo; para o técnico humano vira decisão */
  cobraPenalti(canto) {
    const S = this.s[this.pos], O = this.s[1 - this.pos];
    if ((S.eu || O.eu) && !this.auto && canto === undefined && this.canto === undefined) { this.pend = { t: 'pen', S, atk: S.eu }; return null; }
    const c = canto ?? this.canto, c2 = S.eu ? this.canto2 : c; this.canto = this.canto2 = undefined; this.pend = null;
    const q = S.on.find(x => x.p.i === (this.batedor || S.tat.pen)) || S.on.slice().sort((a, b) => this.at(b, 5) - this.at(a, 5))[0], gk = this.goleiro(O); this.batedor = 0;
    this.modo = 'jogo'; const r = this.penalti(q, gk, S.eu ? c : undefined, O.eu ? c2 : undefined); this.st[S.i].fin++; this.st[S.i].xg += .76; this.ult = null; this.passa(q); this.lance = { x: S.i ? 0 : 100, y: 50 + [-4, 0, 4][r.c] };
    if (r.ok) { this.st[S.i].alvo++; this.gol(q, S, O, 0, 0, 11, 1); } else { q.nt -= .9; q.p.mo = clamp(q.p.mo - 8, 5, 100); this.narra(r.def ? `${gk.p.n} DEFENDE o pênalti de ${q.p.n}!` : `${q.p.n} isola o pênalti!`, 'pen', O.i); if (r.def) { gk.nt += 1; this.st[S.i].alvo++; } this.parada = 10; this.passa(gk); }
    return true;
  }
  penalti(q, gk, cq = pick([0, 0, 1, 2, 2]), cg = pick([0, 0, 1, 2, 2])) {
    const f = this.at(q, 5) * .7 + this.at(q, 6) * .3, g = (gk.role === 'GOL' ? this.at(gk, 0) : 5) + (this.tem(gk, 'Defesa de pênalti') ? 10 : 0), fora = clamp(.1 - (f - 40) * .0008 - (cq === 1 ? .06 : 0), .02, .14);
    if (R() < fora) return { ok: 0, def: 0, c: cq }; const pd = cq === cg ? clamp(.5 + (g - f) * .006, .2, .85) : .03; return R() < pd ? { ok: 0, def: 1, c: cq } : { ok: 1, c: cq };
  }
  /* ---- trocas e ordens ---- */
  troca(S, sai, entra) {
    const p = W.jog[entra]; if (!p || S.subs >= 5 || !S.on.includes(sai) || !S.banco.includes(entra)) return false;
    const n = this.jog(S, p, [sai.l, sai.d]); n.x = n.px = sai.x; n.y = n.py = sai.y; n.num = 12 + S.subs; n.nt = 6; n.min0 = Math.floor(this.min); sai.trocado = 1; const k = S.on.indexOf(sai); S.on[k] = n; S.saiu.push(sai); S.banco.splice(S.banco.indexOf(entra), 1); S.subs++;
    if (this.dono === sai) this.dono = n; if (this.ult === sai) this.ult = null; this.narra(`Sai ${sai.p.n}, entra ${p.n}.`, 'sub', S.i); return true;
  }
  subIA(S, sai) {
    if (S.subs >= 5) return false; const b = S.banco.map(i => W.jog[i]).filter(p => p && apto(p) && (sai.role === 'GOL') === (p.p === 'GOL')).sort((a, c) => efet(c, sai.role, sai.l) - efet(a, sai.role, sai.l))[0]; return b ? this.troca(S, sai, b.i) : false;
  }
  posiciona(S, slots) { S.on.forEach((q, i) => { if (!slots[i]) return; [q.l, q.d] = slots[i]; q.role = funcao(q.l, q.d); q.ad = adapt(q.p, q.role) * lado(q.p, q.l); }); }
  grito(k, i = this.u) { // ordens de beira de campo; intervalo de 8 minutos entre elas
    const S = this.s[i]; if (!S || (S.proxG || 0) > this.min) return null; S.proxG = this.min + 8; const f = 1 + S.tec.at.motiv * .0022, ate = this.min + 9; let t;
    if (k === 'raca') { S.boost.push({ h: [1, 4], k: 1.035 * f, ate }); S.on.forEach(q => q.en = Math.max(8, q.en - 2)); t = 'O técnico cobra raça: o time aperta a marcação.'; }
    else if (k === 'calma') { S.boost.push({ h: [2, 6], k: 1.035 * f, ate }); t = 'O técnico pede calma: bola no chão.'; }
    else if (k === 'frente') { S.boost.push({ h: [5, 3], k: 1.045 * f, ate }); this.s[1 - S.i].boost.push({ h: [5], k: 1.025, ate }); t = 'O técnico manda o time para cima!'; }
    else if (k === 'juiz') { const r = R(), m = S.tec.at.midia; if (r < .2 - m * .005) { S.boost.push({ h: [2, 6], k: .97, ate }); S.tec.susp = 0; t = 'O juiz não gosta e dá amarelo ao técnico. O time se desconcentra.'; } else { this.s[1 - S.i].boost.push({ h: [4], k: .96, ate }); t = 'A pressão no juiz funciona: o rival passa a dividir com cuidado.'; } }
    this.narra(t, 'ord', S.i); return t;
  }
  conversa(k, i = this.u) { // preleção e intervalo
    const S = this.s[i]; if (!S) return ''; const dif = this.pl[S.i] - this.pl[1 - S.i], m = S.tec.at.motiv, ate = this.min + 45, certo = { elogia: dif > 0 ? .8 : dif === 0 ? .45 : .2, bronca: dif < 0 ? .62 : dif === 0 ? .4 : .15, tatico: .6, confia: dif <= 0 ? .65 : .55 }[k] + m * .012;
    const ok = R() < certo, h = { elogia: [2, 5, 6], bronca: [1, 4], tatico: [2, 3, 4], confia: [1, 5, 6] }[k]; S.boost.push({ h, k: ok ? 1.035 + m * .0012 : .985, ate });
    S.on.forEach(q => q.p.mo = clamp(q.p.mo + (ok ? 3 : k === 'bronca' ? -5 : -1), 5, 100)); S.tec.rel.elenco = clamp(S.tec.rel.elenco + (ok ? 1 : k === 'bronca' ? -2 : 0), 0, 100);
    return ok ? pick(['O grupo comprou a ideia. O time volta ligado.', 'Olho no olho, todo mundo concorda. Bom sinal.']) : pick(['A conversa não pegou. Uns olham para o chão.', 'O vestiário ouviu calado. Não mudou muito.']);
  }
  eventos() {
    for (const S of this.s) {
      if (S.on.length < 7 && !this.fim) { this.narra(`O ${S.c.n} fica com menos de 7 em campo. Fim de jogo.`, 'fim'); this.pl[1 - S.i] = Math.max(this.pl[1 - S.i], this.pl[S.i] + 3); this.fim = true; return; }
      if (S.eu && !this.auto) continue;
      const mi = this.min, dif = this.pl[S.i] - this.pl[1 - S.i]; for (const [k, t] of [[1, 58], [2, 66], [3, 74], [4, 82]]) if (mi > t && !S.usado.includes(k)) { S.usado.push(k); if (R() < .8) { const c = S.on.filter(q => q.role !== 'GOL').sort((a, b) => (a.en * .6 + a.nt * 6 - a.am * 8) - (b.en * .6 + b.nt * 6 - b.am * 8))[0]; if (c) this.subIA(S, c); } }
      if (S.eu) continue; if (mi > 68) S.tat.estilo = dif < 0 ? 1 : dif > 0 && mi > 76 ? 2 : 0; if (mi > 80 && dif < 0) S.tat.linha = 2;
    }
  }
  relogioFim() {
    const lim = this.tempo === 1 ? 45 : 90; if (!this.acr && this.min >= lim) { this.acr = this.tempo === 1 ? ri(1, 4) : ri(3, 7); this.narra(`O juiz dá ${this.acr} de acréscimo.`, ''); }
    if (this.acr && this.min >= lim + this.acr && this.modo !== 'penalti') {
      if (this.tempo === 1) { this.narra(`Fim do primeiro tempo: ${this.H.n} ${this.pl[0]} x ${this.pl[1]} ${this.A.n}.`, 'fim'); this.tempo = 2; this.acr = 0; this.seg = 2700; this.pos = 1 - this.ini; this.modo = 'saida'; this.dono = this.perto(this.s[this.pos], 50, 50)[0]; this.bola.x = this.bola.y = 50; for (const S of this.s) S.on.forEach(q => q.en = Math.min(100, q.en + 4)); if (this.u >= 0 && !this.auto) this.pend = { t: 'intervalo' }; }
      else { this.narra(`Fim de jogo: ${this.H.n} ${this.pl[0]} x ${this.pl[1]} ${this.A.n}.`, 'fim'); this.fim = true; }
    }
  }
  resolve() { this.pend = null; }
  ateOFim() { this.auto = true; if (this.pend) { if (this.pend.t === 'pen') { this.pend = null; } else if (this.pend.t === 'lesao') { const q = this.pend.q; this.pend = null; this.subIA(q.S, q); } else this.pend = null; } let n = 0; while (!this.fim && n++ < 6000) this.passo(); this.fim = true; }
  todos(i) { return this.s[i].on.concat(this.s[i].saiu); }
}
