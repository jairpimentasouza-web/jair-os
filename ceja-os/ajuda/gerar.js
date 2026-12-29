// Gera docs/ceja-os/ajuda.html e os dois PDFs a partir de guias.js. Uso: node ceja-os/ajuda/gerar.js [--sem-pdf]
const fs = require("fs"), path = require("path"), G = require("./guias.js");
const D = path.resolve(__dirname, "../../docs/ceja-os"), A = "ajuda/";
const css = fs.readFileSync(path.join(D, A + "ajuda.css"), "utf8");
const tam = (f) => { const b = fs.readFileSync(path.join(D, A, f + ".webp")); return [b.readUInt16LE(26) & 16383, b.readUInt16LE(28) & 16383]; }; // webp simples (VP8)
const passo = (s) => { const m = s.match(/^\(\d\) /); return `<li${m ? ' class="m"' : ""}>${m ? s.slice(m[0].length) : s}</li>`; }; // .m = tem o mesmo número marcado na imagem
const fig = ([f, alt], cls, pdf) => { const [w, h] = tam(f), i = `<img src="${pdf ? "data:image/webp;base64," + fs.readFileSync(path.join(D, A, f + ".webp"), "base64") : `${A}${f}.webp`}" width="${w}" height="${h}" alt="${alt}"${pdf ? "" : ' loading="lazy"'}>`; return `<figure class="${cls}">${pdf ? i : `<a href="${A}${f}.webp" target="_blank" rel="noopener" title="Ver a imagem maior">${i}</a>`}</figure>`; };
const guia = (g, i, fam, pdf) => {
  const corpo = `<div class="corpo ${fam || g.estreita ? "lado" : ""}"><div class="texto"><ol>${g.p.map(passo).join("")}</ol>${g.d ? `<p class="dica"><b>Dica:</b> ${g.d}</p>` : ""}</div><div class="imagens">${g.img2 ? fig(g.img2, "", pdf) : ""}${fig(g.img, "", pdf)}</div></div>`;
  return pdf ? `<section class="guia"><h2>${i + 1}. ${g.t}</h2><p class="resumo">${g.r}</p>${corpo}</section>`
    : `<details class="guia" id="${g.id}"><summary><span class="tit">${g.t}</span><span class="res">${g.r}</span></summary>${corpo}</details>`;
};
const duv = (l, pdf) => pdf ? `<section class="guia"><h2>Dúvidas comuns</h2><dl>${l.map(([a, b]) => `<dt>${a}</dt><dd>${b}</dd>`).join("")}</dl></section>`
  : l.map(([a, b]) => `<details class="guia duvida"><summary><span class="tit">${a}</span></summary><p class="corpo">${b}</p></details>`).join("");
const contato = (fam) => fam ? "<b>Precisa de ajuda?</b> Procure a coordenação ou a direção da escola. Nunca envie a sua senha por mensagem." : "<b>Precisa de ajuda?</b> Turma, horário, avaliação ou prazo: coordenação. Senha ou celular perdido: direção. Nunca envie a sua senha por mensagem.";
const parte = (id, nome, gs, ds, fam) => `<section class="publico" id="${id}"><div class="cab-publico"><h2>${nome}</h2><a class="pdf" href="${A}guia-${id}.pdf" target="_blank" rel="noopener">Baixar em PDF</a></div>
${gs.map((g, i) => guia(g, i, fam)).join("\n")}
<h3>Dúvidas comuns</h3>
${duv(ds)}
<p class="contato">${contato(fam)}</p></section>`;
fs.writeFileSync(path.join(D, "ajuda.html"), `<!doctype html>
<html lang="pt-BR">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="robots" content="noindex, nofollow">
<meta name="referrer" content="no-referrer">
<meta name="theme-color" content="#005a30">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; script-src 'self'; style-src 'self'; img-src 'self'; base-uri 'none'; form-action 'none'; object-src 'none'">
<title>Ajuda — CEJA OS</title>
<link rel="icon" href="marca/ceja-logo.png">
<link rel="stylesheet" href="ajuda/ajuda.css?v=0" integrity="">
</head>
<body>
<!-- Gerado por ceja-os/ajuda/gerar.js. Não edite aqui: mude guias.js e gere de novo. -->
<header><div class="miolo"><img src="marca/ceja-logo.png" width="52" height="52" alt="Logomarca do CEJA"><div><h1>Ajuda do CEJA OS</h1><p>Centro de Ensino de Jacarepaguá</p></div><a class="voltar" href="./">Ir para o sistema</a></div></header>
<main class="miolo">
<nav class="escolha" aria-label="Quem é você?"><a href="#professores"><b>Sou professor(a)</b><span>Chamada, notas, provas e recados</span></a><a href="#familias"><b>Sou da família ou estudante</b><span>Notas, faltas, recados e senha</span></a></nav>
<p class="busca" hidden><label for="busca">O que você quer fazer?</label><input id="busca" type="search" placeholder="Ex.: senha, falta, nota" autocomplete="off"><span class="legenda">Os números laranja dos passos são os mesmos das imagens.</span></p>
<p id="nada" role="status" hidden>Nenhum guia encontrado. Tente outra palavra ou fale com a escola.</p>
${parte("professores", "Guias para professores", G.professores, G.duvidasProf, false)}
${parte("familias", "Guias para famílias e estudantes", G.familias, G.duvidasFam, true)}
</main>
<footer class="miolo">Os nomes e as notas das imagens são inventados.</footer>
<script src="ajuda/ajuda.js?v=0" integrity=""></script>
</body>
</html>
`);
if (!process.argv.includes("--sem-pdf")) (async () => {
  const b = await require("playwright").chromium.launch();
  await Promise.all([["professores", "Guia do professor", G.professores, G.duvidasProf, false], ["familias", "Guia da família e do estudante", G.familias, G.duvidasFam, true]].map(async ([id, nome, gs, ds, fam]) => {
    const f = path.join(D, `.pdf-${id}.html`);
    fs.writeFileSync(f, `<!doctype html><html lang="pt-BR"><meta charset="utf-8"><title>${nome} — CEJA OS</title><style>${css}</style><body class="papel"><header><img src="marca/ceja-logo.png" width="78" height="78" alt=""><div><h1>${nome}</h1><p>CEJA OS · Centro de Ensino de Jacarepaguá</p></div></header>
<p class="endereco">Endereço do sistema: <b>jairpimentasouza-web.github.io/jair-os/ceja-os</b></p><p class="contato">${contato(fam)}</p>
<p class="legenda">Os números laranja dos passos são os mesmos das imagens.</p>
<ol class="indice">${gs.map((g) => `<li>${g.t}</li>`).join("")}</ol>
${gs.map((g, i) => guia(g, i, fam, true)).join("")}${duv(ds, true)}<p class="obs">Os nomes e as notas das imagens são inventados.</p></body></html>`);
    try { const p = await b.newPage(); await p.goto("file://" + f);
      // JPEG deixa o PDF bem mais leve que o WebP, que o navegador regrava sem perda
      await p.evaluate(() => Promise.all([...document.querySelectorAll("figure img")].map(async (i) => { await i.decode(); const c = document.createElement("canvas"); c.width = i.naturalWidth; c.height = i.naturalHeight; c.getContext("2d").drawImage(i, 0, 0); i.src = c.toDataURL("image/jpeg", 0.85); await i.decode(); })));
      await p.pdf({ path: path.join(D, A, `guia-${id}.pdf`), format: "A4", printBackground: true, tagged: true, outline: true, margin: { top: "13mm", bottom: "15mm", left: "13mm", right: "13mm" }, displayHeaderFooter: true, headerTemplate: "<span></span>", footerTemplate: `<div style="font:8px sans-serif;color:#55625b;width:100%;padding:0 13mm;display:flex;justify-content:space-between"><span>${nome} · CEJA OS</span><span><span class="pageNumber"></span> de <span class="totalPages"></span></span></div>` }); } finally { fs.unlinkSync(f); }
  }));
  await b.close();
})();
