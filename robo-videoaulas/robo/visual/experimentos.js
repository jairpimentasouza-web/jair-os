/* Experimentos de física simulados — tudo calculado por fórmula (determinístico).
 *
 * Cada modelo recebe parâmetros físicos em SI e desenha o experimento com
 * régua, cronômetro, marcas estroboscópicas e vetores. O tempo da simulação
 * é ts = (t - tIn) × câmera_lenta, limitado à duração do fenômeno.
 */
(() => {
  "use strict";
  const FAB = window.ROBO_FABRICAS = window.ROBO_FABRICAS || {};
  const R = () => window.ROBO;

  function painel(svgRoot, x, y, linhas, corT, largura = 300) {
    const { svg } = R();
    const g = svg("g", { transform: `translate(${x} ${y})` }, svgRoot);
    const fundo = svg("rect", { x: 0, y: 0, width: largura, height: 30 + linhas * 46, rx: 18, fill: "rgba(0,0,0,.35)", stroke: "rgba(255,255,255,.15)" }, g);
    const textos = Array.from({ length: linhas }, (_, i) => svg("text", { x: 22, y: 50 + i * 46, "font-size": 32, "font-weight": 700, fill: corT, "font-variant-numeric": "tabular-nums" }, g));
    return { g, fundo, textos };
  }

  function seta(g, x1, y1, x2, y2, cor, larg = 7) {
    const { svg } = R();
    const comp = Math.hypot(x2 - x1, y2 - y1);
    if (comp < 2) return;
    const ux = (x2 - x1) / comp, uy = (y2 - y1) / comp;
    const ponta = Math.min(26, comp * .45);
    svg("line", { x1, y1, x2: x2 - ux * ponta * .8, y2: y2 - uy * ponta * .8, stroke: cor, "stroke-width": larg, "stroke-linecap": "round" }, g);
    const px = -uy, py = ux;
    svg("polygon", { points: `${x2},${y2} ${x2 - ux * ponta + px * ponta * .5},${y2 - uy * ponta + py * ponta * .5} ${x2 - ux * ponta - px * ponta * .5},${y2 - uy * ponta - py * ponta * .5}`, fill: cor }, g);
  }
  function rotulo(g, x, y, txt, cor, tam = 30, anc = "middle") {
    const { svg } = R();
    const n = svg("text", { x, y, "font-size": tam, "font-weight": 800, fill: cor, "text-anchor": anc, "paint-order": "stroke", stroke: "rgba(0,0,0,.35)", "stroke-width": 6 }, g);
    n.textContent = txt;
  }

  // ---------------------------------------------------------------- modelos
  // cada modelo: {duracao(p), estado(p, ts) -> objeto, desenhar(ctx, est, p)}
  const MODELOS = {};

  // Carrinho em MRU/MUV numa pista horizontal (opcional: força aplicada)
  MODELOS.carrinho = {
    preparar(p) {
      p.v0 = p.v0 ?? 0; p.a = p.a ?? (p.forca != null && p.massa ? p.forca / p.massa : 0);
      p.tempo = p.tempo ?? 4;
      const xf = p.v0 * p.tempo + .5 * p.a * p.tempo * p.tempo;
      p.comprimento = p.comprimento ?? Math.max(4, Math.ceil(xf * 1.15));
    },
    duracao: p => p.tempo,
    desenhar(ctx, p, ts) {
      const { svg, fmt } = R();
      const { g, PW, PH, corT, C } = ctx;
      const m0 = 130, m1 = PW - 110, yp = PH * .66;
      const esc = (m1 - m0) / p.comprimento;
      const X = x => m0 + x * esc;
      // pista + régua
      svg("rect", { x: m0 - 30, y: yp + 26, width: m1 - m0 + 60, height: 16, rx: 8, fill: "rgba(255,255,255,.18)" }, g);
      const passo = p.comprimento > 40 ? 10 : p.comprimento > 16 ? 5 : p.comprimento > 8 ? 2 : 1;
      for (let x = 0; x <= p.comprimento + 1e-9; x += passo) {
        svg("line", { x1: X(x), y1: yp + 50, x2: X(x), y2: yp + 68, stroke: corT, "stroke-width": 3, opacity: .7 }, g);
        rotulo(g, X(x), yp + 102, fmt(x) + " m", corT, 24);
      }
      const pos = t => p.v0 * t + .5 * p.a * t * t;
      // marcas estroboscópicas
      if (p.estroboscopio !== false) {
        const dt = p.intervalo || p.tempo / 8;
        for (let k = 0; k * dt <= ts + 1e-9; k++) {
          const xk = X(pos(k * dt));
          svg("circle", { cx: xk, cy: yp + 6, r: 9, fill: C.cor_secundaria, opacity: .85 }, g);
          svg("line", { x1: xk, y1: yp - 40, x2: xk, y2: yp + 20, stroke: C.cor_secundaria, "stroke-width": 2, opacity: .35, "stroke-dasharray": "6 6" }, g);
        }
      }
      const x = pos(ts), v = p.v0 + p.a * ts;
      const gc = svg("g", { transform: `translate(${X(x)} ${yp}) scale(${p.escala_objeto || 7})` }, g);
      gc.innerHTML = window.ROBO_OBJETOS.carrinho(p.cor);
      // vetores
      const ev = p.escala_vetor || 40;
      if (p.mostrar_v !== false && Math.abs(v) > 1e-6) { seta(g, X(x), yp - 110, X(x) + v * ev, yp - 110, C.cor_destaque); rotulo(g, X(x) + v * ev + 34, yp - 100, "v", C.cor_destaque, 34, "start"); }
      if (p.forca != null) { seta(g, X(x) - 80 - Math.abs(p.forca) * (p.escala_forca || 10), yp - 30, X(x) - 75, yp - 30, "#FF5C6C", 9); rotulo(g, X(x) - 90 - Math.abs(p.forca) * (p.escala_forca || 10), yp - 50, "F", "#FF5C6C", 34); }
      return [`t = ${fmt(ts, 2)} s`, `x = ${fmt(x, 2)} m`, `v = ${fmt(v, 2)} m/s`].concat(p.a ? [`a = ${fmt(p.a, 2)} m/s²`] : []);
    },
  };

  // Quantidade de movimento: corpos em MRU, cada um na sua faixa, com os vetores v e p = m·v.
  // parametros: { tempo, comprimento (m), escala_p (px por kg·m/s), escala_v (px por m/s),
  //               corpos: [{ massa, v, objeto, rotulo, cor, escala, x0 }] }
  MODELOS.momento = {
    // geometria dos objetos (unidades locais): base = onde encosta no chão, topo = ponto mais alto
    GEO: { bola_futebol: [8, 8], bola: [8, 8], bola_tenis: [7, 7], esfera: [8, 8], caminhao: [8.5, 20], carrinho: [8.2, 14], carro: [7.5, 17], bloco: [10, 10], caixa: [9, 9] },
    preparar(p) {
      p.tempo = p.tempo ?? 3;
      p.corpos = (p.corpos || []).map((c, i) => ({ objeto: "carrinho", escala: 6, rotulo: "corpo " + (i + 1), ...c }));
      const maxDesloc = Math.max(1, ...p.corpos.map(c => Math.abs(c.v) * p.tempo));
      p.comprimento = p.comprimento ?? Math.ceil(maxDesloc * 1.25);
      p.mostrar_p = p.mostrar_p ?? true;  // false: mostra só v (exercício — não entrega a resposta)
      const grand = c => Math.abs(p.mostrar_p ? c.massa * c.v : c.v);
      const gmax = Math.max(1e-9, ...p.corpos.map(grand));
      p.escala_seta = p.escala_seta ?? 420 / gmax;
    },
    painel_largura: p => 120 + 19 * Math.max(...p.corpos.map(c => (c.rotulo || "").length + String(Math.round(Math.abs(p.mostrar_p ? c.massa * c.v : c.v))).length + 2)),
    duracao: p => p.tempo,
    desenhar(ctx, p, ts) {
      const { svg } = R();
      const fmt = (x, k) => R().fmt(x, k).replace("-", "−");
      const { g, PW, PH, corT, C } = ctx;
      const m0 = 120, m1 = PW - 120;
      const esc = (m1 - m0) / p.comprimento;
      const n = p.corpos.length;
      const topo = 150, faixa = (PH - topo) / n;
      const linhas = [];
      p.corpos.forEach((c, i) => {
        const k = c.escala || 6;
        const [base, alto] = this.GEO[c.objeto] || [8, 10];
        const chao = topo + faixa * (i + 1) - 64;        // linha do chão desta faixa
        const yc = chao - base * k;                       // centro do objeto
        const x0 = c.x0 ?? (c.v >= 0 ? p.comprimento * .08 : p.comprimento * .92);
        const X = x => m0 + x * esc;
        svg("rect", { x: m0 - 30, y: chao - 2, width: m1 - m0 + 60, height: 8, rx: 4, fill: "rgba(255,255,255,.18)" }, g);
        const x = x0 + c.v * ts;
        const gc = svg("g", { transform: `translate(${X(x)} ${yc}) scale(${c.v < 0 ? -k : k} ${k})` }, g);
        gc.innerHTML = (window.ROBO_OBJETOS[c.objeto] || window.ROBO_OBJETOS.bloco)(c.cor);
        const pv = c.massa * c.v;
        const valor = p.mostrar_p ? pv : c.v;
        const cor = p.mostrar_p ? C.cor_secundaria : C.cor_destaque;
        const sinal = Math.sign(valor) || 1;
        const comp = Math.abs(valor) * p.escala_seta;
        const yA = yc - alto * k - 26;
        if (comp >= 2) seta(g, X(x), yA, X(x) + sinal * comp, yA, cor, 11);
        else svg("circle", { cx: X(x), cy: yA, r: 6, fill: cor }, g);
        const txt = p.mostrar_p ? `p = ${fmt(pv)} kg·m/s` : `v = ${fmt(Math.abs(c.v))} m/s`;
        rotulo(g, X(x) + sinal * (comp + 18), yA + 11, txt, cor, 30, sinal > 0 ? "start" : "end");
        rotulo(g, X(x), chao + 40, `${c.rotulo} · ${fmt(c.massa)} kg`, corT, 26);
        linhas.push(p.mostrar_p ? `${c.rotulo}: p = ${fmt(pv)}` : `${c.rotulo}: v = ${fmt(c.v)} m/s`);
      });
      return linhas;
    },
  };

  // Queda livre (com ou sem resistência desprezada), régua vertical
  MODELOS.queda_livre = {
    preparar(p) { p.g = p.g ?? 9.8; p.altura = p.altura ?? 20; p.v0 = p.v0 ?? 0; },
    duracao: p => (p.v0 + Math.sqrt(p.v0 * p.v0 + 2 * p.g * p.altura)) / p.g,
    desenhar(ctx, p, ts) {
      const { svg, fmt } = R();
      const { g, PW, PH, corT, C } = ctx;
      const topo = 70, base = PH - 70, xc = PW * .42;
      const esc = (base - topo) / p.altura;
      const Y = h => base - h * esc;
      svg("line", { x1: xc - 260, y1: base, x2: xc + 260, y2: base, stroke: corT, "stroke-width": 4 }, g);
      const passo = p.altura > 60 ? 10 : p.altura > 25 ? 5 : p.altura > 10 ? 2 : 1;
      svg("line", { x1: xc - 170, y1: Y(0), x2: xc - 170, y2: Y(p.altura), stroke: corT, "stroke-width": 3, opacity: .6 }, g);
      for (let h = 0; h <= p.altura + 1e-9; h += passo) {
        svg("line", { x1: xc - 185, y1: Y(h), x2: xc - 170, y2: Y(h), stroke: corT, "stroke-width": 3, opacity: .7 }, g);
        rotulo(g, xc - 200, Y(h) + 9, fmt(h) + " m", corT, 22, "end");
      }
      const tq = MODELOS.queda_livre.duracao(p);
      const tt = Math.min(ts, tq);
      const h = p.altura - (p.v0 * tt + .5 * p.g * tt * tt);
      const v = p.v0 + p.g * tt;
      if (p.estroboscopio !== false) {
        const dt = p.intervalo || tq / 7;
        for (let k = 0; k * dt <= tt + 1e-9; k++) {
          const tk = k * dt, hk = p.altura - (p.v0 * tk + .5 * p.g * tk * tk);
          svg("circle", { cx: xc + 170, cy: Y(hk), r: 10, fill: C.cor_secundaria, opacity: .8 }, g);
          rotulo(g, xc + 200, Y(hk) + 9, fmt(tk, 2) + " s", C.cor_secundaria, 22, "start");
        }
      }
      const gb = svg("g", { transform: `translate(${xc} ${Y(Math.max(h, 0)) - 30}) scale(4)` }, g);
      gb.innerHTML = window.ROBO_OBJETOS[p.objeto || "bola"](p.cor);
      if (p.mostrar_v !== false && v > .01) { seta(g, xc + 60, Y(h) - 30, xc + 60, Y(h) - 30 + v * (p.escala_vetor || 12), C.cor_destaque); rotulo(g, xc + 85, Y(h) + v * (p.escala_vetor || 12) * .5 - 30, "v", C.cor_destaque, 32, "start"); }
      return [`t = ${fmt(tt, 2)} s`, `h = ${fmt(Math.max(h, 0), 2)} m`, `v = ${fmt(v, 2)} m/s`];
    },
  };

  // Lançamento oblíquo
  MODELOS.lancamento = {
    preparar(p) { p.g = p.g ?? 9.8; p.v0 = p.v0 ?? 20; p.angulo = p.angulo ?? 45; p.h0 = p.h0 ?? 0; },
    duracao: p => { const vy = p.v0 * Math.sin(p.angulo * Math.PI / 180); return (vy + Math.sqrt(vy * vy + 2 * p.g * p.h0)) / p.g; },
    desenhar(ctx, p, ts) {
      const { svg, fmt } = R();
      const { g, PW, PH, corT, C } = ctx;
      const th = p.angulo * Math.PI / 180, vx = p.v0 * Math.cos(th), vy0 = p.v0 * Math.sin(th);
      const T = MODELOS.lancamento.duracao(p), alcance = vx * T, hmax = p.h0 + vy0 * vy0 / (2 * p.g);
      const m0 = 120, base = PH - 90;
      const esc = Math.min((PW - 220) / alcance, (base - 80) / (hmax || 1));
      const X = x => m0 + x * esc, Y = y => base - y * esc;
      svg("line", { x1: 60, y1: base, x2: PW - 40, y2: base, stroke: corT, "stroke-width": 4 }, g);
      const tt = Math.min(ts, T);
      // trajetória já percorrida
      let d = "";
      for (let k = 0; k <= 80; k++) { const tk = tt * k / 80; d += (k ? "L" : "M") + X(vx * tk) + " " + Y(p.h0 + vy0 * tk - .5 * p.g * tk * tk) + " "; }
      svg("path", { d, fill: "none", stroke: C.cor_secundaria, "stroke-width": 5, "stroke-dasharray": "2 12", "stroke-linecap": "round" }, g);
      if (p.mostrar_hmax !== false && tt >= vy0 / p.g) {
        const xh = vx * vy0 / p.g;
        svg("line", { x1: X(xh), y1: Y(hmax), x2: X(xh), y2: base, stroke: corT, "stroke-dasharray": "8 8", opacity: .5, "stroke-width": 2 }, g);
        rotulo(g, X(xh), Y(hmax) - 36, `hmáx = ${fmt(hmax, 1)} m`, corT, 26);
      }
      const x = vx * tt, y = p.h0 + vy0 * tt - .5 * p.g * tt * tt, vy = vy0 - p.g * tt;
      const ev = p.escala_vetor || 7;
      if (p.componentes !== false) {
        seta(g, X(x), Y(y), X(x) + vx * ev, Y(y), "#60A5FA", 6); rotulo(g, X(x) + vx * ev + 26, Y(y) + 10, "vx", "#60A5FA", 26, "start");
        if (Math.abs(vy) > .2) { seta(g, X(x), Y(y), X(x), Y(y) - vy * ev, "#F472B6", 6); rotulo(g, X(x) + 14, Y(y) - vy * ev + (vy > 0 ? -8 : 30), "vy", "#F472B6", 26, "start"); }
      }
      const gb = svg("g", { transform: `translate(${X(x)} ${Y(y)}) scale(3.5)` }, g);
      gb.innerHTML = window.ROBO_OBJETOS[p.objeto || "bola"](p.cor);
      if (ts >= T) rotulo(g, X(alcance), base + 50, `A = ${fmt(alcance, 1)} m`, C.cor_destaque, 28);
      return [`t = ${fmt(tt, 2)} s`, `x = ${fmt(x, 1)} m`, `y = ${fmt(Math.max(y, 0), 1)} m`];
    },
  };

  // Pêndulo simples — integração RK4 com passo fixo (exato o bastante e reprodutível)
  MODELOS.pendulo = {
    preparar(p) {
      p.g = p.g ?? 9.8; p.L = p.L ?? 1; p.theta0 = p.theta0 ?? 20; p.tempo = p.tempo ?? 6;
      const dt = 1 / 600, n = Math.ceil(p.tempo / dt) + 2;
      const th = new Float64Array(n), w = new Float64Array(n);
      th[0] = p.theta0 * Math.PI / 180;
      const f = (a) => -(p.g / p.L) * Math.sin(a);
      for (let i = 1; i < n; i++) {
        const a = th[i - 1], v = w[i - 1];
        const k1a = v, k1v = f(a), k2a = v + dt / 2 * k1v, k2v = f(a + dt / 2 * k1a);
        const k3a = v + dt / 2 * k2v, k3v = f(a + dt / 2 * k2a), k4a = v + dt * k3v, k4v = f(a + dt * k3a);
        th[i] = a + dt / 6 * (k1a + 2 * k2a + 2 * k3a + k4a);
        w[i] = v + dt / 6 * (k1v + 2 * k2v + 2 * k3v + k4v);
      }
      p._th = th; p._dt = dt;
    },
    duracao: p => p.tempo,
    desenhar(ctx, p, ts) {
      const { svg, fmt } = R();
      const { g, PW, PH, corT, C } = ctx;
      const ox = PW * .42, oy = 60, Lp = PH - 200;
      const i = Math.min(Math.floor(ts / p._dt), p._th.length - 1);
      const a = p._th[i];
      svg("rect", { x: ox - 140, y: oy - 22, width: 280, height: 22, rx: 6, fill: "rgba(255,255,255,.3)" }, g);
      svg("line", { x1: ox, y1: oy, x2: ox, y2: oy + Lp, stroke: corT, "stroke-dasharray": "8 10", opacity: .3, "stroke-width": 2 }, g);
      const a0 = p.theta0 * Math.PI / 180;
      svg("path", { d: `M${ox + Lp * Math.sin(-a0)} ${oy + Lp * Math.cos(a0)} A${Lp} ${Lp} 0 0 0 ${ox + Lp * Math.sin(a0)} ${oy + Lp * Math.cos(a0)}`, fill: "none", stroke: C.cor_secundaria, "stroke-width": 3, opacity: .5, "stroke-dasharray": "4 10" }, g);
      const bx = ox + Lp * Math.sin(a), by = oy + Lp * Math.cos(a);
      svg("line", { x1: ox, y1: oy, x2: bx, y2: by, stroke: corT, "stroke-width": 4 }, g);
      svg("circle", { cx: ox, cy: oy, r: 9, fill: corT }, g);
      const gb = svg("g", { transform: `translate(${bx} ${by}) scale(4.5)` }, g);
      gb.innerHTML = window.ROBO_OBJETOS.esfera(p.cor || C.cor_destaque);
      const Tp = 2 * Math.PI * Math.sqrt(p.L / p.g);
      return [`t = ${fmt(ts, 2)} s`, `θ = ${fmt(a * 180 / Math.PI, 1)}°`, `T ≈ ${fmt(Tp, 2)} s`];
    },
  };

  // Massa-mola horizontal (MHS)
  MODELOS.mola = {
    preparar(p) { p.k = p.k ?? 50; p.m = p.m ?? 2; p.A = p.A ?? .3; p.tempo = p.tempo ?? 6; },
    duracao: p => p.tempo,
    desenhar(ctx, p, ts) {
      const { svg, fmt } = R();
      const { g, PW, PH, corT, C } = ctx;
      const w = Math.sqrt(p.k / p.m), x = p.A * Math.cos(w * ts), v = -p.A * w * Math.sin(w * ts);
      const parede = 120, yc = PH * .5, eq = PW * .5, esc = (PW * .3) / (p.A * 1.2 || 1);
      svg("rect", { x: parede - 40, y: yc - 150, width: 40, height: 260, fill: "rgba(255,255,255,.25)" }, g);
      svg("line", { x1: parede - 40, y1: yc + 110, x2: PW - 60, y2: yc + 110, stroke: corT, "stroke-width": 4 }, g);
      const bx = eq + x * esc;
      const espiras = 14, x0 = parede, x1 = bx - 90;
      let d = `M${x0} ${yc}`;
      for (let k = 1; k <= espiras * 2; k++) d += ` L${x0 + (x1 - x0) * k / (espiras * 2 + 1)} ${yc + (k % 2 ? -34 : 34)}`;
      d += ` L${x1} ${yc}`;
      svg("path", { d, fill: "none", stroke: "#94A3B8", "stroke-width": 6, "stroke-linejoin": "round" }, g);
      svg("rect", { x: bx - 90, y: yc - 90, width: 180, height: 200, rx: 14, fill: p.cor || C.cor_destaque }, g);
      rotulo(g, bx, yc + 20, `${fmt(p.m)} kg`, "#0B1430", 34);
      svg("line", { x1: eq, y1: yc - 170, x2: eq, y2: yc + 150, stroke: corT, "stroke-dasharray": "8 8", opacity: .5, "stroke-width": 2 }, g);
      rotulo(g, eq, yc - 185, "x = 0", corT, 24);
      if (p.mostrar_v !== false && Math.abs(v) > 1e-3) seta(g, bx, yc - 120, bx + v * esc * .35, yc - 120, C.cor_secundaria);
      return [`t = ${fmt(ts, 2)} s`, `x = ${fmt(x, 2)} m`, `T = ${fmt(2 * Math.PI / w, 2)} s`];
    },
  };

  // Bloco em plano inclinado, com vetores de força
  MODELOS.plano_inclinado = {
    preparar(p) {
      p.g = p.g ?? 9.8; p.angulo = p.angulo ?? 30; p.mu = p.mu ?? 0; p.comprimento = p.comprimento ?? 5; p.massa = p.massa ?? 2;
      const th = p.angulo * Math.PI / 180;
      p.a = Math.max(0, p.g * (Math.sin(th) - p.mu * Math.cos(th)));
      p.tempo = p.a > 0 ? Math.sqrt(2 * p.comprimento / p.a) : 3;
    },
    duracao: p => p.tempo,
    desenhar(ctx, p, ts) {
      const { svg, fmt } = R();
      const { g, PW, PH, corT, C } = ctx;
      const th = p.angulo * Math.PI / 180;
      const base = PH - 80, xe = 120;
      const Lpx = Math.min((PW - 300) / Math.cos(th), (base - 120) / Math.sin(th));
      const topo = [xe, base - Lpx * Math.sin(th)], pe = [xe + Lpx * Math.cos(th), base];
      svg("polygon", { points: `${xe},${base} ${topo[0]},${topo[1]} ${pe[0]},${pe[1]}`, fill: "rgba(255,255,255,.12)", stroke: corT, "stroke-width": 3 }, g);
      svg("path", { d: `M${pe[0] - 110} ${base} A110 110 0 0 1 ${pe[0] - 110 * Math.cos(th)} ${base - 110 * Math.sin(th)}`, fill: "none", stroke: corT, "stroke-width": 3 }, g);
      rotulo(g, pe[0] - 150, base - 24, `${fmt(p.angulo)}°`, corT, 28);
      const tt = Math.min(ts, p.tempo);
      const s = .5 * p.a * tt * tt;
      const frac = Math.min(s / p.comprimento, 1) * (p.comprimento / p.comprimento);
      const ux = Math.cos(th), uy = Math.sin(th);
      const cx = topo[0] + (Lpx * .08 + frac * Lpx * .84) * ux, cy = topo[1] + (Lpx * .08 + frac * Lpx * .84) * uy;
      const lado = 110;
      const gb = svg("g", { transform: `translate(${cx + uy * lado / 2} ${cy - ux * lado / 2}) rotate(${p.angulo})` }, g);
      svg("rect", { x: -lado / 2, y: -lado / 2, width: lado, height: lado, rx: 10, fill: p.cor || C.cor_destaque }, gb);
      const ccx = cx + uy * lado / 2, ccy = cy - ux * lado / 2;
      const P = p.massa * p.g, ev = p.escala_forca || 5;
      if (p.vetores !== false) {
        seta(g, ccx, ccy, ccx, ccy + P * ev, "#FF5C6C"); rotulo(g, ccx + 18, ccy + P * ev - 6, "P", "#FF5C6C", 32, "start");
        const N = P * Math.cos(th);
        seta(g, ccx, ccy, ccx + uy * N * ev, ccy - ux * N * ev, "#60A5FA"); rotulo(g, ccx + uy * N * ev + 20, ccy - ux * N * ev, "N", "#60A5FA", 32, "start");
        if (p.mu > 0) { const fa = p.mu * N; seta(g, ccx, ccy, ccx - ux * fa * ev, ccy - uy * fa * ev, "#FACC15"); rotulo(g, ccx - ux * fa * ev - 20, ccy - uy * fa * ev - 10, "Fat", "#FACC15", 28, "end"); }
        if (p.componentes) {
          const Px = P * Math.sin(th), Py = P * Math.cos(th);
          seta(g, ccx, ccy, ccx + ux * Px * ev, ccy + uy * Px * ev, "#F472B6", 5);
          seta(g, ccx, ccy, ccx - uy * Py * ev, ccy + ux * Py * ev, "#F472B6", 5);
        }
      }
      const v = p.a * tt;
      return [`t = ${fmt(tt, 2)} s`, `a = ${fmt(p.a, 2)} m/s²`, `v = ${fmt(v, 2)} m/s`];
    },
  };

  FAB.experimento = e => {
    const { el, svg, prog } = R();
    const C = window.CENA;
    const modelo = MODELOS[e.modelo];
    if (!modelo) throw new Error("experimento desconhecido: " + e.modelo + " (use " + Object.keys(MODELOS).join(", ") + ")");
    const p = Object.assign({}, e.parametros || {});
    modelo.preparar && modelo.preparar(p);
    const PW = e.largura || 1500, PH = e.altura || 700;
    const box = el("div", "");
    box.style.width = PW + "px"; box.style.height = PH + "px";
    const s = svg("svg", { viewBox: `0 0 ${PW} ${PH}`, class: "svg-area", overflow: "visible" });
    box.appendChild(s);
    const corT = getComputedStyle(document.body).getPropertyValue("--texto").trim() || "#fff";
    const camada = svg("g", {}, s);
    const nLinhas = 4;
    const larguraPainel = e.painel_largura || (modelo.painel_largura ? modelo.painel_largura(p) : 300);
    const pn = e.painel === false ? null : painel(s, PW - larguraPainel - 20, 10, nLinhas, corT, larguraPainel);
    const lenta = e.camera_lenta || 1; // >1 acelera, <1 câmera lenta
    const inicioSim = () => e.iniciar_tIn != null ? e.iniciar_tIn : e.tIn + .6;
    return {
      no: box,
      render: t => {
        while (camada.firstChild) camada.removeChild(camada.firstChild);
        const T = modelo.duracao(p);
        let ts = Math.max(0, (t - inicioSim()) * lenta);
        if (e.repetir) ts = ts % (T + .8);
        ts = Math.min(ts, T);
        const linhas = modelo.desenhar({ g: camada, PW, PH, corT, C }, p, ts) || [];
        if (pn) {
          pn.textos.forEach((tx, i) => { tx.textContent = linhas[i] || ""; });
          pn.fundo.setAttribute("height", 30 + Math.max(1, linhas.length) * 46);
        }
      },
    };
  };
  window.ROBO_MODELOS = MODELOS;
})();
