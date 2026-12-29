// Página de ajuda e links do sistema para ela. Uso: node ceja-os/testes/ajuda.test.js [pasta-para-fotos]
const { chromium } = require("playwright"), http = require("http"), fs = require("fs"), path = require("path"), crypto = require("crypto"), assert = require("assert");
const R = path.resolve(__dirname, "../../docs/ceja-os"), fotos = process.argv[2];
const app = fs.readFileSync(path.join(R, "app.js"), "utf8"), html = fs.readFileSync(path.join(R, "ajuda.html"), "utf8");
const T = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".png": "image/png", ".webp": "image/webp", ".pdf": "application/pdf" };
const srv = http.createServer((q, r) => { const f = path.join(R, decodeURIComponent(q.url.split("?")[0]).replace(/\/$/, "/index.html")); if (!f.startsWith(R) || !fs.existsSync(f)) return r.writeHead(404).end(); r.writeHead(200, { "content-type": T[path.extname(f)] || "text/plain" }).end(fs.readFileSync(f)); });
let n = 0; const ok = (c, m) => { assert(c, m); n++; };
(async () => {
  // conteúdo
  const ids = [...html.matchAll(/ id="([^"]+)"/g)].map((m) => m[1]);
  ok(new Set(ids).size === ids.length, "ids repetidos");
  const usados = [...app.slice(app.indexOf("const AJUDA_TELA"), app.indexOf("const nomeEscola")).matchAll(/"([pf]-[a-z]+)"/g)].map((m) => m[1]);
  ok(usados.length >= 18, "mapa de ajuda vazio");
  for (const u of usados) ok(ids.includes(u), `o sistema aponta para o guia ${u}, que não existe`);
  for (const m of html.matchAll(/(?:src|href)="(ajuda\/[^"?]+)/g)) ok(fs.existsSync(path.join(R, m[1])), `falta ${m[1]}`);
  ok(!/ style=| on\w+=|<style|http:\/\//.test(html), "a página não pode ter estilo ou script embutido");
  // botões citados nos guias existem no sistema
  for (const b of ["Salvar aula", "Salvar notas", "Salvar senha", "Falta justificada", "Imprimir pauta", "Imprimir diário", "Imprimir frequência", "Enviar à coordenação", "Pedir correção de nota", "Abrir minha pasta no Drive", "Já está na pasta", "Entreguei a nova versão", "Enviar recado", "Ver leituras e respostas", "Estou ciente", "Responder à escola", "Enviar mensagem", "Alterar senha", "Sair de todos os dispositivos", "Faltas recentes", "Aguardando revisão", "Trocar o dia ou o horário", "Ver tabela com todas as notas e médias", "Ver a sala", "Pedidos de correção", "A família pode responder"]) { ok(html.includes(b), `guia não cita: ${b}`); ok(app.includes(b), `o sistema não tem mais: ${b}`); }
  // cada tela abre o guia certo
  const trecho = app.slice(app.indexOf("const AJUDA_TELA"), app.indexOf("const nomeEscola"));
  const para = (rota, fam) => new Function("location", "familia", trecho + "; return linkAjuda();")({ hash: "#/" + rota }, () => fam).split("#")[1];
  for (const [rota, fam, id] of [["professor", 0, "p-inicio"], ["td/1/aula?data=2027-05-12", 0, "p-chamada"], ["td/1/notas", 0, "p-notas"], ["td/1/notas?ver=tabela", 0, "p-medias"], ["td/1/diario", 0, "p-diario"], ["recados?ver=9", 0, "p-respostas"], ["recados", 0, "p-recado"], ["conta", 0, "p-conta"], ["conta", 1, "f-conta"], ["familia", 1, "f-inicio"], ["familia/notas?aluno=1", 1, "f-notas"], ["familia/escola", 1, "f-horario"], ["", 1, "familias"], ["coordenacao", 0, "professores"]]) ok(para(rota, fam) === id, `${rota} abre ${para(rota, fam)}, esperado ${id}`);
  await new Promise((k) => srv.listen(0, k));
  const u = `http://localhost:${srv.address().port}/`, nav = await chromium.launch();
  const abre = async (rota, w = 1200, o = {}) => { const c = await nav.newContext({ viewport: { width: w, height: 900 }, ...o }), p = await c.newPage(); p.erros = []; p.on("console", (m) => m.type() === "error" && p.erros.push(m.text())); p.on("pageerror", (e) => p.erros.push(String(e))); await p.goto(u + rota); return p; };
  const foto = async (p, nome) => fotos && p.screenshot({ path: path.join(fotos, nome + ".png"), fullPage: true });
  await Promise.all([
    (async () => { const p = await abre("ajuda.html"); ok(await p.locator(".publico:visible").count() === 0, "sem escolha não lista guias"); await foto(p, "inicio");
      await p.click('.escolha a[href="#professores"]'); await p.locator('#professores').waitFor({ timeout: 5000 }); ok(await p.locator("#professores").isVisible() && !await p.locator("#familias").isVisible(), "um público por vez");
      const antes = await p.locator(".guia:visible").count(); await p.fill("#busca", "justificada"); const d = await p.locator(".guia:visible").count(); ok(d > 0 && d < antes, "busca filtra"); ok(await p.locator("#p-chamada").isVisible(), "busca acha a chamada");
      await p.fill("#busca", "PENDENCIA xyz"); ok(await p.locator("#nada").isVisible(), "avisa quando não acha"); await p.fill("#busca", "diario"); ok(await p.locator("#p-diario").isVisible(), "busca ignora acento");
      ok(!p.erros.length, p.erros.join()); })(),
    (async () => { const p = await abre("ajuda.html#p-chamada"); ok(await p.locator("#p-chamada[open]").isVisible(), "abre o guia do endereço"); await p.locator("#p-chamada img").scrollIntoViewIfNeeded(); await p.waitForFunction(() => document.querySelector("#p-chamada img").naturalWidth > 0); await foto(p, "professor"); ok(!p.erros.length, p.erros.join()); })(),
    (async () => { const p = await abre("ajuda.html#f-recados", 360); ok(await p.locator("#f-recados[open]").isVisible(), "guia da família"); await p.locator("#f-recados img").scrollIntoViewIfNeeded(); await p.waitForFunction(() => document.querySelector("#f-recados img").naturalWidth > 0); await foto(p, "familia"); ok(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth), "não estoura no celular"); ok(!p.erros.length, p.erros.join()); })(),
    (async () => { const p = await abre("ajuda.html", 1000, { javaScriptEnabled: false }); ok(await p.locator("#p-chamada").isVisible() && await p.locator("#f-notas").isVisible(), "sem JavaScript tudo aparece"); })(),
  ]);
  await nav.close(); srv.close();
  // selo
  for (const l of fs.readFileSync(path.join(R, "SHA256SUMS.txt"), "utf8").trim().split("\n")) { const [h, f] = l.split("  "); ok(crypto.createHash("sha256").update(fs.readFileSync(path.join(R, f))).digest("hex") === h, `selo desatualizado: ${f} (rode selar.py)`); }
  console.log(`ajuda: ${n} verificações ok`);
})().catch((e) => { console.error("FALHOU:", e.message); process.exit(1); });
