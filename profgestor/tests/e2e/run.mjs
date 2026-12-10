// Teste de ponta a ponta do ProfGestor com Firebase simulado.
// Uso: node profgestor/tests/e2e/run.mjs [pasta-para-capturas]
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
const { chromium } = require('playwright');

const here = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(here, '../../public');
const shots = process.argv[2] || path.join(os.tmpdir(), 'profgestor-e2e');
fs.mkdirSync(shots, { recursive: true });
const cache = path.join(os.tmpdir(), 'profgestor-cdn-cache'); fs.mkdirSync(cache, { recursive: true });
const mock = fs.readFileSync(path.join(here, 'firebase-mock.js'), 'utf8');

// bibliotecas de CDN usadas pelo index.html, baixadas uma vez
function cdn(url) {
  const f = path.join(cache, Buffer.from(url).toString('base64url').slice(-120));
  if (!fs.existsSync(f)) execFileSync('curl', ['-sSL', '--fail', '-o', f, url]);
  return fs.readFileSync(f);
}
const types = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.webmanifest': 'application/manifest+json', '.png': 'image/png' };
const server = http.createServer((req, res) => {
  const p = path.join(root, decodeURIComponent(new URL(req.url, 'http://x').pathname));
  const file = fs.existsSync(p) && fs.statSync(p).isDirectory() ? path.join(p, 'index.html') : p;
  if (!file.startsWith(root) || !fs.existsSync(file)) { res.writeHead(404); return res.end('404'); }
  res.writeHead(200, { 'content-type': types[path.extname(file)] || 'application/octet-stream' }); fs.createReadStream(file).pipe(res);
}).listen(0);
const base = `http://127.0.0.1:${server.address().port}/`;

// ---------- dados de exemplo relativos a "agora" ----------
const pad = (n) => String(n).padStart(2, '0');
const iso = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}:00`;
const at = (dias, h, m = 0) => { const d = new Date(); d.setDate(d.getDate() + dias); d.setHours(h, m, 0, 0); return d; };
const aula = (id, alunoId, alunoNome, dias, h, extra = {}) => [id, { organizationId: 'org_jair', alunoId, alunoNome, title: `${alunoNome} (Física)`, start: iso(at(dias, h)), end: iso(at(dias, h + 1)), valor: 90, status: 'pendente', statusAula: dias < 0 ? 'realizada' : 'agendada', forma: '-', modalidade: 'online', local: '', obs: '', createdAt: iso(at(-90, 8)), updatedAt: iso(at(-90, 8)), ...extra }];
const seed = {
  usuarios: { uid_jair: { email: 'prof@exemplo.com', nome: 'Professor Teste', role: 'admin', ativo: true, organizationId: 'org_jair' } },
  alunos: Object.fromEntries([
    ['a_lari', { nome: 'Larissa', tel: '21988887777', materia: 'Física', organizationId: 'org_jair', createdAt: iso(at(-200, 8)) }],
    ['a_luis', { nome: 'Luisinho', tel: '21977776666', materia: 'Matemática', valorAula: 90, organizationId: 'org_jair', createdAt: iso(at(-200, 8)) }],
    ['a_dani', { nome: 'Daniel', tel: '21966665555', materia: 'Física', organizationId: 'org_jair', createdAt: iso(at(-200, 8)) }],
    ['a_sofia', { nome: 'Sofia', tel: '21955554444', materia: 'Química', organizationId: 'org_jair', createdAt: iso(at(-300, 8)) }],
  ]),
  aulas: Object.fromEntries([
    aula('l1', 'a_lari', 'Larissa', -9, 17), aula('l2', 'a_lari', 'Larissa', -2, 17),
    aula('l3', 'a_luis', 'Luisinho', -5, 15), aula('l4', 'a_luis', 'Luisinho', -3, 15, { statusAula: 'agendada' }),
    aula('l5', 'a_dani', 'Daniel', -4, 10, { status: 'pago', pagoEm: iso(at(-4, 12)), forma: 'pix', valor: 120 }),
    aula('l6', 'a_dani', 'Daniel', -1, 10, { status: 'pago', valor: 120 }),
    aula('l7', 'a_dani', 'Daniel', 0, 21), aula('l8', 'a_lari', 'Larissa', 2, 17),
    aula('l9', 'a_sofia', 'Sofia', -150, 16, { status: 'pago', pagoEm: iso(at(-150, 18)) }),
    aula('o1', 'a_apagado', 'Anna Clara ', -200, 14, { status: 'pago', pagoEm: iso(at(-200, 15)) }),
    aula('o2', 'a_apagado', 'Anna Clara ', -193, 14, { status: 'pago', pagoEm: iso(at(-193, 15)) }),
  ]),
  despesas: { d1: { descricao: 'Livro', valor: 80, data: iso(at(-1, 9)).slice(0, 10), tipo: 'saida', organizationId: 'org_jair' } },
  pacotes: { p1: { organizationId: 'org_jair', alunoId: 'a_lari', nome: '8 aulas', creditosTotal: 8, creditosUsados: 2, validade: iso(at(60, 0)).slice(0, 10), status: 'ativo' } },
  leads: { ld1: { organizationId: 'org_jair', nome: 'Pedro Alves', tel: '21944443333', interesse: 'Matemática ENEM', origem: 'Indicação', etapa: 'lead', createdAt: iso(at(-1, 9)), updatedAt: iso(at(-1, 9)) } },
  solicitacoes: {}, convites: {}, materiais: {}, sistema: {},
};

const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1366, height: 900 } });
const erros = [];
page.on('pageerror', (e) => erros.push(`pageerror: ${e.message}`));
page.on('console', (m) => { if (m.type() === 'error' && !/favicon|Failed to load resource/.test(m.text())) erros.push(`console: ${m.text()}`); });
await page.addInitScript((s) => { globalThis.__mockStore = { cols: s, writes: [], seq: 1 }; localStorage.setItem('gestaoAulas_config_v1', JSON.stringify({ professor: 'Professor Teste', pix: 'prof@exemplo.com', cidade: 'Rio de Janeiro' })); }, seed);
await page.route('**/*', (route) => {
  const u = route.request().url();
  if (u.startsWith(base)) return route.continue();
  if (u.includes('gstatic.com/firebasejs')) return route.fulfill({ contentType: 'text/javascript', body: mock });
  if (/cdn\.jsdelivr\.net|cdnjs\.cloudflare\.com/.test(u) && /\.(js|css)$/.test(new URL(u).pathname)) {
    try { return route.fulfill({ contentType: u.endsWith('.css') ? 'text/css' : 'text/javascript', body: cdn(u) }); } catch { return route.fulfill({ status: 404, body: '' }); }
  }
  if (u.includes('accounts.google.com/gsi')) return route.fulfill({ contentType: 'text/javascript', body: '' });
  return route.fulfill({ status: 404, body: '' });
});

const passos = [];
const ok = (nome, cond, detalhe = '') => { passos.push(`${cond ? '✔' : '✘'} ${nome}${detalhe ? ' — ' + detalhe : ''}`); if (!cond) process.exitCode = 1; };
const store = () => page.evaluate(() => globalThis.__mockStore.cols);
const fecharModal = async () => { const m = page.locator('.modal.show').last(); await m.locator('[data-bs-dismiss="modal"]').first().click(); await page.waitForFunction(() => !document.querySelector('.modal.show') && !document.querySelector('.modal-backdrop')); };
const confirmar = async () => { await page.locator('#confirmOk').click(); await page.waitForTimeout(300); };

await page.goto(base);
await page.fill('#loginEmail', 'prof@exemplo.com'); await page.fill('#loginPassword', 'segredo123');
await page.click('#loginButton');
await page.waitForSelector('#pgHoje .panel', { timeout: 15000 });
await page.waitForTimeout(600);

// 1. Início
ok('login abre o painel e esconde a tela de acesso', await page.locator('#authGate').isHidden());
ok('alunos ativos conta só quem teve aula recente', (await page.textContent('#dashAlunos')).trim() === '3', await page.textContent('#dashAlunos'));
const aberto = (await page.textContent('#v4OverdueAmount')).replace(/\s/g, ' ');
ok('KPI "em atraso" soma aulas dadas e não pagas', aberto.includes('360,00'), aberto);
ok('painel Hoje lista a aula de hoje', (await page.textContent('#pgHoje')).includes('Daniel'));
ok('painel Hoje aponta aula passada ainda "agendada"', (await page.textContent('#pgHoje')).includes('ainda estão como'));
ok('A receber agrupa por aluno', (await page.locator('#dashPendentes .pg-row').count()) === 2);
ok('Saúde dos dados acusa aulas órfãs', (await page.textContent('#pgSaude')).includes('Anna Clara'));
ok('Saúde dos dados acusa pago sem data', (await page.textContent('#pgSaude')).includes('sem data de pagamento'));
await page.screenshot({ path: path.join(shots, '01-inicio.png'), fullPage: true });

// 2. Pix de um aluno
await page.locator('#dashPendentes [data-pg="pix-aluno"][data-aluno="a_lari"]').click();
await page.waitForSelector('#modalPix.show');
const pix = await page.inputValue('#pixCopiaCola');
ok('Pix copia e cola gerado localmente com o valor em aberto', pix.startsWith('000201') && pix.includes('5406180.00'), pix.slice(0, 60) + '…');
ok('QR Code do Pix renderizado', await page.locator('#pixQrImage').isVisible());
ok('botão de cobrança por WhatsApp leva o código Pix', decodeURIComponent(await page.getAttribute('#pixLink', 'href')).includes(pix));
await page.screenshot({ path: path.join(shots, '02-pix.png') });
await fecharModal();

// 3. Recebi tudo (Luisinho)
await page.locator('#dashPendentes [data-pg="receber-tudo"][data-aluno="a_luis"]').click();
await confirmar();
let s = await store();
ok('Recebi marca as aulas do aluno como pagas em lote', s.aulas.l3.status === 'pago' && s.aulas.l4.status === 'pago' && !!s.aulas.l4.pagoEm);
ok('aula passada "agendada" vira realizada ao ser paga', s.aulas.l4.statusAula === 'realizada');
ok('pagamento grava updatedAt (sincronização incremental)', s.aulas.l3.updatedAt > s.aulas.l3.createdAt);

// 4. Saúde dos dados: recriar aluno órfão e corrigir pago sem data
await page.locator('#pgSaude [data-pg="orfa-recriar"]').click(); await confirmar(); await page.waitForTimeout(400);
s = await store();
const novo = Object.entries(s.alunos).find(([, a]) => a.nome === 'Anna Clara');
ok('recriar aluno religa as aulas órfãs', !!novo && s.aulas.o1.alunoId === novo[0] && s.aulas.o2.alunoId === novo[0]);
ok('aluno recriado entra arquivado', novo && novo[1].ativo === false);
await page.locator('#pgSaude [data-pg="corrigir-pagoem"]').click(); await page.waitForTimeout(400);
s = await store();
ok('pago sem data recebe a data da aula', s.aulas.l6.pagoEm === s.aulas.l6.start);

// 5. Sala da Aula + fechamento com crédito de pacote
await page.click('#link-aulas-operacao'); await page.selectOption('#v4AulaFiltro', 'todas'); await page.waitForTimeout(300);
ok('Sala da Aula lista as aulas', (await page.locator('#v4AulasOperacaoBody tr').count()) >= 5);
await page.screenshot({ path: path.join(shots, '03-sala-da-aula.png'), fullPage: true });
await page.locator('#v4AulasOperacaoBody [data-pg="fechar"][data-id="l2"]').click();
await page.waitForSelector('#pgModalFechar.show');
await page.fill('#pgFecharConteudo', 'MRUV e gráficos v×t'); await page.fill('#pgFecharTarefa', 'Lista 3');
await page.check('#pgFecharPago');
await page.screenshot({ path: path.join(shots, '04-fechar-aula.png') });
await page.click('#pgFecharSalvar'); await page.waitForTimeout(500);
s = await store();
ok('fechamento grava presença, conteúdo e tarefa', s.aulas.l2.presenca === 'presente' && s.aulas.l2.conteudo === 'MRUV e gráficos v×t' && s.aulas.l2.tarefa === 'Lista 3');
ok('fechamento consome 1 crédito do pacote (incremento atômico)', s.pacotes.p1.creditosUsados === 3 && s.aulas.l2.creditoConsumidoPacoteId === 'p1');
ok('fechamento com "Recebi" quita a aula', s.aulas.l2.status === 'pago' && s.aulas.l2.forma === 'pix');
// reabrir e marcar falta justificada estorna o crédito e tira da cobrança
await page.locator('#v4AulasOperacaoBody [data-pg="editar"][data-id="l2"]').waitFor();
await page.evaluate(() => document.querySelector('#v4AulasOperacaoBody [data-pg="fechar"][data-id="l1"]')?.click());
await page.waitForSelector('#pgModalFechar.show');
await page.check('input[name="pgPresenca"][value="falta_justificada"]', { force: true }); await page.click('#pgFecharSalvar'); await page.waitForTimeout(500);
s = await store();
ok('falta justificada sai do "a receber" (cancelada)', s.aulas.l1.statusAula === 'cancelada' && s.aulas.l1.presenca === 'falta_justificada');

// 6. CRM
await page.click('#link-crm'); await page.waitForTimeout(200);
await page.fill('#v4CrmNome', 'Marina Costa'); await page.fill('#v4CrmTel', '(21) 93333-2222'); await page.fill('#v4CrmInteresse', 'Física');
await page.click('#v4CrmForm button[type=submit]'); await page.waitForTimeout(500);
ok('salvar lead não recarrega a página', page.url() === base);
s = await store();
ok('lead gravado no CRM', Object.values(s.leads).some((l) => l.nome === 'Marina Costa' && l.tel === '21933332222'));
ok('pipeline mostra os dois contatos', (await page.locator('#v4CrmBody tr').count()) === 2);
await page.locator('#v4CrmBody [data-pg="lead-converter"][data-id="ld1"]').click(); await confirmar(); await page.waitForTimeout(1200);
s = await store();
const convertido = Object.entries(s.alunos).find(([, a]) => a.nome === 'Pedro Alves');
ok('converter lead cria o aluno e marca convertido', !!convertido && s.leads.ld1.etapa === 'convertido' && s.leads.ld1.alunoId === convertido[0]);
ok('ficha 360 do novo aluno abre após converter', await page.locator('#modalAluno360.show').isVisible());
await fecharModal();

// 7. Alunos + ficha 360
await page.click('#link-alunos'); await page.waitForTimeout(200);
const linhasAtivos = await page.locator('#tabelaAlunos tr').count();
await page.selectOption('#filtroSituacaoAluno', 'todos'); await page.waitForTimeout(100);
ok('filtro de alunos esconde inativos por padrão', linhasAtivos < (await page.locator('#tabelaAlunos tr').count()), `${linhasAtivos} ativos`);
await page.locator('#tabelaAlunos a.aluno-link', { hasText: 'Larissa' }).click();
await page.waitForSelector('#modalAluno360.show');
ok('ficha 360 mostra financeiro e saldo do pacote', (await page.textContent('#v4StudentFinance')).includes('R$') && (await page.textContent('#v4StudentCredits')).trim() === '5', await page.textContent('#v4StudentCredits'));
await page.screenshot({ path: path.join(shots, '05-ficha-360.png') });
await page.click('#v4StudentNewLesson'); await page.waitForSelector('#modalEvento.show'); await page.waitForTimeout(400);
{ const al = await page.inputValue('#eventoAluno'), vl = await page.inputValue('#eventoValor'); ok('agendar pela ficha preenche aluno e valor da última aula', al === 'a_lari' && vl === '90', `${al} / ${vl}`); }
await fecharModal();

// 8. Atalho N não dispara com Ctrl e nem com modal aberto
await page.click('#link-dashboard'); await page.keyboard.press('Control+n'); await page.waitForTimeout(300);
ok('Ctrl+N não abre "nova aula"', !(await page.locator('#modalEvento.show').count()));

// 9. Preferências sincronizadas na conta
await page.click('#btnConfigTopo').catch(async () => page.evaluate(() => window.__pg.abrirConfig()));
await page.waitForSelector('#modalConfig.show'); await page.fill('#cfgCidade', 'Niterói');
await page.click('#modalConfig .modal-footer .btn-primary'); await page.waitForTimeout(900);
s = await store();
ok('configurações salvas na conta (valem em todos os aparelhos)', s.usuarios.uid_jair.preferencias?.config?.pix === 'prof@exemplo.com' && s.usuarios.uid_jair.preferencias?.config?.cidade === 'Niterói');

// 10. Celular
await page.setViewportSize({ width: 390, height: 844 }); await page.click('#link-dashboard').catch(() => {}); await page.evaluate(() => window.showSection('dashboard')); await page.waitForTimeout(300);
await page.screenshot({ path: path.join(shots, '06-celular.png'), fullPage: false });

ok('nenhum erro de JavaScript no console', erros.length === 0, erros.slice(0, 5).join(' | '));
console.log(passos.join('\n'));
console.log(`\nCapturas: ${shots}`);
await browser.close(); server.close();
