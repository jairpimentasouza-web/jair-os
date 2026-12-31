/* Personagens, biblioteca de ilustrações, diagramas e gráficos.
 * Carregado ANTES de motor.js; usa window.ROBO só dentro das fábricas.
 */
(() => {
  "use strict";
  const FAB = window.ROBO_FABRICAS = window.ROBO_FABRICAS || {};
  const R = () => window.ROBO;

  // =================================================================
  // PERSONAGENS — elenco original, vetorial, com sincronia labial
  // =================================================================
  const ELENCO = {
    professor: { pele: "#E8B48A", cabelo: "#2B1D14", estilo: "curto", camisa: "#2F6FED", calca: "#273147", oculos: true, barba: true, sapato: "#1B1B1F" },
    professora: { pele: "#C98E62", cabelo: "#3A2418", estilo: "longo", camisa: "#E5484D", calca: "#2A2F45", oculos: true, barba: false, sapato: "#1B1B1F" },
    aluna: { pele: "#8D5A3B", cabelo: "#151010", estilo: "black", camisa: "#FFB020", calca: "#3B4A8C", oculos: false, barba: false, sapato: "#F4F4F4" },
    aluno: { pele: "#D9A27A", cabelo: "#5A3A22", estilo: "topete", camisa: "#20B26B", calca: "#2D3A5A", oculos: false, barba: false, sapato: "#F4F4F4" },
    cientista: { pele: "#F0C9A6", cabelo: "#9AA0A6", estilo: "careca", camisa: "#F7F9FC", calca: "#3A4256", oculos: true, barba: false, jaleco: true, sapato: "#1B1B1F" },
  };

  // ângulos: [ombro, cotovelo] em graus; 0 = braço caído; positivo = para fora/para cima
  const POSES = {
    neutro: { d: [8, 6], e: [8, 6] },
    explicando: { d: [38, 70], e: [30, 55] },
    apontando: { d: [100, 4], e: [10, 10] },
    apontando_cima: { d: [150, 10], e: [10, 10] },
    pensando: { d: [20, 150], e: [12, 70] },
    comemorando: { d: [155, -10], e: [155, -10] },
    acenando: { d: [135, 35], e: [8, 6] },
    cintura: { d: [42, -100], e: [42, -100] },
    segurando: { d: [25, 85], e: [25, 85] },
  };

  function corEscura(hex, f = .78) {
    const n = parseInt(hex.slice(1), 16);
    const r = Math.round(((n >> 16) & 255) * f), g = Math.round(((n >> 8) & 255) * f), b = Math.round((n & 255) * f);
    return `rgb(${r},${g},${b})`;
  }

  function cabelo(estilo, cor) {
    switch (estilo) {
      case "longo": return { tras: `<path d="M118 120 Q110 260 140 300 L260 300 Q290 260 282 120 Z" fill="${cor}"/>`,
        frente: `<path d="M120 135 Q130 55 200 52 Q275 55 282 140 Q250 95 200 98 Q150 100 120 135 Z" fill="${cor}"/>` };
      case "black": return { tras: `<circle cx="200" cy="110" r="102" fill="${cor}"/><circle cx="120" cy="140" r="46" fill="${cor}"/><circle cx="280" cy="140" r="46" fill="${cor}"/>`,
        frente: `<path d="M128 128 Q150 80 200 84 Q252 80 272 128 Q240 108 200 110 Q160 108 128 128Z" fill="${cor}"/>` };
      case "topete": return { tras: "", frente: `<path d="M122 140 Q118 70 190 58 Q215 40 250 60 Q290 80 280 140 Q262 100 220 102 Q240 84 214 80 Q180 104 122 140Z" fill="${cor}"/>` };
      case "careca": return { tras: "", frente: `<path d="M120 150 Q118 118 134 104 L140 150Z M280 150 Q282 118 266 104 L260 150Z" fill="${cor}"/>` };
      default: return { tras: "", frente: `<path d="M122 140 Q122 62 200 58 Q278 62 278 140 Q262 104 230 100 Q200 96 170 102 Q138 108 122 140Z" fill="${cor}"/>` };
    }
  }

  function montarPersonagem(cfg) {
    const c = Object.assign({}, ELENCO[cfg.personagem || "professor"] || ELENCO.professor, cfg.visual || {});
    const pele = c.pele, sombraPele = corEscura(pele, .86);
    const cab = cabelo(c.estilo, c.cabelo);
    const braco = (lado, cor) => `
      <g class="braco-${lado}">
        <path d="M0 0 L0 92" stroke="${cor}" stroke-width="40" stroke-linecap="round"/>
        <g class="ante-${lado}" transform="translate(0 92)">
          <path d="M0 0 L0 80" stroke="${cor}" stroke-width="36" stroke-linecap="round"/>
          <circle cx="0" cy="92" r="22" fill="${pele}"/>
        </g>
      </g>`;
    const corBraco = c.jaleco ? "#EEF2F7" : corEscura(c.camisa, .88);
    const html = `
    <svg viewBox="0 0 400 640" class="svg-personagem" overflow="visible">
      <ellipse cx="200" cy="626" rx="120" ry="14" fill="rgba(0,0,0,.25)"/>
      <g class="corpo">
        <rect x="150" y="430" width="44" height="170" rx="20" fill="${c.calca}"/>
        <rect x="206" y="430" width="44" height="170" rx="20" fill="${c.calca}"/>
        <ellipse cx="166" cy="606" rx="36" ry="17" fill="${c.sapato}"/>
        <ellipse cx="234" cy="606" rx="36" ry="17" fill="${c.sapato}"/>
        <path d="M128 280 Q128 246 168 240 L232 240 Q272 246 272 280 L266 450 L134 450 Z" fill="${c.camisa}"/>
        ${c.jaleco ? `<path d="M128 280 Q128 246 168 240 L186 240 L196 452 L134 452 Z M272 280 Q272 246 232 240 L214 240 L204 452 L266 452 Z" fill="#FFFFFF"/><path d="M196 252 L196 452" stroke="#D6DCE6" stroke-width="3"/>` : ""}
        <g transform="translate(140 266)">${braco("d", corBraco)}</g>
        <g transform="translate(260 266)" class="espelho">${braco("e", corBraco)}</g>
        <path d="M178 240 L200 270 L222 240" fill="${sombraPele}"/>
        <rect x="184" y="214" width="32" height="36" rx="10" fill="${sombraPele}"/>
        <g class="cabeca">
          ${cab.tras}
          <ellipse cx="122" cy="160" rx="14" ry="20" fill="${sombraPele}"/>
          <ellipse cx="278" cy="160" rx="14" ry="20" fill="${sombraPele}"/>
          <ellipse cx="200" cy="148" rx="80" ry="88" fill="${pele}"/>
          ${c.barba ? `<path d="M126 170 Q132 236 200 240 Q268 236 274 170 Q262 200 238 206 Q200 214 162 206 Q138 200 126 170Z" fill="${c.cabelo}" opacity=".9"/>` : ""}
          ${cab.frente}
          <g class="sobrancelhas" fill="none" stroke="${c.cabelo === "#9AA0A6" ? "#6B7078" : c.cabelo}" stroke-width="7" stroke-linecap="round">
            <path class="sob-d" d="M150 112 Q166 104 182 110"/><path class="sob-e" d="M218 110 Q234 104 250 112"/>
          </g>
          <g class="olhos">
            <g class="olho" transform="translate(166 142)"><ellipse rx="13" ry="15" fill="#fff"/><circle class="pupila" r="8" fill="#1E2230"/><circle cx="3" cy="-3" r="2.6" fill="#fff"/></g>
            <g class="olho" transform="translate(234 142)"><ellipse rx="13" ry="15" fill="#fff"/><circle class="pupila" r="8" fill="#1E2230"/><circle cx="3" cy="-3" r="2.6" fill="#fff"/></g>
          </g>
          ${c.oculos ? `<g fill="none" stroke="#1E2230" stroke-width="5"><rect x="140" y="120" width="52" height="44" rx="14"/><rect x="208" y="120" width="52" height="44" rx="14"/><path d="M192 140 L208 140"/></g>` : ""}
          <path d="M200 150 Q192 178 200 182" fill="none" stroke="${sombraPele}" stroke-width="5" stroke-linecap="round"/>
          <ellipse cx="150" cy="186" rx="14" ry="8" fill="#FF7A7A" opacity=".25"/><ellipse cx="250" cy="186" rx="14" ry="8" fill="#FF7A7A" opacity=".25"/>
          <path class="boca" fill="#7A2430" stroke="#5A1622" stroke-width="3"/>
        </g>
      </g>
    </svg>`;
    return html;
  }

  function bocaPath(abertura, expressao) {
    // abertura 0..1; expressão muda o formato
    if (expressao === "surpreso") return `M186 ${200 - 6 * abertura} Q200 ${184 - 8 * abertura} 214 ${200 - 6 * abertura} Q216 ${214 + 10 * abertura} 200 ${218 + 10 * abertura} Q184 ${214 + 10 * abertura} 186 ${200 - 6 * abertura}Z`;
    const larg = expressao === "pensativo" ? 16 : 26;
    const sorriso = expressao === "pensativo" ? 2 : expressao === "triste" ? -8 : 10;
    const a = 3 + 22 * abertura;
    return `M${200 - larg} 198 Q200 ${198 + sorriso} ${200 + larg} 198 Q200 ${198 + sorriso + a} ${200 - larg} 198Z`;
  }

  FAB.personagem = e => {
    const { el, clamp, E, prog, lerp, rico } = R();
    const C = window.CENA;
    const box = el("div", "personagem");
    const alt = e.altura || 640;
    box.style.width = alt * 400 / 640 + "px";
    box.style.height = alt + "px";
    box.innerHTML = montarPersonagem(e);
    const s = box.querySelector("svg");
    s.style.width = "100%"; s.style.height = "100%";
    if (e.espelhar) s.style.transform = "scaleX(-1)";
    const q = sel => s.querySelector(sel);
    const bd = q(".braco-d"), be = q(".braco-e"), ad = q(".ante-d"), ae = q(".ante-e");
    const corpo = q(".corpo"), cabeca = q(".cabeca"), boca = q(".boca");
    const olhos = s.querySelectorAll(".olho"), pupilas = s.querySelectorAll(".pupila");
    const sobs = [q(".sob-d"), q(".sob-e")];
    const poses = [{ tIn: -1, pose: e.pose || "neutro", expressao: e.expressao || "feliz" }].concat((e.poses || []).map(p => Object.assign({ pose: "neutro" }, p)));
    poses.sort((a, b) => a.tIn - b.tIn);
    const baloes = (e.baloes || []).map(b => {
      const n = el("div", "balao", rico(b.texto));
      n.style.left = (e.balao_x != null ? e.balao_x : alt * .45) + "px";
      n.style.bottom = (alt * .93) + "px";
      box.appendChild(n);
      return [n, b];
    });
    const fala = e.fala === false ? [] : (e.fala_tempos || C.fala || []);
    const semente = (e.semente || 0) + (C.t0 || 0) * 0;

    function abertura(t) {
      for (const [a, b] of fala) {
        if (t >= a && t <= b) {
          const fase = (t - a) * 2 * Math.PI * 4.2 + semente;
          return clamp(.25 + .75 * Math.abs(Math.sin(fase)) * (0.6 + .4 * Math.sin(fase * .37 + 1)));
        }
        if (a > t) break;
      }
      return 0;
    }
    function poseEm(t) {
      let ant = poses[0], atu = poses[0];
      for (const p of poses) if (p.tIn <= t) { ant = atu; atu = p; }
      const k = E.inOut(prog(t, atu.tIn, .45));
      const P0 = POSES[ant.pose] || POSES.neutro, P1 = POSES[atu.pose] || POSES.neutro;
      const mix = (a, b) => [lerp(a[0], b[0], k), lerp(a[1], b[1], k)];
      return { d: mix(P0.d, P1.d), e: mix(P0.e, P1.e), expressao: k > .5 ? atu.expressao || "feliz" : ant.expressao || "feliz", pose: atu.pose, tPose: atu.tIn };
    }
    return {
      no: box,
      render: t => {
        const p = poseEm(t);
        let [od, cd] = p.d;
        const [oe, ce] = p.e;
        if (p.pose === "acenando") cd += 22 * Math.sin((t - p.tPose) * 9);
        bd.setAttribute("transform", `rotate(${od})`);
        ad.setAttribute("transform", `translate(0 92) rotate(${-cd})`);
        be.setAttribute("transform", `scale(-1 1) rotate(${oe})`);
        ae.setAttribute("transform", `translate(0 92) rotate(${-ce})`);
        const ab = abertura(t);
        const respira = Math.sin(t * 2.1) * 3;
        corpo.setAttribute("transform", `translate(0 ${respira * .4})`);
        const inclina = Math.sin(t * .9) * 2.2 + (ab > 0 ? Math.sin(t * 5) * 1.6 : 0);
        cabeca.setAttribute("transform", `rotate(${inclina} 200 220) translate(0 ${-ab * 2})`);
        boca.setAttribute("d", bocaPath(ab, p.expressao));
        // piscar determinístico (a cada ~3,7 s, 0,14 s)
        const ciclo = (t + (e.semente || 0) * .7) % 3.7;
        const fech = ciclo < .14 ? Math.sin(ciclo / .14 * Math.PI) : 0;
        olhos.forEach(o => { const tr = o.getAttribute("transform").split(" scale")[0]; o.setAttribute("transform", `${tr} scale(1 ${1 - .92 * fech})`); });
        const olhar = e.olhar === "frente" ? 0 : (p.pose.startsWith("apontando") ? 4 : 0);
        pupilas.forEach(u => u.setAttribute("cx", olhar));
        const ergue = p.expressao === "surpreso" ? -9 : ab > .6 ? -3 : 0;
        sobs.forEach(sb => sb.setAttribute("transform", `translate(0 ${ergue})`));
        baloes.forEach(([n, b]) => {
          R().aplicar(n, t, b.tIn, b.tOut != null ? b.tOut : (b.tIn + (b.dur || 3.2)), "pop", .45);
        });
      },
    };
  };

  // =================================================================
  // BIBLIOTECA DE OBJETOS (coordenadas locais ~ caixa 20×20 centrada em 0,0)
  // =================================================================
  const OBJ = {
    bloco: c => `<rect x="-10" y="-10" width="20" height="20" rx="2" fill="${c || "#F59E0B"}" stroke="rgba(0,0,0,.25)" stroke-width=".8"/><path d="M-10 -6 L10 -6" stroke="rgba(255,255,255,.35)" stroke-width="1"/>`,
    caixa: c => `<rect x="-10" y="-9" width="20" height="18" rx="1.5" fill="${c || "#C68A4E"}"/><path d="M-10 -9 L10 9 M10 -9 L-10 9" stroke="rgba(0,0,0,.18)" stroke-width="1.6"/><rect x="-10" y="-9" width="20" height="18" rx="1.5" fill="none" stroke="#8A5A2B" stroke-width="1.2"/>`,
    carrinho: c => `<rect x="-14" y="-9" width="28" height="11" rx="2.5" fill="${c || "#EF4444"}"/><rect x="-9" y="-14" width="12" height="6" rx="1.5" fill="${c || "#EF4444"}" opacity=".85"/><circle cx="-8" cy="4" r="4.2" fill="#1F2937"/><circle cx="8" cy="4" r="4.2" fill="#1F2937"/><circle cx="-8" cy="4" r="1.6" fill="#D1D5DB"/><circle cx="8" cy="4" r="1.6" fill="#D1D5DB"/>`,
    carro: c => `<path d="M-20 2 L-18 -6 Q-16 -9 -12 -9 L-6 -15 Q-3 -17 2 -17 L8 -17 Q12 -17 15 -12 L18 -8 Q21 -7 21 -3 L21 2 Z" fill="${c || "#2F6FED"}"/><path d="M-4 -14 L1 -14.5 L1 -9 L-9 -9 Z M4 -14.5 L9 -14.5 L13 -9 L4 -9Z" fill="#BFE3FF"/><circle cx="-11" cy="3" r="4.5" fill="#111827"/><circle cx="12" cy="3" r="4.5" fill="#111827"/><circle cx="-11" cy="3" r="1.8" fill="#9CA3AF"/><circle cx="12" cy="3" r="1.8" fill="#9CA3AF"/>`,
    caminhao: c => `<rect x="-24" y="-20" width="30" height="20" rx="1.5" fill="${c || "#F8FAFC"}" stroke="#94A3B8" stroke-width=".8"/><path d="M6 -14 L15 -14 Q18 -14 20 -10 L24 -4 L24 0 L6 0Z" fill="#EF4444"/><path d="M9 -12 L15 -12 L19 -6 L9 -6Z" fill="#BFE3FF"/><rect x="-24" y="-1" width="48" height="3" fill="#475569"/><circle cx="-16" cy="4" r="4.5" fill="#111827"/><circle cx="-6" cy="4" r="4.5" fill="#111827"/><circle cx="16" cy="4" r="4.5" fill="#111827"/><circle cx="-16" cy="4" r="1.8" fill="#9CA3AF"/><circle cx="-6" cy="4" r="1.8" fill="#9CA3AF"/><circle cx="16" cy="4" r="1.8" fill="#9CA3AF"/>`,
    bola_futebol: () => `<circle r="8" fill="#F8FAFC" stroke="#111827" stroke-width=".8"/><path d="M0 -3 L3 -1 L2 2.5 L-2 2.5 L-3 -1Z" fill="#111827"/><path d="M0 -3 L0 -8 M3 -1 L7.5 -2.5 M2 2.5 L4.5 6.5 M-2 2.5 L-4.5 6.5 M-3 -1 L-7.5 -2.5" stroke="#111827" stroke-width=".8"/>`,
    skate: c => `<path d="M-14 -2 L14 -2 Q17 -2 17 -4.5 M-14 -2 Q-17 -2 -17 -4.5" stroke="${c || "#F59E0B"}" stroke-width="2.4" fill="none" stroke-linecap="round"/><circle cx="-9" cy="1.5" r="2.4" fill="#111827"/><circle cx="9" cy="1.5" r="2.4" fill="#111827"/>`,
    bola: c => `<circle r="8" fill="${c || "#F97316"}"/><path d="M-8 0 Q0 -4 8 0 M0 -8 Q-4 0 0 8" stroke="rgba(0,0,0,.25)" stroke-width="1" fill="none"/><circle cx="-3" cy="-3" r="2.2" fill="rgba(255,255,255,.45)"/>`,
    bola_tenis: () => `<circle r="7" fill="#C7F03C"/><path d="M-5 -5 Q0 0 -5 5 M5 -5 Q0 0 5 5" stroke="#fff" stroke-width="1.2" fill="none"/>`,
    esfera: c => `<defs><radialGradient id="gEsf" cx="35%" cy="35%"><stop offset="0" stop-color="#fff" stop-opacity=".8"/><stop offset=".4" stop-color="${c || "#60A5FA"}"/><stop offset="1" stop-color="${corEscura(c || "#60A5FA", .5)}"/></radialGradient></defs><circle r="8" fill="url(#gEsf)"/>`,
    pena: () => `<path d="M0 10 Q-8 -2 4 -12 Q8 -2 0 10Z" fill="#E5E7EB" stroke="#9CA3AF" stroke-width=".6"/><path d="M0 10 L3 -9" stroke="#9CA3AF" stroke-width=".7"/>`,
    maca: () => `<path d="M0 -6 Q-9 -10 -9 0 Q-9 10 0 9 Q9 10 9 0 Q9 -10 0 -6Z" fill="#E11D48"/><path d="M0 -6 Q1 -10 3 -12" stroke="#7C4A1E" stroke-width="1.4" fill="none"/><path d="M2 -9 Q7 -12 8 -8 Q4 -7 2 -9Z" fill="#22C55E"/>`,
    polia: () => `<circle r="9" fill="#9CA3AF" stroke="#4B5563" stroke-width="1.2"/><circle r="2.2" fill="#374151"/><path d="M0 -9 L0 -16" stroke="#4B5563" stroke-width="2"/>`,
    terra: () => `<circle r="10" fill="#2563EB"/><path d="M-6 -5 Q-2 -8 2 -5 Q4 -1 0 1 Q-4 0 -6 -5Z M2 3 Q7 1 7 6 Q3 9 1 6Z M-8 3 Q-6 2 -5 5 Q-7 6 -8 3Z" fill="#22C55E"/><circle r="10" fill="none" stroke="rgba(255,255,255,.25)" stroke-width="1.2"/>`,
    lua: () => `<circle r="7" fill="#D1D5DB"/><circle cx="-2" cy="-2" r="1.6" fill="#9CA3AF"/><circle cx="3" cy="2" r="1.1" fill="#9CA3AF"/>`,
    sol: () => `<g stroke="#FBBF24" stroke-width="2" stroke-linecap="round">${Array.from({ length: 12 }, (_, i) => { const a = i * Math.PI / 6; return `<path d="M${Math.cos(a) * 11} ${Math.sin(a) * 11} L${Math.cos(a) * 15} ${Math.sin(a) * 15}"/>`; }).join("")}</g><circle r="9" fill="#FCD34D"/>`,
    lampada: c => `<path d="M0 -12 Q9 -12 9 -3 Q9 2 4 6 L4 9 L-4 9 L-4 6 Q-9 2 -9 -3 Q-9 -12 0 -12Z" fill="${c || "#FDE047"}"/><rect x="-4" y="9" width="8" height="4" rx="1" fill="#9CA3AF"/><path d="M-2 4 L0 -2 L2 4" stroke="#B45309" stroke-width=".9" fill="none"/>`,
    pilha: () => `<rect x="-6" y="-12" width="12" height="22" rx="2" fill="#111827"/><rect x="-6" y="-12" width="12" height="8" rx="2" fill="#F59E0B"/><rect x="-2.5" y="-14.5" width="5" height="3" rx="1" fill="#9CA3AF"/><text x="0" y="5" font-size="6" text-anchor="middle" fill="#fff" font-weight="800">+</text>`,
    ima: () => `<path d="M-10 -10 L-10 4 Q-10 12 0 12 Q10 12 10 4 L10 -10 L4 -10 L4 4 Q4 6 0 6 Q-4 6 -4 4 L-4 -10Z" fill="#EF4444"/><rect x="-10" y="-12" width="6" height="5" fill="#E5E7EB"/><rect x="4" y="-12" width="6" height="5" fill="#E5E7EB"/>`,
    termometro: () => `<rect x="-3" y="-13" width="6" height="20" rx="3" fill="#F3F4F6" stroke="#9CA3AF" stroke-width=".8"/><circle cy="9" r="5" fill="#EF4444"/><rect x="-1.4" y="-6" width="2.8" height="14" fill="#EF4444"/>`,
    balanca: () => `<rect x="-12" y="4" width="24" height="7" rx="2" fill="#6B7280"/><rect x="-9" y="-1" width="18" height="5" rx="1.5" fill="#D1D5DB"/><rect x="-5" y="6" width="10" height="3" rx="1" fill="#A7F3D0"/>`,
    foguete: () => `<path d="M0 -14 Q7 -6 6 8 L-6 8 Q-7 -6 0 -14Z" fill="#E5E7EB"/><circle cy="-3" r="3" fill="#60A5FA"/><path d="M-6 2 L-10 10 L-6 8Z M6 2 L10 10 L6 8Z" fill="#EF4444"/><path d="M-3 9 Q0 17 3 9Z" fill="#F59E0B"/>`,
    predio: () => `<rect x="-9" y="-14" width="18" height="28" fill="#64748B"/>${[-9, -3, 3, 9].map(y => `<rect x="-6" y="${y - 3}" width="4" height="3" fill="#FDE68A"/><rect x="2" y="${y - 3}" width="4" height="3" fill="#FDE68A"/>`).join("")}`,
    arvore: () => `<rect x="-1.8" y="2" width="3.6" height="12" fill="#7C4A1E"/><circle cy="-4" r="9" fill="#16A34A"/><circle cx="-5" cy="0" r="5" fill="#15803D"/><circle cx="5" cy="-1" r="5" fill="#22C55E"/>`,
    nuvem: () => `<path d="M-12 4 Q-14 -3 -7 -4 Q-5 -11 2 -9 Q8 -12 10 -5 Q15 -4 14 2 Q14 6 9 6 L-9 6 Q-13 6 -12 4Z" fill="#F8FAFC"/>`,
    raio: () => `<path d="M2 -14 L-7 2 L0 2 L-3 14 L8 -3 L1 -3Z" fill="#FACC15"/>`,
    chama: () => `<path d="M0 12 Q-9 8 -7 -1 Q-5 -6 -2 -12 Q0 -5 4 -6 Q9 0 7 6 Q5 12 0 12Z" fill="#F97316"/><path d="M0 11 Q-4 8 -3 3 Q-1 0 0 -3 Q2 2 3 3 Q4 8 0 11Z" fill="#FDE047"/>`,
    gota: () => `<path d="M0 -12 Q8 0 8 4 Q8 11 0 11 Q-8 11 -8 4 Q-8 0 0 -12Z" fill="#38BDF8"/><circle cx="-3" cy="3" r="1.8" fill="rgba(255,255,255,.6)"/>`,
    atomo: () => `<g fill="none" stroke="#60A5FA" stroke-width="1.2"><ellipse rx="13" ry="5"/><ellipse rx="13" ry="5" transform="rotate(60)"/><ellipse rx="13" ry="5" transform="rotate(-60)"/></g><circle r="3" fill="#F43F5E"/>`,
    relogio: () => `<circle r="11" fill="#F8FAFC" stroke="#334155" stroke-width="1.6"/><path d="M0 0 L0 -7 M0 0 L5 2" stroke="#334155" stroke-width="1.4" stroke-linecap="round"/><rect x="-2" y="-15" width="4" height="3" fill="#334155"/>`,
    livro: () => `<path d="M-12 -8 L0 -6 L12 -8 L12 8 L0 10 L-12 8Z" fill="#F8FAFC" stroke="#94A3B8" stroke-width=".8"/><path d="M0 -6 L0 10" stroke="#94A3B8" stroke-width=".8"/><path d="M-12 8 L0 10 L12 8 L12 10 L0 12 L-12 10Z" fill="#2F6FED"/>`,
    lupa: () => `<circle cx="-2" cy="-2" r="7" fill="rgba(191,227,255,.4)" stroke="#334155" stroke-width="2"/><path d="M3 3 L10 10" stroke="#334155" stroke-width="3" stroke-linecap="round"/>`,
    mola: () => `<path d="M-14 0 ${Array.from({ length: 8 }, (_, i) => `L${-11 + i * 3.2} ${i % 2 ? 5 : -5}`).join(" ")} L14 0" fill="none" stroke="#64748B" stroke-width="1.6"/>`,
    dinamometro: () => `<rect x="-3" y="-14" width="6" height="22" rx="2" fill="#E5E7EB" stroke="#64748B" stroke-width=".8"/>${[-10, -6, -2, 2, 6].map(y => `<path d="M-3 ${y} L-1 ${y}" stroke="#64748B" stroke-width=".6"/>`).join("")}<path d="M0 8 L0 13" stroke="#64748B" stroke-width="1"/><path d="M-2 13 Q0 16 2 13" stroke="#64748B" stroke-width="1" fill="none"/>`,
    copo: () => `<path d="M-8 -10 L8 -10 L6 10 L-6 10Z" fill="rgba(191,227,255,.35)" stroke="#94A3B8" stroke-width="1"/><path d="M-7.2 -2 L7.2 -2 L6 10 L-6 10Z" fill="#38BDF8" opacity=".7"/>`,
    tomada: () => `<rect x="-9" y="-11" width="18" height="22" rx="4" fill="#F8FAFC" stroke="#CBD5E1"/><circle cx="-3" cy="-1" r="1.8" fill="#334155"/><circle cx="3" cy="-1" r="1.8" fill="#334155"/>`,
    celular: () => `<rect x="-7" y="-13" width="14" height="26" rx="3" fill="#111827"/><rect x="-5.5" y="-10.5" width="11" height="20" rx="1.5" fill="#38BDF8"/>`,
    estrela: c => `<path d="M0 -11 L3 -3 L11 -3 L5 2 L7 10 L0 5 L-7 10 L-5 2 L-11 -3 L-3 -3Z" fill="${c || "#FACC15"}"/>`,
  };
  window.ROBO_OBJETOS = OBJ;

  // =================================================================
  // DIAGRAMA — formas em unidades (vista padrão 160×90)
  // =================================================================
  FAB.diagrama = e => {
    const { el, svg, aplicar, prog, E, lerp, rico } = R();
    const C = window.CENA;
    const [VW, VH] = e.vista || [160, 90];
    const box = el("div", "");
    box.style.width = (e.largura || 1500) + "px";
    box.style.height = (e.altura || (e.largura || 1500) * VH / VW) + "px";
    const s = svg("svg", { viewBox: `0 0 ${VW} ${VH}`, class: "svg-area", overflow: "visible" });
    box.appendChild(s);
    const defs = svg("defs", {}, s);
    let nSeta = 0;
    const marcador = cor => {
      const id = "ponta" + (nSeta++);
      const m = svg("marker", { id, viewBox: "0 0 10 10", refX: 7, refY: 5, markerWidth: 4, markerHeight: 4, orient: "auto-start-reverse" }, defs);
      svg("path", { d: "M0 0 L10 5 L0 10 Z", fill: cor }, m);
      return id;
    };
    const corT = getComputedStyle(document.body).getPropertyValue("--texto") || "#fff";
    const itens = e.formas.map(f => {
      const g = svg("g", {}, s);
      const cor = f.cor || (f.tipo === "seta" ? C.cor_destaque : corT);
      let desenhavel = null, comp = 0;
      switch (f.tipo) {
        case "caixa":
          svg("rect", { x: f.x - f.l / 2, y: f.y - f.a / 2, width: f.l, height: f.a, rx: f.raio || 1.5, fill: f.cor || "#F59E0B", stroke: "rgba(0,0,0,.25)", "stroke-width": .5 }, g);
          if (f.rotulo) svg("text", { x: f.x, y: f.y + 1.8, "text-anchor": "middle", "font-size": f.tamanho || 5, "font-weight": 800, fill: "#0B1430" }, g).textContent = f.rotulo;
          break;
        case "circulo":
          svg("circle", { cx: f.x, cy: f.y, r: f.r, fill: f.cor || "#60A5FA", stroke: f.contorno || "none", "stroke-width": .6 }, g);
          if (f.rotulo) svg("text", { x: f.x, y: f.y + 1.8, "text-anchor": "middle", "font-size": f.tamanho || 5, "font-weight": 800, fill: "#0B1430" }, g).textContent = f.rotulo;
          break;
        case "linha": case "seta": {
          const l = svg("line", { x1: f.x1, y1: f.y1, x2: f.x2, y2: f.y2, stroke: cor, "stroke-width": f.espessura || (f.tipo === "seta" ? 1.4 : .6), "stroke-linecap": "round" }, g);
          if (f.tracejada) l.setAttribute("stroke-dasharray", "2 1.5");
          if (f.tipo === "seta") l.setAttribute("marker-end", `url(#${marcador(cor)})`);
          comp = Math.hypot(f.x2 - f.x1, f.y2 - f.y1);
          desenhavel = l;
          if (f.rotulo) {
            const fo = svg("foreignObject", { x: (f.x2 + (f.rx || 0)) - 20, y: f.y2 + (f.ry != null ? f.ry : -9) - 5, width: 40, height: 10, overflow: "visible" }, g);
            const d = el("div", "", rico(f.rotulo));
            Object.assign(d.style, { fontSize: (f.tamanho || 4.6) + "px", fontWeight: 800, color: cor, textAlign: "center", lineHeight: "10px", whiteSpace: "nowrap" });
            fo.appendChild(d);
          }
          break;
        }
        case "texto": {
          const fo = svg("foreignObject", { x: f.x - 60, y: f.y - 6, width: 120, height: 12, overflow: "visible" }, g);
          const d = el("div", "", rico(f.texto));
          Object.assign(d.style, { fontSize: (f.tamanho || 5) + "px", fontWeight: f.peso || 700, color: f.cor || corT, textAlign: f.alinhar || "center", lineHeight: "12px", whiteSpace: "nowrap" });
          fo.appendChild(d);
          break;
        }
        case "objeto": {
          const gg = svg("g", { transform: `translate(${f.x} ${f.y}) rotate(${f.rot || 0}) scale(${f.escala || 1})` }, g);
          gg.innerHTML = (OBJ[f.nome] || OBJ.bloco)(f.cor);
          break;
        }
        case "personagem_mini": {
          const gg = svg("g", { transform: `translate(${f.x - (f.escala || 1) * 10} ${f.y - (f.escala || 1) * 32}) scale(${(f.escala || 1) * .05})` }, g);
          gg.innerHTML = montarPersonagem(f).replace(/^\s*<svg[^>]*>/, "").replace(/<\/svg>\s*$/, "");
          break;
        }
        case "chao": {
          const x1 = f.x1 ?? 0, x2 = f.x2 ?? VW;
          svg("line", { x1, y1: f.y, x2, y2: f.y, stroke: f.cor || corT, "stroke-width": .7 }, g);
          for (let x = x1; x < x2; x += 3) svg("line", { x1: x, y1: f.y + .4, x2: x - 2, y2: f.y + 2.6, stroke: f.cor || corT, "stroke-width": .35, opacity: .6 }, g);
          break;
        }
        case "cota": {
          const cor2 = f.cor || corT;
          const l = svg("line", { x1: f.x1, y1: f.y1, x2: f.x2, y2: f.y2, stroke: cor2, "stroke-width": .4 }, g);
          const id = marcador(cor2);
          l.setAttribute("marker-end", `url(#${id})`); l.setAttribute("marker-start", `url(#${id})`);
          const t2 = svg("text", { x: (f.x1 + f.x2) / 2 + (f.dx || 0), y: (f.y1 + f.y2) / 2 + (f.dy != null ? f.dy : -1.6), "text-anchor": "middle", "font-size": f.tamanho || 4, "font-weight": 700, fill: cor2 }, g);
          t2.textContent = f.texto || "";
          break;
        }
        case "arco": { // ângulo
          const r = f.r || 8, a1 = (f.de || 0) * Math.PI / 180, a2 = (f.ate || 30) * Math.PI / 180;
          svg("path", { d: `M${f.x + r * Math.cos(a1)} ${f.y - r * Math.sin(a1)} A${r} ${r} 0 0 0 ${f.x + r * Math.cos(a2)} ${f.y - r * Math.sin(a2)}`, fill: "none", stroke: f.cor || corT, "stroke-width": .5 }, g);
          if (f.texto) { const am = (a1 + a2) / 2; svg("text", { x: f.x + (r + 3.5) * Math.cos(am), y: f.y - (r + 3.5) * Math.sin(am) + 1.4, "text-anchor": "middle", "font-size": f.tamanho || 4, "font-weight": 700, fill: f.cor || corT }, g).textContent = f.texto; }
          break;
        }
        case "poligono":
          svg("polygon", { points: f.pontos.map(p => p.join(",")).join(" "), fill: f.cor || "rgba(255,255,255,.12)", stroke: f.contorno || corT, "stroke-width": .5 }, g);
          break;
      }
      return { f, g, desenhavel, comp };
    });
    return {
      no: box,
      render: t => itens.forEach(({ f, g, desenhavel, comp }, i) => {
        const tIn = f.tIn != null ? f.tIn : e.tIn + i * .12;
        const tOut = f.tOut;
        if (desenhavel && (f.anim || "desenhar") === "desenhar") {
          const p = E.inOut(prog(t, tIn, f.dur || .7));
          desenhavel.setAttribute("x2", lerp(f.x1, f.x2, p));
          desenhavel.setAttribute("y2", lerp(f.y1, f.y2, p));
          g.style.opacity = (p > 0 ? 1 : 0) * (tOut != null ? 1 - prog(t, tOut, .4) : 1);
          return;
        }
        const pIn = prog(t, tIn, .45);
        let o = pIn * (tOut != null ? 1 - prog(t, tOut, .4) : 1);
        let tr = "";
        if ((f.anim || "pop") === "pop") {
          const s2 = lerp(.3, 1, E.back(pIn));
          const meio = (a, b) => (a != null && b != null ? (a + b) / 2 : null);
          const cx = f.x ?? meio(f.x1, f.x2) ?? VW / 2, cy = f.y ?? meio(f.y1, f.y2) ?? VH / 2;
          tr = `translate(${cx} ${cy}) scale(${s2}) translate(${-cx} ${-cy})`;
        }
        if (f.movimento) {
          const m = f.movimento;
          const pm = (E[m.suave || "inOut"] || E.inOut)(prog(t, m.tIn ?? tIn + .5, m.dur || 1.5));
          tr = `translate(${(m.para[0] - (f.x || 0)) * pm} ${(m.para[1] - (f.y || 0)) * pm}) ` + tr;
        }
        g.setAttribute("transform", tr);
        g.style.opacity = clamp01(o);
      }),
    };
  };
  const clamp01 = x => Math.max(0, Math.min(1, x));

  // =================================================================
  // GRÁFICO — curvas amostradas pelo Python (números determinísticos)
  // =================================================================
  function passoBonito(intervalo, alvo = 6) {
    const bruto = intervalo / alvo;
    const pot = Math.pow(10, Math.floor(Math.log10(bruto)));
    const n = bruto / pot;
    return (n < 1.5 ? 1 : n < 3 ? 2 : n < 7 ? 5 : 10) * pot;
  }
  FAB.grafico = e => {
    const { el, svg, prog, E, fmt, lerp } = R();
    const C = window.CENA;
    const PW = e.largura || 1300, PH = e.altura || 680;
    const box = el("div", "");
    box.style.width = PW + "px"; box.style.height = PH + "px";
    const s = svg("svg", { viewBox: `0 0 ${PW} ${PH}`, class: "svg-area", overflow: "visible" });
    box.appendChild(s);
    const m = { l: 110, r: 50, t: 40, b: 90 };
    const [x0, x1] = e.x, [y0, y1] = e.y;
    const X = x => m.l + (x - x0) / (x1 - x0) * (PW - m.l - m.r);
    const Y = y => PH - m.b - (y - y0) / (y1 - y0) * (PH - m.t - m.b);
    const corT = getComputedStyle(document.body).getPropertyValue("--texto").trim() || "#fff";
    const eixos = svg("g", {}, s);
    const sx = e.passo_x || passoBonito(x1 - x0), sy = e.passo_y || passoBonito(y1 - y0);
    for (let v = Math.ceil(x0 / sx) * sx; v <= x1 + 1e-9; v += sx) {
      svg("line", { x1: X(v), y1: Y(y0), x2: X(v), y2: Y(y1), stroke: corT, opacity: .08 }, eixos);
      svg("text", { x: X(v), y: Y(y0) + 40, "text-anchor": "middle", "font-size": 26, fill: corT, opacity: .75 }, eixos).textContent = fmt(v, 2);
    }
    for (let v = Math.ceil(y0 / sy) * sy; v <= y1 + 1e-9; v += sy) {
      svg("line", { x1: X(x0), y1: Y(v), x2: X(x1), y2: Y(v), stroke: corT, opacity: .08 }, eixos);
      svg("text", { x: X(x0) - 18, y: Y(v) + 9, "text-anchor": "end", "font-size": 26, fill: corT, opacity: .75 }, eixos).textContent = fmt(v, 2);
    }
    const ax = Math.max(x0, Math.min(x1, 0)), ay = Math.max(y0, Math.min(y1, 0));
    svg("line", { x1: X(x0), y1: Y(ay), x2: X(x1) + 20, y2: Y(ay), stroke: corT, "stroke-width": 3 }, eixos);
    svg("line", { x1: X(ax), y1: Y(y0), x2: X(ax), y2: Y(y1) - 20, stroke: corT, "stroke-width": 3 }, eixos);
    if (e.eixo_x) svg("text", { x: X(x1) + 20, y: Y(ay) + 66, "text-anchor": "end", "font-size": 30, "font-weight": 700, fill: corT }, eixos).textContent = e.eixo_x;
    if (e.eixo_y) svg("text", { x: X(ax) + 16, y: Y(y1) - 4, "font-size": 30, "font-weight": 700, fill: corT }, eixos).textContent = e.eixo_y;
    const cores = [C.cor_destaque, C.cor_secundaria, "#A78BFA", "#F472B6"];
    const curvas = e.funcoes.map((f, i) => {
      let d = "", novo = true;
      for (const [x, y] of f.pontos) {
        if (y == null || y < y0 - (y1 - y0) || y > y1 + (y1 - y0)) { novo = true; continue; }
        d += (novo ? "M" : "L") + X(x).toFixed(1) + " " + Y(y).toFixed(1) + " ";
        novo = false;
      }
      const cor = f.cor || cores[i % cores.length];
      const p = svg("path", { d, fill: "none", stroke: cor, "stroke-width": f.espessura || 7, "stroke-linecap": "round", "stroke-linejoin": "round" }, s);
      const comp = p.getTotalLength ? p.getTotalLength() : 3000;
      p.setAttribute("stroke-dasharray", comp + 1);
      let rot = null;
      if (f.rotulo) {
        const ult = f.pontos.filter(q => q[1] != null && q[1] >= y0 && q[1] <= y1).slice(-1)[0];
        if (ult) {
          rot = el("div", "", R().rico(f.rotulo));
          const fo = svg("foreignObject", { x: X(ult[0]) - 260, y: Y(ult[1]) - 70, width: 260, height: 60, overflow: "visible" }, s);
          Object.assign(rot.style, { fontSize: "32px", fontWeight: 800, color: cor, textAlign: "right" });
          fo.appendChild(rot);
          rot = fo;
        }
      }
      return { f, p, comp, rot };
    });
    const pontos = (e.pontos || []).map(pt => {
      const g = svg("g", {}, s);
      svg("line", { x1: X(pt.x), y1: Y(pt.y), x2: X(pt.x), y2: Y(ay), stroke: corT, "stroke-dasharray": "8 8", opacity: .5, "stroke-width": 2 }, g);
      svg("line", { x1: X(pt.x), y1: Y(pt.y), x2: X(ax), y2: Y(pt.y), stroke: corT, "stroke-dasharray": "8 8", opacity: .5, "stroke-width": 2 }, g);
      svg("circle", { cx: X(pt.x), cy: Y(pt.y), r: 12, fill: pt.cor || C.cor_destaque, stroke: "#fff", "stroke-width": 4 }, g);
      if (pt.rotulo) svg("text", { x: X(pt.x) + 20, y: Y(pt.y) - 18, "font-size": 30, "font-weight": 800, fill: pt.cor || C.cor_destaque }, g).textContent = pt.rotulo;
      return { pt, g };
    });
    // ponto que percorre a curva (ex.: instante t no gráfico v×t)
    let movel = null;
    if (e.ponto_movel) {
      const pm = e.ponto_movel;
      const g = svg("g", {}, s);
      const lh = svg("line", { stroke: corT, "stroke-dasharray": "6 8", opacity: .55, "stroke-width": 2 }, g);
      const lv = svg("line", { stroke: corT, "stroke-dasharray": "6 8", opacity: .55, "stroke-width": 2 }, g);
      const c = svg("circle", { r: 14, fill: "#fff", stroke: C.cor_destaque, "stroke-width": 6 }, g);
      const tx = svg("text", { "font-size": 30, "font-weight": 800, fill: corT }, g);
      movel = { pm, g, lh, lv, c, tx, pts: e.funcoes[pm.funcao || 0].pontos.filter(q => q[1] != null) };
    }
    return {
      no: box,
      render: t => {
        curvas.forEach(({ f, p, comp, rot }, i) => {
          const tIn = f.tIn != null ? f.tIn : e.tIn + .4 + i * .5;
          const k = E.inOut(prog(t, tIn, f.dur || 1.8));
          p.setAttribute("stroke-dashoffset", (comp + 1) * (1 - k));
          p.style.opacity = k > 0 ? 1 : 0;
          if (rot) rot.style.opacity = prog(t, tIn + (f.dur || 1.8) * .8, .4);
        });
        pontos.forEach(({ pt, g }) => {
          const k = prog(t, pt.tIn != null ? pt.tIn : e.tIn + 2.4, .4);
          g.style.opacity = k;
        });
        if (movel) {
          const { pm, g, lh, lv, c, tx, pts } = movel;
          const k = E.inOut(prog(t, pm.tIn ?? e.tIn + 2.5, pm.dur || 3));
          const xa = lerp(pm.de ?? pts[0][0], pm.ate ?? pts[pts.length - 1][0], k);
          let ya = pts[0][1];
          for (let j = 1; j < pts.length; j++) if (pts[j][0] >= xa) { const a = pts[j - 1], b = pts[j]; ya = lerp(a[1], b[1], (xa - a[0]) / ((b[0] - a[0]) || 1)); break; }
          c.setAttribute("cx", X(xa)); c.setAttribute("cy", Y(ya));
          lh.setAttribute("x1", X(ax)); lh.setAttribute("x2", X(xa)); lh.setAttribute("y1", Y(ya)); lh.setAttribute("y2", Y(ya));
          lv.setAttribute("x1", X(xa)); lv.setAttribute("x2", X(xa)); lv.setAttribute("y1", Y(ay)); lv.setAttribute("y2", Y(ya));
          tx.setAttribute("x", X(xa) + 22); tx.setAttribute("y", Y(ya) - 22);
          tx.textContent = (pm.formato || "({x}; {y})").replace("{x}", fmt(xa, pm.casas ?? 1)).replace("{y}", fmt(ya, pm.casas ?? 1));
          g.style.opacity = t >= (pm.tIn ?? e.tIn + 2.5) ? 1 : 0;
        }
      },
    };
  };
})();
