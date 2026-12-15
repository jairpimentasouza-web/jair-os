// Caderno comentado: HTML (questões em SVG vetorial + resoluções em Markdown/KaTeX) -> PDF pelo Chromium.
// Uso: node comentado.mjs entrada.json saida.pdf   (chamado por motor/comentado.py)
import fs from "node:fs";
import path from "node:path";
import { createRequire } from "node:module";
import { fileURLToPath, pathToFileURL } from "node:url";
import MarkdownIt from "markdown-it";
import katex from "katex";

const require = createRequire(import.meta.url);
const { chromium } = require("playwright");
const AQUI = path.dirname(fileURLToPath(import.meta.url));
const [entradaArq, saidaPdf] = process.argv.slice(2);
const E = JSON.parse(fs.readFileSync(entradaArq, "utf8"));
const DIR = path.dirname(entradaArq);
const md = new MarkdownIt({ html: true, typographer: false, breaks: false });

const esc = (s) => String(s ?? "").replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);

// Markdown com fórmulas: $$...$$ (destaque), $...$ (no texto), \$ = cifrão literal (ex.: R\$ 10,00).
// Caixas: linhas ":::tipo Título" ... ":::" (tipos: ideia, atencao, dica, resumo, conferir).
function renderMd(texto) {
  const formulas = [];
  const guarda = (tex, bloco) => {
    formulas.push(katex.renderToString(tex.trim(), { displayMode: bloco, throwOnError: true, strict: "ignore", output: "html" }));
    return bloco ? `\n\n@@F${formulas.length - 1}@@\n\n` : `@@F${formulas.length - 1}@@`;
  };
  let t = texto.replace(/\\\$/g, "@@CIFRAO@@");
  t = t.replace(/\$\$([\s\S]+?)\$\$/g, (_, tex) => guarda(tex, true));
  t = t.replace(/\$([^\n$]+?)\$/g, (_, tex) => guarda(tex, false));
  t = t.replace(/^:::(\w+)[ \t]*(.*)$([\s\S]*?)^:::[ \t]*$/gm, (_, tipo, titulo, corpo) =>
    `\n<div class="caixa ${tipo}">${titulo ? `<div class="caixa-t">${esc(titulo)}</div>` : ""}\n\n${corpo.trim()}\n\n</div>\n`);
  let html = md.render(t);
  html = html.replace(/<p>@@F(\d+)@@<\/p>/g, (_, i) => `<div class="formula">${formulas[+i]}</div>`);
  html = html.replace(/@@F(\d+)@@/g, (_, i) => formulas[+i]);
  return html.replace(/@@CIFRAO@@/g, "$");
}

const NIVEIS = ["", "Fácil", "Médio", "Médio-difícil", "Difícil", "Muito difícil"];
const nivel = (n) => (n ? `<span class="nivel">${"●".repeat(n)}${"○".repeat(5 - n)} ${NIVEIS[n]}</span>` : "");
const imgs = (svgs) => svgs.map((s) => `<img class="recorte" src="${s.arquivo}" style="width:${s.largura}pt">`).join("");

function questao(q) {
  const dados = q.dados.map((d) => `<div class="apoio"><div class="apoio-t">${esc(d.titulo)}</div>${imgs(d.svgs)}</div>`).join("");
  const textos = q.textos.map((d) => `<div class="apoio"><div class="apoio-t">${esc(d.titulo)}</div>${imgs(d.svgs)}</div>`).join("");
  // o resumo final fica preso à resposta, para a caixa de resposta nunca cair sozinha numa página
  let corpo = q.md || "", resumo = "";
  const m = corpo.match(/\n:::resumo[^\n]*\n[\s\S]*?\n:::[ \t]*\s*$/);
  if (m) { resumo = m[0]; corpo = corpo.slice(0, m.index); }
  const res = q.md
    ? `<div class="resolucao"><div class="res-t">Resolução comentada</div>${renderMd(corpo)}
       <div class="fecho">${resumo ? renderMd(resumo) : ""}
       <div class="resposta">Resposta: <b>${esc(q.gabarito)}</b><span>confere com o gabarito oficial ${esc(q.fonte)}</span></div></div></div>`
    : `<div class="resolucao vazia">Resolução comentada ainda não escrita para esta questão.</div>`;
  return `<section class="q">
    <div class="q-cab"><span class="q-num">Questão ${q.numero}</span>
      <span class="q-fonte">${esc(q.fonte)}${q.fase ? " · " + esc(q.fase) : ""} · nº ${q.original} na prova</span>
      <span class="q-assunto">${esc(q.disciplina)}${q.assunto ? " › " + esc(q.assunto) : ""}</span>${nivel(q.nivel)}</div>
    ${dados}${textos}<div class="enunciado">${imgs(q.svgs)}</div>${res}</section>`;
}

const capa = `<section class="capa">
  <div class="capa-marca">Banco de Questões · Caderno comentado</div>
  <h1>${esc(E.titulo)}</h1><div class="capa-sub">${esc(E.subtitulo)}</div>
  <div class="como">
    <h2>Como estudar com este caderno</h2>
    <ol>
      <li><b>Tente sozinho primeiro.</b> Leia a questão, separe 5 a 10 minutos e marque a sua resposta antes de olhar a resolução.</li>
      <li><b>Leia a resolução na ordem.</b> Ela começa do zero: o que a questão pede, o que você precisa saber, e só então as contas, uma de cada vez.</li>
      <li><b>Refaça sem olhar.</b> No dia seguinte, resolva de novo a questão que errou. É assim que o raciocínio fica seu.</li>
    </ol>
    <h2>O que cada resolução traz</h2>
    <table class="legenda">
      <tr><td><b>O que a questão pede</b></td><td>a pergunta traduzida para português do dia a dia</td></tr>
      <tr><td><b>O que você precisa saber</b></td><td>os conceitos explicados do começo, com exemplos</td></tr>
      <tr><td><b>Passo a passo</b></td><td>cada conta com o porquê de ser feita</td></tr>
      <tr><td><b>Conferindo</b></td><td>como checar se o resultado faz sentido</td></tr>
      <tr><td><b>As outras alternativas</b></td><td>por que cada uma está errada</td></tr>
      <tr><td><b>Para levar para a prova</b></td><td>o resumo e as pegadinhas</td></tr>
    </table>
  </div>
  <h2>Questões deste caderno</h2>
  <table class="indice">${E.itens.map((q) => `<tr><td>${q.numero}</td><td>${esc(q.fonte)}</td><td>${esc(q.assunto || q.disciplina)}</td><td>${q.nivel ? NIVEIS[q.nivel] : ""}</td></tr>`).join("")}</table>
  <p class="nota">Todas as questões são reproduzidas das provas oficiais, com a fonte indicada em cada uma. As resoluções são deste caderno.</p>
</section>`;

const gab = `<section class="gab"><h2>Gabarito oficial</h2><div class="gab-grade">${E.itens
  .map((q) => `<div><b>${q.numero}.</b> ${q.anulada ? "anulada" : esc(q.gabarito)}</div>`).join("")}</div>
  <h3>Fontes</h3><ul class="fontes">${E.fontes.map((f) => `<li>${esc(f)}</li>`).join("")}</ul></section>`;

const katexCss = pathToFileURL(path.join(AQUI, "node_modules/katex/dist/katex.min.css")).href;
const html = `<!DOCTYPE html><html lang="pt-BR"><head><meta charset="utf-8"><title>${esc(E.titulo)}</title>
<link rel="stylesheet" href="${katexCss}"><style>
@page { size: A4; margin: 17mm 15mm 16mm 15mm; }
:root { --azul: #123d78; --azul-claro: #eaf1fb; --cinza: #5b6470; }
* { box-sizing: border-box; }
body { font-family: "Liberation Sans", Arial, sans-serif; font-size: 10.4pt; line-height: 1.5; color: #1b1f24; margin: 0; }
h1, h2, h3 { color: var(--azul); line-height: 1.2; }
.capa { padding-top: 6mm; }
.capa .como { font-size: 9.6pt; }
.capa-marca { text-transform: uppercase; letter-spacing: .12em; font-size: 9pt; color: var(--cinza); }
.capa h1 { font-size: 30pt; margin: 6mm 0 3mm; }
.capa-sub { font-size: 13pt; color: var(--cinza); margin-bottom: 8mm; }
.como { background: var(--azul-claro); border-radius: 6px; padding: 4mm 6mm; margin-bottom: 8mm; }
.como h2, .capa > h2 { font-size: 12.5pt; margin: 3mm 0 2mm; }
.como ol { margin: 0 0 2mm; padding-left: 5mm; }
table { border-collapse: collapse; width: 100%; }
.legenda td { padding: 1.2mm 2mm; border-bottom: 1px solid #cdd9ea; vertical-align: top; }
.legenda td:first-child { width: 48mm; }
.indice td { padding: 1mm 2mm; border-bottom: 1px solid #e3e6ea; font-size: 9.5pt; }
.indice td:first-child { width: 10mm; font-weight: bold; color: var(--azul); }
.nota { font-size: 8.5pt; color: var(--cinza); margin-top: 6mm; }
.q { break-before: page; }
.q-cab { display: flex; flex-wrap: wrap; align-items: baseline; gap: 2mm 4mm; border-bottom: 2px solid var(--azul); padding-bottom: 1.5mm; margin-bottom: 4mm; }
.q-num { font-size: 15pt; font-weight: bold; color: var(--azul); }
.q-fonte { font-weight: bold; }
.q-assunto { color: var(--cinza); }
.nivel { margin-left: auto; color: var(--azul); font-size: 9pt; white-space: nowrap; }
.apoio { margin-bottom: 4mm; }
.apoio-t { background: var(--azul-claro); color: var(--azul); font-weight: bold; font-size: 8.8pt; padding: 1mm 2mm; margin-bottom: 1.5mm; }
.recorte { display: block; max-width: 100%; height: auto; break-inside: avoid; }
.enunciado { margin-bottom: 5mm; }
.resolucao { border-top: 1.5px solid #cdd9ea; padding-top: 2mm; }
.res-t { display: table; background: var(--azul); color: #fff; font-weight: bold; padding: 1mm 3mm; border-radius: 3px; font-size: 10pt; margin-bottom: 1mm; break-after: avoid; }
.resolucao h2 { font-size: 11.5pt; margin: 4.5mm 0 1.5mm; break-after: avoid; }
.resolucao h3 { font-size: 10.6pt; margin: 3.5mm 0 1mm; color: #1b1f24; break-after: avoid; }
.resolucao p { margin: 1.4mm 0; text-align: justify; hyphens: auto; }
.resolucao ul, .resolucao ol { margin: 1mm 0; padding-left: 6mm; }
.resolucao li { margin: .8mm 0; }
.formula { margin: 2.2mm 0; text-align: center; break-inside: avoid; }
.katex { font-size: 1.06em; }
.katex-display { margin: 0; }
.caixa { border-left: 4px solid var(--azul); background: #f4f7fb; padding: 2mm 4mm; margin: 3mm 0; border-radius: 0 4px 4px 0; break-inside: avoid; }
.caixa-t { font-weight: bold; color: var(--azul); margin-bottom: .5mm; }
.caixa.atencao { border-color: #c0392b; background: #fdf3f2; } .caixa.atencao .caixa-t { color: #a93226; }
.caixa.dica { border-color: #1e8449; background: #f1f9f4; } .caixa.dica .caixa-t { color: #196f3d; }
.caixa.resumo { border-color: #7d3c98; background: #f7f2fa; } .caixa.resumo .caixa-t { color: #6c3483; }
.resolucao table { margin: 2mm 0; font-size: 9.6pt; }
.resolucao th, .resolucao td { border: 1px solid #cdd9ea; padding: 1mm 2mm; text-align: left; vertical-align: top; }
.resolucao th { background: var(--azul-claro); }
.resposta { margin-top: 4mm; padding: 2mm 4mm; background: var(--azul); color: #fff; border-radius: 4px; font-size: 11.5pt; break-inside: avoid; }
.resposta span { float: right; font-size: 8.5pt; opacity: .85; margin-top: 1mm; }
.fecho { break-inside: avoid; }
.vazia { color: var(--cinza); font-style: italic; }
.gab { break-before: page; }
.gab-grade { display: grid; grid-template-columns: repeat(6, 1fr); gap: 1.5mm 4mm; margin-bottom: 6mm; }
.fontes { font-size: 8.5pt; color: var(--cinza); }
</style></head><body>${capa}${E.itens.map(questao).join("")}${gab}</body></html>`;

const arqHtml = path.join(DIR, "caderno.html");
fs.writeFileSync(arqHtml, html);
const nav = await chromium.launch();
const pagina = await nav.newPage();
await pagina.goto(pathToFileURL(arqHtml).href, { waitUntil: "networkidle" });
await pagina.evaluate(() => document.fonts.ready);
const rodape = `<div style="font-family:'Liberation Sans',Arial;font-size:7.5pt;color:#5b6470;width:100%;padding:0 15mm;display:flex;justify-content:space-between">
  <span>${esc(E.titulo)}</span><span><span class="pageNumber"></span></span></div>`;
await pagina.pdf({ path: saidaPdf, format: "A4", printBackground: true, preferCSSPageSize: true,
  displayHeaderFooter: true, headerTemplate: "<div></div>", footerTemplate: rodape });
await nav.close();
console.log(saidaPdf);
