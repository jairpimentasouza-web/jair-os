/* Motor de cena do Robô de Videoaulas.
 *
 * Tudo o que aparece na tela é função PURA do tempo t (segundos da cena):
 * window.__render(t) pode ser chamado em qualquer ordem e sempre desenha o
 * mesmo quadro. Isso permite renderizar quadro a quadro, em paralelo, e
 * sincronizar cada animação com a palavra exata da narração.
 */
(() => {
  "use strict";
  const C = window.CENA;
  const W = 1920, H = 1080;
  const NS = "http://www.w3.org/2000/svg";

  // ------------------------------------------------------------ utilidades
  const clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x));
  const lerp = (a, b, p) => a + (b - a) * p;
  const E = {
    linear: p => p,
    out: p => 1 - Math.pow(1 - p, 3),
    inOut: p => (p < .5 ? 4 * p * p * p : 1 - Math.pow(-2 * p + 2, 3) / 2),
    back: p => { const c1 = 1.70158, c3 = c1 + 1; return 1 + c3 * Math.pow(p - 1, 3) + c1 * Math.pow(p - 1, 2); },
    elastic: p => (p === 0 || p === 1 ? p : Math.pow(2, -10 * p) * Math.sin((p * 10 - .75) * (2 * Math.PI / 3)) + 1),
  };
  const prog = (t, t0, d) => clamp((t - t0) / Math.max(d, 1e-6));
  const fmt = (x, casas = 2) => {
    const s = Number(x).toFixed(casas).replace(/\.?0+$/, "");
    return s.replace(".", ",");
  };
  window.ROBO = { clamp, lerp, E, prog, fmt, NS };

  function el(tag, cls, html) {
    const n = document.createElement(tag);
    if (cls) n.className = cls;
    if (html != null) n.innerHTML = html;
    return n;
  }
  function svg(tag, attrs = {}, pai) {
    const n = document.createElementNS(NS, tag);
    for (const k in attrs) n.setAttribute(k, attrs[k]);
    if (pai) pai.appendChild(n);
    return n;
  }
  window.ROBO.el = el;
  window.ROBO.svg = svg;

  // texto rico: **negrito**, ==marca==, $latex$
  function rico(txt) {
    if (txt == null) return "";
    let s = String(txt).replace(/&/g, "&amp;").replace(/</g, "&lt;");
    // número e unidade nunca se separam na quebra de linha ("30 N", "2,5 m/s²") — só fora das fórmulas
    s = s.split("$").map((parte, i) => i % 2 ? parte : parte.replace(/(\d) (?=[A-Za-zµΩ°%])/g, "$1\u00a0")).join("$");
    s = s.replace(/\$([^$]+)\$/g, (_, tex) => katexStr(tex.replace(/&lt;/g, "<").replace(/&amp;/g, "&"), false));
    s = s.replace(/\*\*([^*]+)\*\*/g, "<b>$1</b>").replace(/==([^=]+)==/g, "<mark>$1</mark>");
    return s;
  }
  function katexStr(tex, display = true) {
    tex = tex.replace(/\\destaque\{([a-zA-Z0-9_-]+)\}/g, "\\htmlClass{dst dst-$1}");
    tex = tex.replace(/(\d),(\d)/g, "$1{,}$2"); // vírgula decimal sem espaço extra
    try {
      return katex.renderToString(tex, { displayMode: display, throwOnError: false, trust: true, strict: false });
    } catch (e) { return `<span style="color:#f55">${tex}</span>`; }
  }
  window.ROBO.rico = rico;
  window.ROBO.katexStr = katexStr;

  // animação de entrada/saída genérica
  function aplicar(n, t, tIn, tOut, anim = "subir", dur = 0.55) {
    const p = prog(t, tIn, dur);
    let o = p, tr = "";
    const pe = E.out(p);
    switch (anim) {
      case "nenhuma": o = t >= tIn ? 1 : 0; break;
      case "fade": o = E.inOut(p); break;
      case "zoom": tr = `scale(${lerp(.82, 1, pe)})`; break;
      case "pop": tr = `scale(${lerp(.4, 1, E.back(p))})`; o = clamp(p * 2.5); break;
      case "esquerda": tr = `translateX(${lerp(-120, 0, pe)}px)`; break;
      case "direita": tr = `translateX(${lerp(120, 0, pe)}px)`; break;
      case "descer": tr = `translateY(${lerp(-50, 0, pe)}px)`; break;
      case "escrever": n.style.clipPath = `inset(-20% ${lerp(100, -2, E.inOut(p))}% -20% -2%)`; o = p > 0 ? 1 : 0; break;
      default: tr = `translateY(${lerp(46, 0, pe)}px)`;
    }
    if (tOut != null) {
      const q = prog(t, tOut, .4);
      o *= 1 - q;
      if (q > 0) tr += ` translateY(${-20 * q}px)`;
    }
    n.style.opacity = o;
    n.style.transform = tr;
    n.style.visibility = o <= 0.001 ? "hidden" : "visible";
    return p;
  }
  window.ROBO.aplicar = aplicar;

  // ------------------------------------------------------------ palco
  const palco = document.getElementById("palco");
  document.body.classList.add("tema-" + C.tema);
  const raiz = document.documentElement.style;
  raiz.setProperty("--destaque", C.cor_destaque);
  raiz.setProperty("--secundaria", C.cor_secundaria);
  const escala = C.largura / W;
  palco.style.transform = `scale(${escala})`;

  const fundo = document.getElementById("fundo");
  const bolhas = [0, 1, 2].map(i => {
    const b = el("div", "bolha");
    b.style.width = b.style.height = [900, 700, 800][i] + "px";
    const cor = (C.tema === "ceja" ? ["#1FA35B", "#0E7A42", "#2BC46D"] : [C.cor_destaque, C.cor_secundaria, "#7C5CFF"])[i];
    b.style.background = `radial-gradient(closest-side, ${cor} 0%, color-mix(in srgb, ${cor} 45%, transparent) 45%, transparent 100%)`;
    fundo.appendChild(b);
    return b;
  });
  const grade = el("div", "grade");
  fundo.appendChild(grade);
  if (C.fundo_img) {
    const fi = el("div");
    fi.id = "fundo-img";
    fi.style.backgroundImage = `url("${C.fundo_img}")`;
    fundo.appendChild(fi);
  }
  function fundoRender(t) {
    const g = (C.t0 || 0) + t; // tempo global → fundo contínuo entre cenas
    bolhas.forEach((b, i) => {
      const x = [200, 1300, 700][i] + Math.sin(g * [.11, .09, .07][i] + i) * 260;
      const y = [-300, 300, 700][i] + Math.cos(g * [.08, .1, .06][i] + i * 2) * 180;
      b.style.transform = `translate(${x}px, ${y}px)`;
    });
    grade.style.transform = `translate(${(g * 6) % 60}px, ${(g * 3) % 60}px)`;
  }

  if (C.marca || C.logo) {
    const m = el("div");
    m.id = "marca";
    if (C.logo && C.layout !== "titulo" && C.layout !== "secao") m.innerHTML += `<img src="${C.logo}">`;
    if (C.marca && (C.layout !== "titulo" || C.avatar)) m.innerHTML += `<span>${C.marca}</span>`;
    palco.appendChild(m);
  }

  // ------------------------------------------------------------ cabeçalho/capa
  const atualizadores = [];
  const L = C.layout;
  if (L === "titulo" || L === "secao") {
    const capa = el("div", "capa" + (L === "secao" ? " secao" : ""));
    const partes = [];
    if (C.logo) { const i = el("img", "logo"); i.src = C.logo; partes.push(i); }
    if (C.selo) partes.push(el("div", "selo", C.selo));
    partes.push(el("h1", "", rico(C.titulo || "")));
    if (C.subtitulo) partes.push(el("div", "sub", rico(C.subtitulo)));
    if (L === "secao") partes.push(el("div", "traco"));
    if (C.chips && C.chips.length) {
      const ch = el("div", "chips");
      C.chips.forEach(c => ch.appendChild(el("div", "chip", rico(c))));
      partes.push(ch);
    }
    partes.forEach(p => capa.appendChild(p));
    palco.appendChild(capa);
    atualizadores.push(t => partes.forEach((p, i) => aplicar(p, t, 0.1 + i * 0.16, null, i === 0 && C.logo ? "pop" : "subir", .7)));
  } else if (C.titulo && L !== "dividido") {
    const cab = el("div");
    cab.id = "cabecalho";
    const partes = [];
    if (C.selo) partes.push(el("div", "selo", C.selo));
    partes.push(el("h2", "", rico(C.titulo)));
    if (C.subtitulo) partes.push(el("div", "sub", rico(C.subtitulo)));
    partes.forEach(p => { cab.appendChild(p); if (p.className === "selo") cab.appendChild(el("br")); });
    palco.appendChild(cab);
    atualizadores.push(t => partes.forEach((p, i) => aplicar(p, t, 0.05 + i * 0.12, null, "esquerda", .6)));
  }

  // ------------------------------------------------------------ áreas
  const conteudo = el("div");
  conteudo.id = "conteudo";
  const temLado = C.elementos.some(e => e.area === "esquerda" || e.area === "direita");
  if (L === "dividido") conteudo.className = "dividido";
  else if (L === "cheio") conteudo.className = "cheio";
  else if (temLado) conteudo.className = "duas";
  if (!C.titulo && L === "padrao") conteudo.style.top = "110px";
  palco.appendChild(conteudo);
  const areas = {};
  const area = nome => {
    if (L === "dividido" && (nome === "centro" || nome === "cheio")) nome = "esquerda";
    if (L === "cheio") nome = "cheio";
    if (temLado && L !== "dividido" && (nome === "centro" || nome === "cheio")) nome = "esquerda";
    if (!areas[nome]) { areas[nome] = el("div", "area area-" + nome); conteudo.appendChild(areas[nome]); }
    return areas[nome];
  };
  if (L === "dividido" && C.titulo) {
    const cab = el("div");
    cab.id = "cabecalho-dividido";
    const partes = [];
    if (C.selo) partes.push(el("div", "selo", C.selo));
    partes.push(el("h2", "", rico(C.titulo)));
    if (C.subtitulo) partes.push(el("div", "sub", rico(C.subtitulo)));
    partes.forEach(p => { cab.appendChild(p); if (p.className === "selo") cab.appendChild(el("br")); });
    area("direita").appendChild(cab);
    atualizadores.push(t => partes.forEach((p, i) => aplicar(p, t, 0.1 + i * 0.12, null, "direita", .6)));
  }

  // ------------------------------------------------------------ elementos
  const FAB = window.ROBO_FABRICAS = window.ROBO_FABRICAS || {};

  FAB.titulo = e => {
    const n = el("div", "txt h1", rico(e.texto));
    const box = el("div", "");
    box.style.textAlign = "center";
    if (e.kicker) box.appendChild(el("div", "selo", e.kicker));
    box.appendChild(n);
    if (e.sub) box.appendChild(el("div", "txt corpo", rico(e.sub)));
    return { no: box };
  };
  FAB.texto = e => ({ no: el("div", "txt " + (e.estilo || ""), rico(e.texto)) });

  FAB.topicos = e => {
    const ul = el("ul", "topicos");
    const lis = e.itens.map((it, i) => {
      const item = typeof it === "string" ? { texto: it } : it;
      const li = el("li");
      const marc = e.marcador === "check" ? "✓" : e.marcador === "ponto" ? "•" : String(i + 1);
      li.appendChild(el("span", "marcador", item.icone || marc));
      li.appendChild(el("span", "", rico(item.texto)));
      ul.appendChild(li);
      return [li, item];
    });
    return {
      no: ul,
      render: t => lis.forEach(([li, it], i) => {
        const tIn = it.tIn != null ? it.tIn : e.tIn + i * 0.35;
        aplicar(li, t, tIn, null, e.anim_itens || "esquerda");
        const prox = lis[i + 1];
        const tProx = prox ? (prox[1].tIn != null ? prox[1].tIn : e.tIn + (i + 1) * .35) : Infinity;
        li.classList.toggle("apagado", !!e.focar && t >= tProx);
      }),
    };
  };

  FAB.formula = e => {
    const box = el("div", "formula");
    if (e.rotulo) box.appendChild(el("span", "rotulo", rico(e.rotulo)));
    const f = el("div", "", katexStr(e.latex, true));
    box.appendChild(f);
    if (e.tamanho) box.style.fontSize = e.tamanho + "px";
    const dsts = (e.destacar || []).map(d => ({ d, nos: Array.from(f.querySelectorAll(".dst-" + d.nome)) }));
    return {
      no: box,
      render: t => dsts.forEach(({ d, nos }) => {
        const p = E.out(prog(t, d.tIn, .35)) * (d.tOut != null ? 1 - prog(t, d.tOut, .35) : 1);
        const cor = d.cor || C.cor_destaque;
        nos.forEach(n => {
          n.style.background = `color-mix(in srgb, ${cor} ${Math.round(p * 38)}%, transparent)`;
          n.style.boxShadow = p > 0 ? `0 0 0 ${4 * p}px color-mix(in srgb, ${cor} ${Math.round(p * 80)}%, transparent)` : "none";
          n.style.color = p > .5 ? cor : "";
        });
      }),
    };
  };

  FAB.passos = e => {
    const box = el("div", "passos");
    const linhas = e.linhas.map((ln, i) => {
      const item = typeof ln === "string" ? { latex: ln } : ln;
      const row = el("div", "linha");
      const corpo = el("div", item.final ? "final" : "", item.latex ? katexStr(item.latex, false) : rico(item.texto));
      row.appendChild(corpo);
      if (item.nota) row.appendChild(el("span", "nota", rico(item.nota)));
      box.appendChild(row);
      return [row, item];
    });
    return {
      no: box,
      render: t => linhas.forEach(([row, it], i) => {
        const tIn = it.tIn != null ? it.tIn : e.tIn + i * .8;
        aplicar(row, t, tIn, null, e.anim_linhas || "escrever", .7);
      }),
    };
  };

  FAB.destaque = e => {
    const box = el("div", "destaque");
    const v = el("div", "valor", "");
    box.appendChild(v);
    if (e.rotulo) box.appendChild(el("div", "rot", rico(e.rotulo)));
    const m = String(e.valor).match(/^(-?[\d.]*\d(?:,\d+)?)(.*)$/);
    const alvo = m ? parseFloat(m[1].replace(/\./g, "").replace(",", ".")) : null;
    const casas = m && m[1].includes(",") ? m[1].split(",")[1].length : 0;
    return {
      no: box,
      render: t => {
        if (alvo == null || e.contar === false) { v.innerHTML = rico(e.valor); return; }
        const p = E.out(prog(t, e.tIn, e.duracao_contagem || 1.2));
        v.textContent = (alvo * p).toFixed(casas).replace(".", ",").replace(/\B(?=(\d{3})+(?!\d))/g, casas ? "" : ".") + (m[2] || "");
      },
    };
  };

  FAB.quiz = e => {
    const box = el("div", "quiz");
    box.style.position = "relative";
    box.appendChild(el("div", "perg", rico(e.pergunta)));
    const alts = el("div", "alts");
    const letras = "ABCDE";
    const nos = e.alternativas.map((a, i) => {
      const n = el("div", "alt", `<span class="letra">${letras[i]}</span><span>${rico(a)}</span>`);
      alts.appendChild(n);
      return n;
    });
    box.appendChild(alts);
    const correta = typeof e.correta === "number" ? e.correta : letras.indexOf(String(e.correta).toUpperCase());
    const rel = svg("svg", { width: 110, height: 110, viewBox: "0 0 110 110", class: "relogio" });
    svg("circle", { cx: 55, cy: 55, r: 46, fill: "none", stroke: "rgba(255,255,255,.18)", "stroke-width": 10 }, rel);
    const arco = svg("circle", { cx: 55, cy: 55, r: 46, fill: "none", stroke: C.cor_destaque, "stroke-width": 10, "stroke-linecap": "round", transform: "rotate(-90 55 55)", "stroke-dasharray": 289 }, rel);
    const num = svg("text", { x: 55, y: 67, "text-anchor": "middle", "font-size": 34, "font-weight": 800, fill: "currentColor" }, rel);
    box.appendChild(rel);
    return {
      no: box,
      render: t => {
        nos.forEach((n, i) => aplicar(n, t, e.tIn + .3 + i * .18, null, "pop", .5));
        const tRev = e.revelar_tIn != null ? e.revelar_tIn : C.duracao - 1.5;
        const p = prog(t, e.tIn + .8, tRev - e.tIn - .8);
        arco.setAttribute("stroke-dashoffset", 289 * p);
        num.textContent = t < tRev ? Math.max(1, Math.ceil((tRev - t))) : "✓";
        rel.style.opacity = t >= e.tIn + .5 ? 1 : 0;
        const rev = t >= tRev;
        nos.forEach((n, i) => {
          n.classList.toggle("certa", rev && i === correta);
          if (rev && i !== correta) n.style.opacity = lerp(1, .38, prog(t, tRev, .4));
          if (rev && i === correta) n.style.transform = `scale(${1 + .06 * Math.sin(Math.PI * prog(t, tRev, .5))})`;
        });
      },
    };
  };

  // enunciado de exercício: rótulo, texto, dados que entram um a um e a pergunta em destaque
  FAB.enunciado = e => {
    const box = el("div", "enunciado");
    if (e.rotulo) box.appendChild(el("div", "rotulo", rico(e.rotulo)));
    box.appendChild(el("div", "texto", rico(e.texto)));
    const chips = el("div", "dados");
    const nos = (e.dados || []).map(d => {
      const n = el("div", "dado", rico(typeof d === "string" ? d : d.texto));
      chips.appendChild(n);
      return { n, tIn: typeof d === "object" && d.tIn != null ? d.tIn : null };
    });
    if (nos.length) box.appendChild(chips);
    const perg = e.pergunta ? el("div", "pergunta", rico(e.pergunta)) : null;
    if (perg) box.appendChild(perg);
    return {
      no: box,
      render: t => {
        nos.forEach((d, i) => aplicar(d.n, t, d.tIn != null ? d.tIn : e.tIn + .5 + i * .35, null, "pop", .45));
        if (perg) aplicar(perg, t, e.pergunta_tIn != null ? e.pergunta_tIn : e.tIn + .6 + nos.length * .35, null, "subir", .5);
      },
    };
  };

  function midia(e) {
    if (/\.(mp4|webm|mov)$/i.test(e.src || "")) {
      const v = el("video");
      v.src = e.src; v.muted = true; v.preload = "auto"; v.playsInline = true;
      window.__videos = window.__videos || [];
      window.__videos.push({ v, tIn: e.tIn, inicio: e.inicio || 0 });
      return v;
    }
    const i = el("img");
    i.src = e.src;
    return i;
  }
  FAB.imagem = e => {
    let box, alvo;
    if (e.moldura === "celular" || e.moldura === "notebook") {
      box = el("div", "moldura-" + e.moldura);
      const tampa = e.moldura === "notebook" ? el("div", "tampa") : box;
      const tela = el("div", "tela");
      alvo = midia(e);
      tela.appendChild(alvo);
      tampa.appendChild(tela);
      if (e.moldura === "notebook") { box.appendChild(tampa); box.appendChild(el("div", "base")); }
    } else {
      box = el("div", "");
      const solta = el("div", "imagem-solta");
      alvo = midia(e);
      solta.appendChild(alvo);
      if (e.largura) solta.style.width = e.largura + "px";
      box.appendChild(solta);
    }
    if (e.legenda) box.appendChild(el("div", "imagem-legenda", rico(e.legenda)));
    if (e.altura && e.moldura === "celular") { box.style.height = e.altura + "px"; box.style.width = e.altura * .49 + "px"; }
    const rolar = e.rolar; // {de: 0, ate: 60, em, dur} rolagem da tela em %
    return {
      no: box,
      render: t => {
        if (e.kenburns !== false && !e.moldura) {
          const k = prog(t, e.tIn, C.duracao - e.tIn);
          alvo.style.transform = `scale(${1.02 + .08 * k}) translate(${-1.5 * k}%, ${-1 * k}%)`;
        }
        if (rolar) alvo.style.objectPosition = `50% ${lerp(rolar.de || 0, rolar.ate || 100, E.inOut(prog(t, rolar.tIn ?? e.tIn, rolar.dur || 3)))}%`;
      },
    };
  };
  FAB.video = e => FAB.imagem(Object.assign({}, e, { kenburns: false }));

  FAB.codigo = e => {
    const pre = el("pre", "codigo");
    const total = e.codigo.length;
    return {
      no: pre,
      render: t => {
        const vel = e.velocidade || 38; // caracteres por segundo
        const n = Math.floor(clamp((t - e.tIn) * vel, 0, total));
        pre.textContent = e.codigo.slice(0, n) + (n < total && t >= e.tIn ? "▍" : "");
      },
    };
  };

  // fábricas extras (personagem, diagrama, gráfico, experimento) vêm de ilustracoes.js/experimentos.js
  const objs = C.elementos.map((e, i) => {
    const f = FAB[e.tipo];
    if (!f) throw new Error("tipo sem fábrica: " + e.tipo);
    const r = f(e, i);
    r.no.classList.add("el");
    if (e.largura && !["imagem", "video"].includes(e.tipo)) r.no.style.width = e.largura + "px";
    if (e.altura && !["imagem", "video"].includes(e.tipo)) r.no.style.height = e.altura + "px";
    if (e.estilo_css) r.no.setAttribute("style", (r.no.getAttribute("style") || "") + ";" + e.estilo_css);
    area(e.area || "centro").appendChild(r.no);
    return { e, ...r };
  });

  // ------------------------------------------------------------ legenda
  const leg = el("div");
  leg.id = "legenda";
  const caixa = el("div", "caixa");
  leg.appendChild(caixa);
  if (C.legendas) palco.appendChild(leg);
  const blocos = [];
  (function montarBlocos() {
    const toks = C.legenda || [];
    let atual = [], chars = 0;
    toks.forEach((tk, i) => {
      atual.push(tk);
      chars += tk.t.length + 1;
      const fimFrase = /[.!?…:]$/.test(tk.t);
      const virgula = /[,;]$/.test(tk.t) && chars > 30;
      if (fimFrase || virgula || chars > (C.legenda_max || 62) || i === toks.length - 1) {
        blocos.push(atual);
        atual = []; chars = 0;
      }
    });
  })();
  let blocoAtual = -1;
  function legendaRender(t) {
    if (!C.legendas || !blocos.length) return;
    let idx = -1;
    for (let i = 0; i < blocos.length; i++) {
      const a = blocos[i][0].a, b = blocos[i][blocos[i].length - 1].b;
      const fimJanela = i + 1 < blocos.length ? blocos[i + 1][0].a : b + .6;
      if (t >= a - .05 && t < Math.min(fimJanela, b + .9)) { idx = i; break; }
    }
    if (idx !== blocoAtual) {
      blocoAtual = idx;
      caixa.innerHTML = idx < 0 ? "" : blocos[idx].map((w, j) => `<span class="w" data-j="${j}">${w.t.replace(/</g, "&lt;")}</span>`).join(" ");
    }
    leg.style.opacity = idx < 0 ? 0 : 1;
    if (idx >= 0) caixa.querySelectorAll(".w").forEach((s, j) => s.classList.toggle("ativa", t >= blocos[idx][j].a && t < blocos[idx][j].b + .08));
  }

  // ------------------------------------------------------------ tempo para pensar
  // [[pensar:5]] na narração vira silêncio + este aviso com contagem regressiva
  const pensares = (C.pausas || []).filter(p => p.tipo === "pensar").map(p => {
    const box = el("div", "pensar");
    const rel = svg("svg", { width: 96, height: 96, viewBox: "0 0 96 96" });
    svg("circle", { cx: 48, cy: 48, r: 40, fill: "none", stroke: "rgba(255,255,255,.2)", "stroke-width": 9 }, rel);
    const arco = svg("circle", { cx: 48, cy: 48, r: 40, fill: "none", stroke: "currentColor", "stroke-width": 9, "stroke-linecap": "round", transform: "rotate(-90 48 48)", "stroke-dasharray": 251.3 }, rel);
    const num = svg("text", { x: 48, y: 60, "text-anchor": "middle", "font-size": 36, "font-weight": 800, fill: "currentColor" }, rel);
    box.appendChild(rel);
    box.appendChild(el("div", "msg", `<b>${C.pensar_titulo || "Sua vez!"}</b><span>${C.pensar_texto || "Pause o vídeo e tente resolver"}</span>`));
    palco.appendChild(box);
    return { box, arco, num, a: p.a, d: p.d };
  });
  function pensarRender(t) {
    pensares.forEach(p => {
      const ent = E.out(prog(t, p.a, .35)), sai = prog(t, p.a + p.d - .25, .3);
      const vis = t >= p.a && t < p.a + p.d + .1 ? ent * (1 - sai) : 0;
      p.box.style.opacity = vis;
      p.box.style.transform = `translate(-50%, ${(1 - ent) * 30}px)`;
      p.arco.setAttribute("stroke-dashoffset", 251.3 * prog(t, p.a, p.d));
      p.num.textContent = Math.max(1, Math.ceil(p.a + p.d - t));
    });
  }

  // ------------------------------------------------------------ véu / progresso
  const veu = el("div"); veu.id = "veu"; palco.appendChild(veu);
  let barra = null;
  if (C.barra_progresso) { barra = el("div"); barra.id = "progresso"; palco.appendChild(barra); }

  // ------------------------------------------------------------ render
  window.__render = async t => {
    fundoRender(t);
    atualizadores.forEach(f => f(t));
    for (const o of objs) {
      const p = aplicar(o.no, t, o.e.tIn, o.e.tOut, o.e.anim || (o.e.tipo === "personagem" ? "subir" : undefined), o.e.dur_anim || .55);
      if (o.render) o.render(t, p);
    }
    legendaRender(t);
    pensarRender(t);
    // entrada/saída: véu escuro nas seções, saída suave no fim da cena
    let v = 0;
    if (L === "secao") v = Math.max(v, 1 - prog(t, 0, .5));
    if (C.saida_escura) v = Math.max(v, prog(t, C.duracao - .45, .45));
    veu.style.opacity = v;
    const fimConteudo = 1 - prog(t, C.duracao - .32, .32) * (C.manter_no_fim ? 0 : 1);
    conteudo.style.opacity = fimConteudo;
    if (barra) barra.style.width = (100 * clamp(((C.t0 || 0) + t) / C.duracao_total)) + "%";
    if (window.__videos) {
      await Promise.all(window.__videos.map(({ v, tIn, inicio }) => new Promise(res => {
        const alvo = Math.max(0, t - tIn) + inicio;
        if (Math.abs(v.currentTime - alvo) < 1 / 120) return res();
        v.addEventListener("seeked", res, { once: true });
        v.currentTime = Math.min(alvo, (v.duration || 1e9) - 0.01);
        setTimeout(res, 1500);
      })));
    }
  };
  window.__pronto = (async () => {
    await document.fonts.ready;
    await Promise.all(Array.from(document.images).map(i => i.complete ? 1 : new Promise(r => { i.onload = i.onerror = r; })));
    if (window.__videos) await Promise.all(window.__videos.map(({ v }) => v.readyState >= 2 ? 1 : new Promise(r => { v.onloadeddata = r; v.onerror = r; setTimeout(r, 8000); })));
    await window.__render(0);
    return true;
  })();
})();
