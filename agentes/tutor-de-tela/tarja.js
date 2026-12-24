// Desenha as tarjas (símbolo + nome + função) em PNG transparente. Uso: node tarja.js lista.json pasta  -> devolve [{id,w,h}]
const fs = require('fs'), path = require('path'), { chromium } = require('playwright');
const T = JSON.parse(fs.readFileSync(path.join(__dirname, 'padrao.json'), 'utf8')).tarja;
const esc = s => s.replace(/[&<>]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' }[c]));
(async () => {
  const L = JSON.parse(fs.readFileSync(process.argv[2], 'utf8')), b = await chromium.launch(), p = await b.newPage({ viewport: { width: 1920, height: 400 } }), saida = [];
  for (const t of L) {
    const svg = fs.readFileSync(path.join(__dirname, 'simbolos', t.simbolo + '.svg'), 'utf8').replace(/<!--.*?-->/gs, '');
    await p.setContent(`<style>*{margin:0;box-sizing:border-box}body{background:transparent;padding:16px;font-family:Inter,"Segoe UI",Arial,sans-serif;color:${T.texto}}
      #t{display:inline-flex;background:${T.fundo};border-radius:14px;overflow:hidden;box-shadow:0 0 0 2px #10141833,0 5px 12px #10141866}
      #s{background:${T.faixa};color:${T.simbolo};width:76px;display:flex;align-items:center;justify-content:center}#s svg{width:42px;height:42px;stroke-width:2.4}
      #x{padding:12px 24px 13px 20px;max-width:560px}b{display:block;font-size:${T.fonte_nome_px}px;line-height:1.15;font-weight:700}span{display:block;font-size:${T.fonte_funcao_px}px;line-height:1.22;margin-top:3px}</style>
      <div id=t><div id=s>${svg}</div><div id=x><b>${esc(t.nome)}</b><span>${esc(t.funcao)}</span></div></div>`);
    const r = await p.locator('#t').boundingBox(), m = 16;
    await p.screenshot({ path: path.join(process.argv[3], t.id + '.png'), omitBackground: true, clip: { x: r.x - m, y: r.y - m, width: Math.ceil(r.width) + 2 * m, height: Math.ceil(r.height) + 2 * m } });
    saida.push({ id: t.id, w: Math.ceil(r.width), h: Math.ceil(r.height), margem: m });
  }
  await b.close(); console.log(JSON.stringify(saida));
})();
