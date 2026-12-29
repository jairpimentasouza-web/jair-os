// Abre o site publicado num navegador, em computador e celular, sem entrar em conta nenhuma. Uso: node telas.js <endereco>
const { chromium } = require("playwright"), site = process.argv[2], itens = [];
(async () => {
  const b = await chromium.launch(process.env.HTTPS_PROXY ? { proxy: { server: process.env.HTTPS_PROXY } } : {});
  const caso = async (id, w, h, f) => {
    const c = await b.newContext({ viewport: { width: w, height: h } }), p = await c.newPage(), erros = [];
    p.on("pageerror", (e) => erros.push(String(e))); p.on("console", (m) => m.type() === "error" && erros.push(m.text()));
    try { await f(p); itens.push({ id, ok: !erros.length, detalhe: erros.join(" | ").slice(0, 300) }); } catch (e) { itens.push({ id, ok: false, detalhe: (erros.join(" | ") + " " + e).slice(0, 300) }); }
    await c.close();
  };
  const cabe = async (p) => { const s = await p.evaluate(() => document.documentElement.scrollWidth - innerWidth); if (s > 1) throw new Error(`a página passa ${s}px da largura da tela`); };
  const entrada = async (p) => { await p.goto(site, { timeout: 25000 }); await p.waitForSelector("#f-usuario", { timeout: 20000 }); await cabe(p); };
  await Promise.all([
    caso("tela-de-entrada-computador", 1280, 800, entrada), caso("tela-de-entrada-celular", 390, 800, entrada),
    caso("pagina-de-ajuda", 390, 800, async (p) => { await p.goto(site + "ajuda.html", { timeout: 25000 }); await p.waitForSelector("h1"); await cabe(p); }),
    caso("leitor-de-planilhas", 1280, 800, async (p) => { await entrada(p); const n = await p.evaluate(() => Planilha.interpretar(Planilha.deTexto("nome;turma\nAna Teste;2101\nBruno Teste;2101"), {}).registros.length); if (n !== 2) throw new Error(`leu ${n} de 2`); }),
  ]);
  await b.close(); console.log(JSON.stringify(itens));
})().catch((e) => { console.log(JSON.stringify([{ id: "navegador", ok: false, detalhe: String(e).slice(0, 300) }])); });
