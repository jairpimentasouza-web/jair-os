/* Desenho: escudos, camisas, capa e o campo da partida */
const lum = c => { const v = parseInt(c.slice(1), 16); return ((v >> 16) * .3 + (v >> 8 & 255) * .59 + (v & 255) * .11) / 255; };
const sigla = n => { const w = n.replace(/[^\wÀ-ú ]/g, ' ').split(/\s+/).filter(x => x.length > 2 || /^\d/.test(x)); return (w.length > 1 ? w[0][0] + w[1][0] : (w[0] || n).slice(0, 2)).toUpperCase(); };
function escudo(c, t = 40) {
  if (c.img) return `<img class="esc" src="${c.img}" alt="" width="${t}" height="${t}" style="object-fit:contain">`;
  const k = c.id % 5, g = c.c1, h = c.c2, tx = k === 1 || k === 3 ? h : lum(g) > .6 ? '#111' : '#fff';
  const f = ['', `<path d="M4 4H44V17H4Z" fill="${h}"/>`, `<path d="M18 2h12v56H18z" fill="${h}" opacity=".9"/>`, `<path d="M0 42 48 12V26L0 56Z" fill="${h}"/>`, `<path d="M24 2h22v56H24z" fill="${h}"/>`][k];
  const p = 'M24 2 45 7V28C45 42 36 51 24 57 12 51 3 42 3 28V7Z', id = 'e' + c.id;
  return `<svg class="esc" width="${t * .84}" height="${t}" viewBox="0 0 48 60" aria-hidden="true"><clipPath id="${id}"><path d="${p}"/></clipPath><path d="${p}" fill="${g}"/><g clip-path="url(#${id})">${f}<path d="M24 0h24v60H24z" fill="#000" opacity=".1"/></g><path d="${p}" fill="none" stroke="${lum(g) > .75 ? '#222' : '#fff'}" stroke-width="2.5"/><text x="24" y="37" text-anchor="middle" font-family="Passion One,Impact,sans-serif" font-weight="700" font-size="21" fill="${tx}" stroke="${lum(tx === '#111' ? '#111111' : tx === '#fff' ? '#ffffff' : tx) > .5 ? '#000' : '#fff'}" stroke-width="2.6" paint-order="stroke">${esc(sigla(c.n))}</text></svg>`;
}
const camisa = (a, b, n) => `<svg viewBox="0 0 40 38" aria-hidden="true"><path d="M13 3 2 9l4 9 5-2v20h18V16l5 2 4-9L27 3c-2 4-12 4-14 0Z" fill="${a}" stroke="${lum(a) > .7 ? '#333' : '#fff'}" stroke-width="1.3"/><path d="M20 6v30h9V16l5 2 4-9L27 3c-1 2-4 3-7 3Z" fill="#000" opacity=".12"/><text x="20" y="26" text-anchor="middle" font-weight="700" font-size="13" font-family="Barlow,sans-serif" fill="${lum(a) > .55 ? '#111' : '#fff'}">${n}</text></svg>`;

/* camisa grande com as marcas: frente e costas */
function camisao(c, ct) {
  const a = c.c1, b = c.c2, t = lum(a) > .55 ? '#111' : '#fff', tm = lum(b) > .55 ? '#111' : '#fff', d = 'M62 14 14 38l16 40 20-9v103h100V69l20 9 16-40-48-24c-6 14-70 14-76 0Z';
  const tx = (s, x, y, f, l, cor, r) => `<text x="${x}" y="${y}" ${r ? `transform="rotate(${r} ${x} ${y})"` : ''} text-anchor="middle" font-family="Barlow,sans-serif" font-weight="700" font-size="${Math.min(f, l / Math.max(1, s.length) * 1.75).toFixed(1)}" fill="${cor}">${esc(s)}</text>`, vago = (x, y, w, h) => `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="3" fill="none" stroke="${t}" stroke-dasharray="4 3" opacity=".6"/>`;
  const quebra = s => { const w = s.split(' '); return w.length < 2 ? [s] : w.length === 2 ? w : [w.slice(0, -1).join(' '), w[w.length - 1]]; }, corpo = `<path d="${d}" fill="${a}" stroke="${lum(a) > .7 ? '#333' : '#fff'}" stroke-width="2"/><path d="M62 14 14 38l4 10 34-17ZM138 14l48 24-4 10-34-17Z" fill="${b}"/>`;
  const f = (n, s) => `<svg viewBox="0 0 200 182" role="img" aria-label="${n}">${corpo}${s}</svg>`, L = ct.mas ? quebra(ct.mas.n) : [], mg = ct.man ? quebra(ct.man.n)[0] : '';
  return `<div class="camis">${f('Frente da camisa', (ct.mas ? L.map((s, i) => tx(s.toUpperCase(), 100, 92 + i * 19 - (L.length - 1) * 6, 19, 92, t)).join('') : vago(58, 72, 84, 34)) + (ct.mat ? tx(ct.mat.n, 74, 52, 8, 40, t) : vago(58, 44, 30, 12)) + (ct.man ? tx(mg, 37, 63, 8, 23, t, -24) + tx(mg, 163, 63, 8, 23, t, 24) : ''))}${f('Costas da camisa', (ct.cos ? tx(ct.cos.n.toUpperCase(), 100, 54, 13, 92, t) : vago(58, 42, 84, 17)) + `<text x="100" y="134" text-anchor="middle" font-family="Passion One,Impact,sans-serif" font-weight="700" font-size="74" fill="${t}">10</text>`)}</div>`;
}

const CENA = `<svg class="cena" viewBox="0 0 1200 800" preserveAspectRatio="xMidYMax slice" aria-hidden="true">
<defs><linearGradient id="ceu" x2="0" y2="1"><stop stop-color="#0b6f78"/><stop offset=".55" stop-color="#4fb0a5"/><stop offset="1" stop-color="#ffdf8a"/></linearGradient><linearGradient id="chao" x2="0" y2="1"><stop stop-color="#d08a4e"/><stop offset="1" stop-color="#a65f2d"/></linearGradient></defs>
<path fill="url(#ceu)" d="M0 0h1200v800H0z"/><circle cx="905" cy="330" r="62" fill="#fff0b8"/>
<path fill="#5aa79e" d="M0 480C120 430 180 452 270 440c60-8 80-70 128-74 44-4 60 62 120 76 90 20 170 6 240-10 46-10 62-150 118-150 52 0 66 118 104 140 70 40 140 20 220 40v90H0Z"/>
<path fill="#2f7f78" d="M0 520c90-40 150-60 220-52 70 8 120 36 210 34 110-2 170-40 270-34 90 6 140 38 250 30 90-6 170-44 250-30v110H0Z"/>
${(() => { let s = '', c = ['#e2613b', '#f3c64b', '#e9e2d0', '#3f8fc0', '#d98aa0', '#7cb77b'], k = 7; const r = () => (k = k * 16807 % 2147483647) / 2147483647; for (let i = 0; i < 64; i++) { const x = 640 + r() * 560, y = 470 + r() * 66 - (x - 640) * .06, w = 20 + r() * 22; s += `<path fill="${c[i % 6]}" d="M${x} ${y}h${w}v${w * .9}h${-w}z"/><path fill="#1d3f3e" d="M${x + w * .25} ${y + 6}h6v7h-6z"/>`; } return s; })()}
<path fill="#e9e2d0" d="M0 548h1200v52H0z"/><path fill="#0b5f63" d="M0 560h1200v40H0z"/><g font-family="Passion One,Impact,sans-serif" font-weight="700" font-size="30" fill="#ffd31a"><text x="60" y="591">PADARIA DO BAIRRO</text><text x="410" y="591">BAR DA ESQUINA</text><text x="700" y="591">RESPEITE O JUIZ</text><text x="980" y="591">BORRACHARIA</text></g>
<path fill="url(#chao)" d="M0 598h1200v202H0z"/><path d="M0 640h1200M560 598 300 800" stroke="#f3e3cc" stroke-width="5" opacity=".75" fill="none"/>
<path fill="#8d4e22" opacity=".45" d="M690 690c60-14 150-10 170 4s-60 24-120 20-80-16-50-24ZM120 720c50-10 120-6 130 6s-60 16-100 12-60-12-30-18Z"/>
<g fill="none" stroke="#fff" stroke-width="9"><path d="M905 700V500h235v200"/></g><g stroke="#fff" stroke-width="1.4" opacity=".6"><path d="M925 505v170M950 505v170M975 505v170M1000 505v170M1025 505v170M1050 505v170M1075 505v170M1100 505v170M1125 505v170M910 530h225M910 560h225M910 590h225M910 620h225M910 650h225"/></g>
<ellipse cx="772" cy="765" rx="46" ry="8" fill="#6d3814" opacity=".5"/><g><circle cx="768" cy="730" r="36" fill="#fff"/><path d="M768 712l16 12-6 19h-20l-6-19zM740 712l-8 14 4-22zM796 712l8 14-4-22zM756 764l12-8 12 8z" fill="#14302f"/><path d="M768 694a36 36 0 0 1 0 72 46 46 0 0 0 0-72Z" fill="#000" opacity=".12"/></g></svg>`;

/* ---- campo da partida ---- */
const PISO = { 1: ['#2f9150', '#2a8449'], 2: ['#3b9250', '#358648'], 3: ['#7f9148', '#768640'], 4: ['#c98549', '#c17c41'] };
function pintaGrama(x, w, h, gram, ox = 0, oy = 0) {
  const [a, b] = PISO[gram]; for (let i = 0; i < 14; i++) { x.fillStyle = i % 2 ? a : b; x.fillRect(ox + w * i / 14, oy, w / 14 + 1, h); }
  if (gram > 2) { let k = 99; const r = () => (k = k * 16807 % 2147483647) / 2147483647; for (let i = 0; i < 60; i++) { x.fillStyle = gram === 4 ? (i % 3 ? 'rgba(130,72,30,.22)' : 'rgba(110,140,60,.28)') : 'rgba(176,120,60,.4)'; x.beginPath(); x.ellipse(ox + r() * w, oy + r() * h, 6 + r() * w * .05, 3 + r() * h * .03, 0, 0, 7); x.fill(); } }
}
function linhas(x, ox, oy, w, h) {
  const m = w / 105; x.strokeStyle = 'rgba(255,255,255,.8)'; x.lineWidth = Math.max(1, m * .16); x.strokeRect(ox, oy, w, h); x.beginPath(); x.moveTo(ox + w / 2, oy); x.lineTo(ox + w / 2, oy + h); x.stroke();
  x.beginPath(); x.arc(ox + w / 2, oy + h / 2, 9.15 * m, 0, 7); x.stroke();
  for (const s of [0, 1]) { const X = l => s ? ox + w - l * m : ox + l * m, r = (l, a) => { x.beginPath(); x.moveTo(X(0), oy + h / 2 - a * m); x.lineTo(X(l), oy + h / 2 - a * m); x.lineTo(X(l), oy + h / 2 + a * m); x.lineTo(X(0), oy + h / 2 + a * m); x.stroke(); }; r(16.5, 20.15); r(5.5, 9.15); x.fillStyle = '#fff'; x.beginPath(); x.arc(X(11), oy + h / 2, m * .3, 0, 7); x.fill(); x.fillStyle = 'rgba(255,255,255,.35)'; x.fillRect(s ? ox + w : ox - 2 * m, oy + h / 2 - 3.66 * m, 2 * m, 7.32 * m); x.strokeRect(s ? ox + w : ox - 2 * m, oy + h / 2 - 3.66 * m, 2 * m, 7.32 * m); }
}
class Campo {
  constructor(cv, P) { this.cv = cv; this.P = P; this.ro = new ResizeObserver(() => this.mede()); this.ro.observe(cv); this.mede(); }
  mede() {
    const r = this.cv.getBoundingClientRect(), d = Math.min(2, devicePixelRatio || 1), W0 = Math.max(200, r.width) * d, H0 = W0 * 74 / 105; if (this.cv.width === Math.round(W0)) return; this.cv.width = W0; this.cv.height = H0; this.W = W0; this.H = H0;
    const f = this.fundo = document.createElement('canvas'); f.width = W0; f.height = H0; const x = f.getContext('2d'), P = this.P, ar = Math.round(H0 * .1);
    x.fillStyle = P.gram > 3 ? '#a9672f' : '#1f6b3a'; x.fillRect(0, 0, W0, H0);
    // arquibancada ou muro, com a torcida proporcional ao público
    const prof = P.H.cap > 1500; x.fillStyle = prof ? '#2c3d44' : '#0b5f63'; x.fillRect(0, 0, W0, ar); if (prof) for (let i = 1; i < 4; i++) { x.fillStyle = 'rgba(255,255,255,.09)'; x.fillRect(0, ar * i / 4, W0, 2); }
    const lot = clamp(P.publico / Math.max(P.H.cap, 1), .03, 1), s = Math.max(4, W0 / 230), cores = [P.H.c1, P.H.c2, P.H.c1, '#e8c39e', P.A.c1];
    for (let yy = s; yy < ar - s; yy += s * 1.5) for (let xx = s; xx < W0; xx += s * 1.45) if (R() < lot * (prof ? 1 : .7)) { x.fillStyle = pick(cores); x.fillRect(xx, yy, s, s * 1.1); x.fillStyle = pick(['#6b4326', '#c98f64', '#3d2616']); x.fillRect(xx + s * .2, yy - s * .55, s * .6, s * .6); }
    const ph = Math.max(9, ar * .36), pw = W0 / 5; if (!P.H.div.sel) placas(P.H).slice(0, 5).forEach((t, i) => { x.fillStyle = ['#f4f1e6', '#ffd31a', '#0b5f63', '#f4f1e6', '#c8102e'][i]; x.fillRect(i * pw, ar - ph, pw - 1, ph); x.fillStyle = i === 2 || i === 4 ? '#fff' : '#14302f'; x.font = `700 ${ph * .74}px Barlow,sans-serif`; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(t.toUpperCase(), (i + .5) * pw, ar - ph / 2 + 1, pw * .92); });
    x.fillStyle = '#e9e2d0'; x.fillRect(0, ar - 1, W0, 3);
    this.ox = W0 * .035; this.w = W0 - this.ox * 2; this.h = this.w * 68 / 105; this.oy = ar + (H0 - ar - this.h) / 2; pintaGrama(x, W0, H0 - ar - 1, P.gram, 0, ar + 1); linhas(x, this.ox, this.oy, this.w, this.h);
  }
  X(v) { return this.ox + v / 100 * this.w; } Y(v) { return this.oy + v / 100 * this.h; }
  desenha(k, b) {
    const x = this.cv.getContext('2d'), P = this.P, r = Math.max(6, this.w * .0125); x.drawImage(this.fundo, 0, 0); let [a, c] = [P.H, P.A], corA = c.c1; const perto = (p, q) => { const u = parseInt(p.slice(1), 16), v = parseInt(q.slice(1), 16); return Math.abs((u >> 16) - (v >> 16)) + Math.abs((u >> 8 & 255) - (v >> 8 & 255)) + Math.abs((u & 255) - (v & 255)); };
    if (perto(a.c1, corA) < 170) corA = perto(a.c1, c.c2) > 170 ? c.c2 : lum(a.c1) > .5 ? '#16323a' : '#ffffff'; this.cores = [a.c1, corA];
    const todos = P.s.flatMap(S => S.on).sort((u, v) => u.y - v.y);
    for (const q of todos) {
      const X = this.X(q.px + (q.x - q.px) * k), Y = this.Y(q.py + (q.y - q.py) * k), cor = q.role === 'GOL' ? (q.S.i ? '#ff8a1f' : '#c9f04a') : this.cores[q.S.i];
      x.fillStyle = 'rgba(0,0,0,.28)'; x.beginPath(); x.ellipse(X + r * .25, Y + r * .85, r, r * .42, 0, 0, 7); x.fill();
      if (q === P.dono) { x.strokeStyle = '#ffd31a'; x.lineWidth = r * .3; x.beginPath(); x.arc(X, Y, r * 1.35, 0, 7); x.stroke(); }
      x.fillStyle = cor; x.beginPath(); x.arc(X, Y, r, 0, 7); x.fill(); x.lineWidth = Math.max(1, r * .16); x.strokeStyle = lum(cor) > .6 ? '#222' : '#fff'; x.stroke();
      x.fillStyle = lum(cor) > .55 ? '#111' : '#fff'; x.font = `700 ${r * 1.15}px Barlow,sans-serif`; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(q.num, X, Y + r * .06);
      if (q.am) { x.fillStyle = '#ffd31a'; x.fillRect(X + r * .7, Y - r * 1.3, r * .55, r * .8); }
    }
    const o = P.dono; if (o && this.w > 380) { const X = this.X(o.px + (o.x - o.px) * k), Y = this.Y(o.py + (o.y - o.py) * k) - r * 2; x.font = `600 ${Math.max(12, r * 1.3)}px Barlow,sans-serif`; x.textAlign = 'center'; const t = o.p.n, l = x.measureText(t).width; x.fillStyle = 'rgba(4,26,27,.78)'; x.fillRect(X - l / 2 - 5, Y - r, l + 10, r * 1.8); x.fillStyle = '#fff'; x.fillText(t, X, Y); }
    const alt = b.arco ? Math.sin(Math.PI * clamp(b.k, 0, 1)) * r * b.arco : 0, X = this.X(b.x), Y = this.Y(b.y); x.fillStyle = 'rgba(0,0,0,.35)'; x.beginPath(); x.ellipse(X + r * .7, Y + r * .5, r * .5, r * .25, 0, 0, 7); x.fill(); x.fillStyle = '#fff'; x.beginPath(); x.arc(X + r * .6, Y - alt, r * .5, 0, 7); x.fill(); x.strokeStyle = '#111'; x.lineWidth = Math.max(1, r * .14); x.stroke();
  }
}
