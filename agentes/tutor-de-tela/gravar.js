// Grava a tela real de um site seguindo o roteiro. Uso: node gravar.js aulas/<aula>/roteiro.json <saida> [--perfil PASTA | --conectar http://127.0.0.1:9333 [--anonimo]] [--visivel] [--canal chrome] [--nitido]
// --anonimo: visitante sem nenhuma conta dentro do Chrome conectado (não toca nos logins do perfil)
// Saída: sessao.mp4 (só a página, 1920x750) + gravacao.json (tempos, caixas dos alvos lidas da página, varredura de dados pessoais).
const fs = require('fs'), os = require('os'), path = require('path'), { execFileSync } = require('child_process');
const { chromium } = require('playwright');
const P = JSON.parse(fs.readFileSync(path.join(__dirname, 'padrao.json'), 'utf8')), CAP = P.captura;
const [, , arqRoteiro, saida, ...resto] = process.argv;
if (!saida) { console.error('uso: node gravar.js roteiro.json pasta_saida [--perfil PASTA | --conectar http://127.0.0.1:9333] [--visivel] [--canal chrome]'); process.exit(2); }
const opc = n => { const i = resto.indexOf(n); return i < 0 ? null : resto[i + 1]; };
const NITIDO = resto.includes('--nitido'), DSF = NITIDO ? CAP.escala_nitida : CAP.escala, SW = NITIDO ? CAP.largura_css * DSF : 1920; // --nitido: grava em 3072x1200, para a imagem não embaçar no zoom
const R = JSON.parse(fs.readFileSync(arqRoteiro, 'utf8'));
const dorme = s => new Promise(r => setTimeout(r, s * 1000)), agora = () => Date.now() / 1000;

// termos pessoais ficam FORA do repositório: um por linha em ~/.tutor-de-tela/privado.txt
const arqPriv = path.join(os.homedir(), '.tutor-de-tela', 'privado.txt');
const termos = fs.existsSync(arqPriv) ? fs.readFileSync(arqPriv, 'utf8').split('\n').map(s => s.trim().toLowerCase()).filter(Boolean) : [];

function naPagina({ mascaras }) { // cursor visível + máscaras, em toda página carregada
  const css = (mascaras || []).filter(m => !m.trocar).map(m => `${m.alvo}{${m.modo === 'esconder' ? 'visibility:hidden' : 'filter:blur(10px)'}!important}`).join('\n');
  const f = new CSSStyleSheet(); f.replaceSync(css);
  document.adoptedStyleSheets = [...document.adoptedStyleSheets, f];
  const troca = () => (mascaras || []).filter(m => m.trocar).forEach(m => document.querySelectorAll(m.alvo).forEach(e => { if (e.textContent !== m.trocar) e.textContent = m.trocar; }));
  if ((mascaras || []).some(m => m.trocar)) new MutationObserver(troca).observe(document, { childList: true, subtree: true, characterData: true });
  if (window !== window.top) return;
  const cria = () => {
    if (!document.body || document.getElementById('tt-cursor')) return;
    const ns = 'http://www.w3.org/2000/svg', s = document.createElementNS(ns, 'svg'), p = document.createElementNS(ns, 'path');
    s.id = 'tt-cursor'; s.setAttribute('viewBox', '0 0 24 24'); s.setAttribute('aria-hidden', 'true');
    p.setAttribute('d', 'M4 2 L4 19 L8.6 15 L11.6 21.6 L14.6 20.2 L11.7 13.9 L18 13.6 Z'); p.setAttribute('fill', '#111'); p.setAttribute('stroke', '#fff'); p.setAttribute('stroke-width', '1.6');
    s.appendChild(p); Object.assign(s.style, { position: 'fixed', width: '27px', height: '27px', left: '-60px', top: '-60px', zIndex: 2147483647, pointerEvents: 'none' });
    document.documentElement.appendChild(s);
  };
  document.addEventListener('DOMContentLoaded', cria); window.addEventListener('load', cria);
  window.__ttCursor = (x, y, clique) => {
    cria(); const s = document.getElementById('tt-cursor'); if (!s) return; s.style.left = (x - 4) + 'px'; s.style.top = (y - 2) + 'px';
    if (clique) {
      const c = document.createElement('div'); Object.assign(c.style, { position: 'fixed', left: (x - 20) + 'px', top: (y - 20) + 'px', width: '40px', height: '40px', borderRadius: '50%', border: '4px solid #e5231b', boxSizing: 'border-box', zIndex: 2147483646, pointerEvents: 'none' });
      document.documentElement.appendChild(c); c.animate([{ transform: 'scale(.3)', opacity: 1 }, { transform: 'scale(1.2)', opacity: 0 }], 450).onfinish = () => c.remove();
    }
  };
}

function varre({ termos, mascaras, permitidos }) { // dados pessoais visíveis; devolve só trechos ocultados
  const sel = (mascaras || []).map(m => m.alvo).join(','), partes = [];
  const w = document.createTreeWalker(document.documentElement, NodeFilter.SHOW_TEXT);
  for (let n; (n = w.nextNode());) {
    const e = n.parentElement; if (!e || !n.data.trim() || /^(SCRIPT|STYLE|NOSCRIPT|TEMPLATE)$/.test(e.tagName) || (sel && e.closest(sel))) continue;
    if (e.checkVisibility && !e.checkVisibility({ visibilityProperty: true, opacityProperty: true })) continue;
    const r = e.getBoundingClientRect(); if (r.width && r.bottom > 0 && r.top < innerHeight && r.right > 0 && r.left < innerWidth) partes.push(n.data);
  }
  document.querySelectorAll('input:not([type=password]),textarea').forEach(e => { if (!(sel && e.closest(sel)) && e.checkVisibility?.()) partes.push(e.value); });
  const t = partes.join('\n'), achados = [], ok = (permitidos || []).map(x => new RegExp(x, 'i'));
  const olha = (tipo, re) => { for (const m of t.matchAll(re)) if (!ok.some(o => o.test(m[0]))) achados.push(tipo + ': ' + m[0].slice(0, 2) + '***'); };
  olha('e-mail', /[\w.+-]+@[\w-]+(\.[\w-]+)+/g); olha('CPF', /\b\d{3}\.\d{3}\.\d{3}-\d{2}\b/g); olha('telefone', /\(\d{2}\)\s?9?\d{4}-?\d{4}\b/g);
  termos.forEach(x => { if (t.toLowerCase().includes(x)) achados.push('termo privado: ' + x.slice(0, 2) + '***'); });
  return achados;
}

(async () => {
  const quadros = path.join(saida, 'quadros'); fs.rmSync(quadros, { recursive: true, force: true }); fs.mkdirSync(quadros, { recursive: true });
  const ctxOpc = { viewport: { width: CAP.largura_css, height: CAP.altura_css }, deviceScaleFactor: DSF, locale: 'pt-BR', timezoneId: 'America/Sao_Paulo' };
  const lanca = { headless: !resto.includes('--visivel'), args: [`--force-device-scale-factor=${DSF}`, '--hide-scrollbars'], ...(opc('--canal') ? { channel: opc('--canal') } : {}) };
  let nav, ctx;
  if (opc('--conectar')) { nav = await chromium.connectOverCDP(opc('--conectar'), { timeout: 60000 }); ctx = resto.includes('--anonimo') ? await nav.newContext(ctxOpc) : nav.contexts()[0]; } // Chrome comum já aberto e logado: no Mac, reabrir o perfil pelo Playwright apaga o login
  else if (opc('--perfil')) ctx = await chromium.launchPersistentContext(opc('--perfil'), { ...lanca, ...ctxOpc });
  else { nav = await chromium.launch(lanca); ctx = await nav.newContext(ctxOpc); }
  await ctx.addInitScript(naPagina, { mascaras: R.mascaras });
  const p = opc('--conectar') ? await ctx.newPage() : ctx.pages()[0] || await ctx.newPage(); p.setDefaultTimeout(20000);
  if (opc('--conectar')) { await p.setViewportSize(ctxOpc.viewport); await (await ctx.newCDPSession(p)).send('Emulation.setDeviceMetricsOverride', { ...ctxOpc.viewport, deviceScaleFactor: DSF, mobile: false }); }
  let pos = [CAP.largura_css / 2, CAP.altura_css / 2], cortes = [];
  const poe = (c = false) => p.evaluate(([x, y, c]) => window.__ttCursor?.(x, y, c), [...pos, c]).catch(() => {});
  async function vai(x, y) {
    const [x0, y0] = pos, n = Math.max(8, Math.min(26, Math.round(Math.hypot(x - x0, y - y0) / 28)));
    for (let i = 1; i <= n; i++) { const k = i / n, s = k * k * (3 - 2 * k); pos = [x0 + (x - x0) * s, y0 + (y - y0) * s]; await p.mouse.move(...pos); await poe(); await dorme(0.012); }
  }
  // alvo: seletor CSS/Playwright, [x,y,w,h] em px da página, ou {js: "expressão que devolve [x,y,w,h]"}
  async function caixa(a) {
    if (Array.isArray(a)) return { box: a, visivel: true, origem: 'fixa' };
    if (a.js) return { box: await p.evaluate(a.js), visivel: true, origem: 'calculada' };
    const l = p.locator(a).first(); await l.waitFor({ state: 'visible' }); const b = await l.boundingBox();
    const visivel = await l.evaluate(e => { const r = e.getBoundingClientRect(), t = document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2); return !!t && (e.contains(t) || t.contains(e)); });
    return { box: [b.x, b.y, b.width, b.height], visivel, origem: 'pagina' };
  }
  const meio = async a => { const { box: [x, y, w, h] } = await caixa(a); return [x + w / 2, y + h / 2]; };
  const FAZ = {
    ir: async u => { await p.goto(u, { waitUntil: 'domcontentloaded', timeout: 45000 }); await poe(); },
    mover: async a => vai(...await meio(a)),
    clicar: async a => { await vai(...await meio(a)); await dorme(0.15); await poe(true); await p.mouse.click(...pos); await dorme(0.35); },
    digitar: async t => { for (const c of t) { await p.keyboard.type(c); await dorme(0.055); } },
    escrever: async t => { await p.keyboard.type(t); await dorme(0.2); }, // de uma vez, para trechos 'fora'
    tecla: async t => { await p.keyboard.press(t); await dorme(0.12); },
    rolar: async d => { for (let i = 0; i < 12; i++) { await p.mouse.wheel(0, d / 12); await dorme(0.03); } await dorme(0.3); },
    esperar: s => dorme(s),
    esperar_por: async a => { const t0 = agora(); await p.locator(a).first().waitFor({ state: 'visible', timeout: 120000 }); const t1 = agora(); if (t1 - t0 > 1.2) cortes.push([t0 + 0.5, t1 - 0.3]); },
    esperar_sumir: async a => { const t0 = agora(); await p.locator(a).first().waitFor({ state: 'hidden', timeout: 180000 }); const t1 = agora(); if (t1 - t0 > 1.2) cortes.push([t0 + 0.8, t1 - 0.4]); },
    fora: async l => { const t0 = agora(); await dorme(0.05); await executa(l); await dorme(0.3); cortes.push([t0 + 0.04, agora()]); }, // acontece, mas não aparece no vídeo (trocar de site, posicionar)
    esperar_parar: async max => { const t0 = agora(); let n = -1, q = 0; while (agora() - t0 < max && q < 6) { const m = await p.evaluate(() => document.body.innerText.length); q = m === n ? q + 1 : 0; n = m; await dorme(0.5); } if (q < 6) throw new Error('a resposta não terminou a tempo'); const t1 = agora(); if (t1 - t0 > 2) cortes.push([t0 + 1, t1 - 0.4]); },
    js: async e => { await p.evaluate(e); },
    colar: async t => { await p.evaluate(t => { const d = new DataTransfer(); d.setData('text/plain', t); document.activeElement.dispatchEvent(new ClipboardEvent('paste', { clipboardData: d, bubbles: true, cancelable: true })); }, t); await dorme(0.4); },
    arrastar: async ([de, para]) => { await vai(...await meio(de)); await dorme(0.15); await poe(true); await p.mouse.down(); await dorme(0.12); const [x0, y0] = pos, [x1, y1] = await meio(para); for (let i = 1; i <= 24; i++) { pos = [x0 + (x1 - x0) * i / 24, y0 + (y1 - y0) * i / 24]; await p.mouse.move(...pos); await poe(); await dorme(0.03); } await dorme(0.2); await p.mouse.up(); await dorme(0.35); }, // segura e solta: alça de planilha, controle deslizante
  };
  const executa = async lista => { for (const a of lista || []) { const [k, v] = Object.entries(a)[0]; if (!FAZ[k]) throw new Error('ação desconhecida: ' + k); await FAZ[k](v); } };

  await p.goto(R.url, { waitUntil: 'domcontentloaded', timeout: 45000 }); await executa(R.preparo); await poe();
  const cdp = await ctx.newCDPSession(p), fr = [];
  cdp.on('Page.screencastFrame', e => { const n = `${String(fr.length).padStart(6, '0')}.jpg`; fr.push([n, e.metadata.timestamp]); fs.writeFileSync(path.join(quadros, n), Buffer.from(e.data, 'base64')); cdp.send('Page.screencastFrameAck', { sessionId: e.sessionId }).catch(() => {}); });
  await cdp.send('Page.startScreencast', { format: 'jpeg', quality: 93, maxWidth: SW, maxHeight: Math.round(SW * 9 / 16), everyNthFrame: 1 });
  await dorme(0.6);
  const cenas = [], achados = [], textos = [];
  const so = opc('--cenas')?.split(',').map(Number); // ensaio rápido de algumas cenas
  let falha; // cena que falhou: guarda as anteriores, para não regravar tudo
  for (const [i, c] of R.cenas.entries()) {
    if (so && !so.includes(i)) continue;
    try {
    cortes = []; const ini = agora(); await executa(c.acoes); await dorme(c.acoes?.length ? 0.6 : 0.3);
    const provas = []; for (const e of [].concat(c.verificar || [])) provas.push({ prova: e, ok: await p.evaluate(e).then(Boolean).catch(() => false) });
    const destaques = [];
    for (const [f, fala] of c.falas.entries()) for (const d of [].concat(fala.destaque || [])) {
      try { destaques.push({ fala: f, palavra: d.palavra, ...await caixa(d.alvo) }); } catch (e) { throw new Error(`cena ${i}, alvo de "${d.palavra}": ${e.message.split('\n')[0]}`); }
    }
    for (const q of p.frames()) for (const a of await q.evaluate(varre, { termos, mascaras: R.mascaras, permitidos: R.permitidos }).catch(() => [])) achados.push({ cena: i, achado: a });
    textos.push(`### cena ${i}\n` + await p.evaluate(() => document.body.innerText).catch(() => ''));
    const fim = agora(); await dorme(0.25);
    cenas.push({ ini, fim, cortes, destaques, provas }); for (const x of provas) if (!x.ok) console.log('  PROVA FALHOU:', x.prova); console.log(`cena ${i} ${(fim - ini).toFixed(1)}s ${destaques.length} destaque(s)`);
    } catch (e) { falha = `cena ${i}: ${e.message.split('\n')[0]}`; console.error('ERRO', falha); if (!cenas.length) throw e; await p.screenshot({ path: path.join(saida, 'falha.jpg') }).catch(() => {}); break; }
  }
  await cdp.send('Page.stopScreencast'); const ult = agora(), url = p.url(); if (opc('--conectar') && !resto.includes('--anonimo')) await p.close(); else await ctx.close(); await nav?.close();
  const t0 = fr[0][1], dur = i => Math.max(0.001, (i + 1 < fr.length ? fr[i + 1][1] : Math.max(ult, fr[i][1] + 0.1)) - fr[i][1]);
  fs.writeFileSync(path.join(quadros, 'lista.txt'), 'ffconcat version 1.0\n' + fr.map(([n], i) => `file ${n}\nduration ${dur(i).toFixed(4)}\n`).join('') + `file ${fr[fr.length - 1][0]}\n`);
  execFileSync(process.env.FFMPEG || 'ffmpeg', ['-y', '-loglevel', 'error', '-f', 'concat', '-i', path.join(quadros, 'lista.txt'), '-vf', `fps=${P.video.fps},scale=${SW}:${Math.round(SW * P.video.tela_h / 1920)}:flags=lanczos,format=yuv420p`, '-c:v', 'libx264', '-crf', '12', '-preset', 'veryfast', '-g', '15', path.join(saida, 'sessao.mp4')]);
  fs.rmSync(quadros, { recursive: true, force: true });
  fs.writeFileSync(path.join(saida, 'textos.txt'), textos.join('\n')); // o que a página mostrou, para conferir a narração
  const r = t => +(t - t0).toFixed(3);
  fs.writeFileSync(path.join(saida, 'gravacao.json'), JSON.stringify({ url, data: new Date().toISOString(), quadros: fr.length, termos_privados: termos.length, privacidade: achados, ...(falha ? { falha } : {}), cenas: cenas.map(c => ({ ...c, ini: r(c.ini), fim: r(c.fim), cortes: c.cortes.map(x => x.map(r)) })) }, null, 1));
  console.log(`gravado: ${fr.length} quadros, ${(ult - t0).toFixed(0)}s, dados pessoais: ${achados.length}`);
  if (falha) process.exit(1);
})().catch(e => { console.error('ERRO', e.message); process.exit(1); });
