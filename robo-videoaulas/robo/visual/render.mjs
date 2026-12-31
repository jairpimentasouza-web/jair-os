// Renderizador quadro a quadro: abre cada cena no Chromium, chama
// window.__render(t) para cada quadro e envia as imagens ao ffmpeg.
//
// uso: node render.mjs trabalhos.json
//   trabalhos.json = { workers, trabalhos: [{ html, saida, duracao, fps, largura, altura, quadros?: [t...] }] }
//   - com "quadros": salva PNGs (prévia) em saida_%02d.png em vez de vídeo.
import { spawn } from "node:child_process";
import { readFileSync, existsSync, renameSync } from "node:fs";
import { createRequire } from "node:module";
import { pathToFileURL } from "node:url";

const require = createRequire(import.meta.url);
const { chromium } = require("playwright");

const cfg = JSON.parse(readFileSync(process.argv[2], "utf8"));

async function abrirNavegador() {
  const args = ["--disable-web-security", "--allow-file-access-from-files", "--font-render-hinting=none", "--force-color-profile=srgb", "--hide-scrollbars"];
  if (process.env.ROBO_CHROMIUM && existsSync(process.env.ROBO_CHROMIUM)) {
    return await chromium.launch({ args, executablePath: process.env.ROBO_CHROMIUM });
  }
  try {
    return await chromium.launch({ args });
  } catch (e) {
    for (const caminho of ["/opt/pw-browsers/chromium"]) {
      if (caminho && existsSync(caminho)) {
        try { return await chromium.launch({ args, executablePath: caminho }); } catch {}
      }
    }
    // último recurso: Chrome instalado no sistema (macOS/Windows)
    return await chromium.launch({ args, channel: "chrome" });
  }
}

function ffmpegPara(saida, fps, largura, altura, qualidade) {
  const crf = String(qualidade ?? 18);
  const p = spawn("ffmpeg", [
    "-v", "error", "-y",
    "-f", "image2pipe", "-framerate", String(fps), "-c:v", "mjpeg", "-i", "pipe:0",
    "-vf", `scale=${largura}:${altura}:flags=lanczos,format=yuv420p`,
    "-c:v", "libx264", "-preset", process.env.ROBO_PRESET || "medium", "-crf", crf,
    "-tune", "animation", "-movflags", "+faststart", "-r", String(fps), saida,
  ], { stdio: ["pipe", "inherit", "inherit"] });
  const fim = new Promise((res, rej) => p.on("close", c => (c === 0 ? res() : rej(new Error("ffmpeg saiu com " + c)))));
  return { p, fim };
}

async function renderizar(navegador, tr) {
  const pagina = await navegador.newPage({ viewport: { width: tr.largura, height: tr.altura }, deviceScaleFactor: 1 });
  const abertos = [];
  try {
    await desenhar(pagina, tr, abertos);
  } finally {
    for (const p of abertos) if (p.exitCode === null) p.kill("SIGKILL");
    await pagina.close().catch(() => {});
  }
}

async function desenhar(pagina, tr, abertos) {
  const erros = [];
  pagina.on("pageerror", e => erros.push(String(e)));
  pagina.on("console", m => { if (m.type() === "error") erros.push(m.text()); });
  await pagina.goto(pathToFileURL(tr.html).href, { waitUntil: "load" });
  await pagina.evaluate(() => window.__pronto);
  if (erros.length) throw new Error(`erro na cena ${tr.html}:\n` + erros.join("\n"));

  if (tr.quadros) {
    for (let i = 0; i < tr.quadros.length; i++) {
      await pagina.evaluate(t => window.__render(t), tr.quadros[i]);
      await pagina.screenshot({ path: `${tr.saida}_${String(i).padStart(2, "0")}.png`, type: "png" });
    }
    return;
  }
  const total = Math.max(1, Math.round(tr.duracao * tr.fps));
  // grava em arquivo provisório: cena interrompida não pode virar cache
  const parcial = tr.saida.replace(/\.mp4$/, ".parcial.mp4");
  const { p, fim } = ffmpegPara(parcial, tr.fps, tr.largura, tr.altura, tr.qualidade);
  abertos.push(p);
  fim.catch(() => {}); // se a cena falhar antes, o erro que importa é o do navegador
  const t0 = Date.now();
  for (let i = 0; i < total; i++) {
    await pagina.evaluate(t => window.__render(t), i / tr.fps);
    const img = await pagina.screenshot({ type: "jpeg", quality: 92 });
    if (!p.stdin.write(img)) await new Promise(r => p.stdin.once("drain", r));
    if (erros.length) throw new Error(`erro na cena ${tr.html} (t=${(i / tr.fps).toFixed(2)}):\n` + erros.join("\n"));
  }
  p.stdin.end();
  await fim;
  renameSync(parcial, tr.saida);
  const seg = (Date.now() - t0) / 1000;
  console.log(`  🎞️  ${tr.nome || tr.saida}: ${total} quadros em ${seg.toFixed(1)} s (${(total / seg).toFixed(1)} q/s)`);
}

let navegador = await abrirNavegador();
let reabrindo = null;
async function navegadorVivo() {
  if (!navegador.isConnected()) {
    reabrindo ??= abrirNavegador().then(n => { navegador = n; reabrindo = null; });
    await reabrindo;
  }
  return navegador;
}
// falha do navegador (comum em macOS sem tela) refaz a cena; erro do roteiro, não
async function comRetentativas(tr) {
  for (let n = 1; ; n++) {
    try { return await renderizar(await navegadorVivo(), tr); }
    catch (e) {
      if (n >= 3 || String(e.message).startsWith("erro na cena")) throw e;
      console.error(`  ↻ ${tr.nome || tr.saida}: o navegador falhou (${String(e.message).split("\n")[0]}); tentativa ${n + 1} de 3`);
    }
  }
}
const fila = [...cfg.trabalhos];
const workers = Math.max(1, Math.min(cfg.workers || 2, fila.length));
let falhou = null;
await Promise.all(Array.from({ length: workers }, async () => {
  while (fila.length && !falhou) {
    const tr = fila.shift();
    try { await comRetentativas(tr); } catch (e) { falhou = e; }
  }
}));
await navegador.close().catch(() => {});
if (falhou) { console.error(String(falhou.stack || falhou)); process.exit(1); }
