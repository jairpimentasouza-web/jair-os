// Testa a tela de provas no Drive. Uso: PGURI=... SAIDA=pasta node provas.telas.test.js
(async () => {
  const { abre, foto, psql, id, assert, fim } = await require("./apoio.js")();
  const pf = psql("select id from perfis where nome='Prof. Física'").data, P = (n) => `https://drive.google.com/drive/folders/${n.repeat(22)}`;
  let p = await abre(id("0d"), "provas"); await p.waitForSelector("text=faltam 6");
  const linha = (n) => p.locator(`tr:has-text("${n}") form[data-form="drive-pasta"]`).first();
  for (const [n, k] of [["Pasta geral", "g"], ["Prof. Física", "f"], ["Prof. História", "h"]]) { await linha(n).locator("input").fill(P(k)); await linha(n).locator("button").click(); await p.waitForSelector(`a[href="${P(k)}"]`); }
  await linha("Prof. Química").locator("input").fill("https://exemplo.com/a"); await linha("Prof. Química").locator("button").click(); await p.waitForSelector("text=cole o endereço de uma pasta");
  if (await p.locator("#pp-titulo").isHidden()) await p.click("text=+ Novo pedido de provas"); await p.fill("#pp-titulo", "Recuperação do 1º trimestre"); await p.selectOption("#pp-cat", "recuperacao"); await p.fill("#pp-prazo", "2099-02-01T18:00");
  for (const c of await p.locator('label:has-text("Física") input[name=td], label:has-text("Química") input[name=td]').all()) await c.check(); await p.click('button:has-text("Criar pedido")'); await p.waitForSelector("text=Prova comum: 0/12");
  let f = await abre(pf, "provas"); assert.strictEqual(await f.getAttribute("text=Abrir minha pasta no Drive", "href"), P("f")); assert.strictEqual(await f.locator("input[type=file]").count(), 0); assert(!(await f.textContent("main")).includes("Pasta de cada professor"));
  await f.locator('form[data-form="prova-entregar"] button').first().click(); await f.waitForSelector("text=Prova comum entregue"); await f.locator('form[data-mod="adaptada"] input').first().fill("https://docs.google.com/document/d/abc123/edit"); await f.locator('form[data-mod="adaptada"] button').first().click(); await f.waitForSelector("text=Prova adaptada entregue"); await foto(f, "7-professor");
  const q = await abre(psql("select id from perfis where nome='Prof. Química'").data, "provas"); await q.waitForSelector("text=ainda não foi cadastrada"); assert.strictEqual(await q.locator('input[name="link"][required]').count() > 0, true);
  p = await abre(id("0d"), "provas"); await p.waitForSelector("text=Prova comum: 1/12"); assert.strictEqual(await p.getAttribute("text=Abrir a pasta do professor", "href"), P("f")); await foto(p, "8-coordenacao");
  await p.locator('[data-acao="prova-aprovar"]').first().click(); await p.waitForSelector("text=Prova aprovada."); f = await abre(pf, "provas"); await f.waitForSelector("text=aprovada");
  await fim(); console.log("ok telas de provas");
})().catch((e) => { console.error(e); process.exit(1); });
