// Estudantes por planilha, de ponta a ponta, com a estrutura completa e permissões de verdade. Uso: REAL=1 PGURI=... SAIDA=pasta node estudantes.test.js
const { spawnSync } = require("child_process"), crypto = require("crypto"), fs = require("fs"), path = require("path"), zlib = require("zlib"), assert = require("assert");
const bruto = (q) => { const r = spawnSync("psql", [process.env.PGURI, "-qAtX", "-v", "ON_ERROR_STOP=1"], { input: q, encoding: "utf8" }); if (r.status) throw new Error(r.stderr); return r.stdout.trim(); };
// ---- escreve um .xlsx de verdade (zip + XML). Célula: texto, número, { d: serial } data ou { n: texto já formatado }
const x = (s) => String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;"), col = (i) => String.fromCharCode(65 + i);
function xlsx(abas) {
  const textos = [], ns = 'xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"', arqs = {
    "xl/workbook.xml": `<workbook ${ns} xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><sheets>${abas.map((a, i) => `<sheet name="${x(a.nome)}" sheetId="${i + 1}" ${a.oculta ? 'state="hidden"' : ""} r:id="r${i}"/>`).join("")}</sheets></workbook>`,
    "xl/_rels/workbook.xml.rels": `<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">${abas.map((_, i) => `<Relationship Id="r${i}" Target="worksheets/sheet${i + 1}.xml"/>`).join("")}</Relationships>`,
    "xl/styles.xml": `<styleSheet ${ns}><cellXfs><xf numFmtId="0"/><xf numFmtId="14"/></cellXfs></styleSheet>` };
  abas.forEach((a, i) => { arqs[`xl/worksheets/sheet${i + 1}.xml`] = `<worksheet ${ns}><sheetData>${a.linhas.map((l, r) => `<row r="${r + 1}">${l.map((c, k) => c === "" ? "" : typeof c === "number" ? `<c r="${col(k)}${r + 1}"><v>${c}</v></c>` : c.d ? `<c r="${col(k)}${r + 1}" s="1"><v>${c.d}</v></c>` : `<c r="${col(k)}${r + 1}" t="s"><v>${textos.push(c) - 1}</v></c>`).join("")}</row>`).join("")}</sheetData>${a.mescla ? `<mergeCells><mergeCell ref="${a.mescla}"/></mergeCells>` : ""}</worksheet>`; });
  arqs["xl/sharedStrings.xml"] = `<sst ${ns}>${textos.map((t) => `<si><r><t>${x(t.slice(0, 2))}</t></r><r><t xml:space="preserve">${x(t.slice(2))}</t></r></si>`).join("")}</sst>`;
  const partes = [], cen = []; let pos = 0;
  for (const [n, t] of Object.entries(arqs)) { const d = zlib.deflateRawSync(t), nome = Buffer.from(n), h = Buffer.alloc(30), c = Buffer.alloc(46); h.writeUInt32LE(0x04034b50); h.writeUInt16LE(8, 8); h.writeUInt32LE(d.length, 18); h.writeUInt16LE(nome.length, 26); c.writeUInt32LE(0x02014b50); c.writeUInt16LE(8, 10); c.writeUInt32LE(d.length, 20); c.writeUInt16LE(nome.length, 28); c.writeUInt32LE(pos, 42); partes.push(h, nome, d); cen.push(c, nome); pos += 30 + nome.length + d.length; }
  const fim = Buffer.alloc(22), tam = cen.reduce((s, b) => s + b.length, 0); fim.writeUInt32LE(0x06054b50); fim.writeUInt16LE(cen.length / 2, 10); fim.writeUInt32LE(tam, 12); fim.writeUInt32LE(pos, 16);
  return Buffer.concat([...partes, ...cen, fim]);
}
const serial = (iso) => Date.parse(iso) / 864e5 + 25569;
(async () => {
  const E = bruto(`drop trigger if exists ceja_conta_autorizada on auth.users; select id from escolas`), ANO = Number(bruto("select min(ano) from periodos"));
  const pessoa = (nome, papeis, escopos = "") => { const i = crypto.randomUUID(); bruto(`insert into auth.users(id) values('${i}'); insert into auth.sessions(id,user_id) values('${i}','${i}'); insert into perfis(id,escola_id,nome,usuario,papeis,escopos,deve_trocar_senha) values('${i}','${E}','${nome}','${nome.toLowerCase().replace(/[^a-z]/g, "")}','{${papeis}}','{${escopos}}',false)`); return i; };
  const dir = pessoa("Direcao Teste", "diretor"), cEF = pessoa("Coord Fund", "coordenador", "EF2"), prof = pessoa("Prof Teste", "professor");
  const h = { "access-control-allow-origin": "*", "access-control-allow-headers": "*", "content-type": "application/json" }, pedidos = []; let quem = dir;
  const { abre, foto, psql, OUT, erros, fim } = await require("./apoio.js")((p) => p.route("**/functions/v1/familias", (r) => {
    if (r.request().method() === "OPTIONS") return r.fulfill({ status: 204, headers: h });
    const c = r.request().postDataJSON(), u = crypto.randomUUID(); pedidos.push(c);
    const g = JSON.parse(psql(`select familia_pode_gerir_aluno('${c.aluno_id}')`, quem).data), nome = c.nome || `Responsável por ${g.nome.split(" ")[0]}`, usuario = `resp.${g.matricula.toLowerCase()}`;
    bruto(`insert into auth.users(id) values('${u}'); select familia_conta_criar('${u}','${E}','responsavel','${nome.replace(/'/g, "''")}','${usuario}','${c.aluno_id}',${c.parentesco ? `'${c.parentesco}'` : "null"},false,'${quem}')`);
    return r.fulfill({ status: 200, headers: h, body: JSON.stringify({ ok: true, conta: { user_id: u, nome, tipo: "responsavel", usuario, senha_provisoria: "Abcd-Efgh-1234", aluno: g.nome } }) });
  }));
  const grava = (n, b) => { const f = path.join(OUT, n); fs.writeFileSync(f, b); return f; }, conta = (q) => bruto(q.replace("$E", `escola_id='${E}'`));
  const manda = async (p, n, b, espera = "h1:has-text('Confira os estudantes')") => { await p.setInputFiles("#im-arq", grava(n, b)); await p.waitForSelector(espera); }, resumo = async (p) => (await p.textContent(".resumo-imp")).replace(/\s+/g, " ");
  const nova = async (p) => { await p.click("[data-acao=imp-recomecar]"); await p.waitForSelector("[data-solta-planilha]"); };
  const grava1 = async (p) => { await p.click("[data-acao=imp-gravar]"); await p.waitForSelector("h1:has-text('Estudantes gravados')", { timeout: 9000 }).catch(async (e) => { await foto(p, "e-falha"); throw new Error((await p.locator(".aviso.erro, .aviso.alerta").allTextContents()).join(" / ") + " " + e.message); }); };

  // ---- 1. Excel da secretaria: título em cima, uma aba por turma, nomes em maiúsculas, datas do Excel, colunas a mais, aba oculta
  let p = await abre(dir, "estudantes"); p.removeAllListeners("dialog"); p.on("dialog", (d) => d.accept()); p.setDefaultTimeout(12000); await foto(p, "e1-inicio");
  const cab = ["Nº", "NOME DO ALUNO", "Data de Nasc.", "CPF", "Nome da Mãe", "Responsável Legal", "Telefone Responsável", "Situação"];
  await manda(p, "alunos.xlsx", xlsx([
    { nome: "2101", linhas: [["CENTRO DE ENSINO - RELAÇÃO DE ALUNOS"], [], cab, [1, "ANA BEATRIZ DE SOUZA E SILVA", { d: serial("2011-03-15") }, "111.222.333-44", "MARIA SOUZA", "MARIA SOUZA", "(21) 99999-1111", "Ativo"], [2, "JOÃO D'ÁVILA", { d: serial("2011-07-01") }, "", "CARLA D'ÁVILA", "", "", "Ativo"], [3, "PEDRO SAIU", { d: serial("2011-01-01") }, "", "", "", "", "Transferido"], [4, "LUIZ MAIOR", { d: serial("2000-01-01") }, "", "ROSA MAIOR", "", "", ""], ["", "Total de alunos: 4"]] },
    { nome: "1901", linhas: [["Turma: 1901   Turno: Manhã"], cab, [1, "BRUNO DE SOUZA E SILVA", { d: serial("2012-09-30") }, "", "MARIA SOUZA", "MARIA SOUZA", "21 99999-1111", ""], [2, "CAIO LIMA", { d: serial("2012-02-29") }, "", "JOANA LIMA", "", "", ""], [3, "DAVI LIMA", { d: serial("2012-05-05") }, "", "JOANA LIMA", "", "", ""], [4, "EVA SEM DATA", "", "", "", "", "", ""]] },
    { nome: "Senhas", oculta: true, linhas: [["Nome", "Turma"], ["Nao Deve Entrar", "2101"]] }]));
  let r = await resumo(p); assert(/7 estudantes em 2 turmas/.test(r), r); assert(/1 fica de fora/.test(r), r); assert(/criar 2 turmas/.test(r), r);
  const pag = await p.textContent("main"); for (const t of ["Ana Beatriz de Souza e Silva", "João D'Ávila", "15/03/2011", "na planilha está como “Transferido”", "não tem matrícula", "1 sem data de nascimento"]) assert(pag.includes(t), t); assert(!pag.includes("Nao Deve Entrar") && !pag.includes("111.222"));
  assert.strictEqual(conta("select count(*) from turmas where $E"), "0", "conferência não grava"); await p.locator("details[data-d='t-2101']").evaluate((d) => d.open = true); await foto(p, "e2-confere");
  await grava1(p); assert.strictEqual(conta("select string_agg(codigo||serie||segmento||turno,',' order by codigo) from turmas where $E"), "19019º anoEF2manha,21011ª sérieEMmanha"); assert.strictEqual(conta("select count(*) from matriculas where $E and status='ativa'"), "7");
  assert.strictEqual(conta(`select matricula||nascimento from alunos where $E and nome='João D''Ávila'`), `${String(ANO).slice(2)}2101022011-07-01`);
  // irmãos: mesmo nome e telefone = um acesso só; só o nome igual = pergunta
  await foto(p, "e3-gravados"); assert((await p.textContent("#acessos-imp")).includes("São irmãos?")); assert.strictEqual(await p.locator("[data-imp-irmaos]").count(), 1); assert((await p.textContent("#acessos-imp")).includes("Joana Lima")); await foto(p, "e3-gravados");
  assert((await p.textContent("#acessos-imp")).includes("18 anos ou mais")); await p.click("text=Turma 1901: criar 3 acessos"); await p.waitForSelector(".cartao-acesso"); assert.strictEqual(await p.locator(".cartao-acesso").count(), 3); assert(/Bruno de Souza e Silva e Ana Beatriz|Ana Beatriz de Souza e Silva e Bruno/.test(await p.textContent(".cartoes-familia"))); await foto(p, "e4-cartoes");
  await p.click("text=Turma 2101: criar 1 acesso"); await p.waitForSelector(".cartao-acesso:has-text('João')"); await p.waitForSelector("text=Todos os acessos desta planilha foram criados");
  assert.strictEqual(conta("select count(*) from familia_contas where $E"), "4"); assert.strictEqual(conta("select count(*) from familia_vinculos where $E"), "5"); assert(pedidos.every((c) => !JSON.stringify(c).includes("99999"))); assert(pedidos.some((c) => c.nome === "Carla D'ávila" || c.nome === "Carla D'Ávila"));

  // ---- 2. a mesma planilha de novo: nada muda; lista atualizada: novo, correção, troca de turma e repetido
  await nova(p); await manda(p, "alunos.xlsx", fs.readFileSync(path.join(OUT, "alunos.xlsx"))); r = await resumo(p); assert(/7 já estão iguais/.test(r) && /Nada para gravar/.test(r), r);
  await nova(p); await manda(p, "atual.csv", Buffer.from("Matrícula;Aluno(a);Série;Turma;Nascimento\r\n;Caio Lima;1ª série;2101;29/02/2012\r\n;Eva Sem Data;9º ano;1901;01/02/2012\r\n;Nina Nova;9º ano;1901;3/4/12\r\n;Nina Nova;9º ano;1901;3/4/12\r\n9;Zé 2;9º ano;1901;\r\n;Rui Outro;8º ano;1801;31/02/2013", "latin1"));
  r = await resumo(p); assert(/2 novos/.test(r) && /1 com dados a atualizar/.test(r) && /1 em outra turma/.test(r) && /2 ficam de fora/.test(r), r); assert((await p.textContent("main")).includes("data de nascimento não reconhecida: “31/02/2013”"));
  await p.check("[data-imp-trocar]"); await p.waitForSelector("text=Gravar 4 estudantes e criar 1 turma"); await foto(p, "e5-atualiza"); await grava1(p);
  assert.strictEqual(conta("select string_agg(t.codigo||m.status,',' order by m.status) from matriculas m join turmas t on t.id=m.turma_id join alunos a on a.id=m.aluno_id where a.nome='Caio Lima'"), "2101ativa,1901transferida"); assert.strictEqual(conta("select nascimento from alunos where nome='Eva Sem Data'"), "2012-02-01"); assert.strictEqual(conta("select count(*) from alunos where nome='Nina Nova'"), "1");

  // ---- 3. colado do Excel, sem títulos e com turma escrita de outro jeito
  await nova(p); await p.evaluate((t) => { const d = new DataTransfer(); d.setData("text/plain", t); document.querySelector("#im-cola").dispatchEvent(new ClipboardEvent("paste", { clipboardData: d, bubbles: true })); }, "1\tOtávio Prado\t9º Ano B\t10/10/2012\n2\tPaula Reis\t9º Ano B\t11/11/2012\n3\tQuésia Dias\t9º Ano B\t12/12/2012");
  await p.waitForSelector("text=Turmas para conferir"); assert((await p.textContent("main")).includes("“9º Ano B”")); await p.selectOption("[data-imp-turma]", "nova"); await p.fill("[data-c=codigo]", "1902"); await p.locator("[data-c=codigo]").press("Tab"); await p.waitForSelector("text=Gravar 3 estudantes e criar 1 turma"); await grava1(p); assert.strictEqual(conta("select count(*) from matriculas m join turmas t on t.id=m.turma_id where t.codigo='1902'"), "3");
  // ---- 4. coluna trocada: a pessoa escolhe; turma mesclada na vertical; matrícula de outra pessoa
  await nova(p); await manda(p, "troca.xlsx", xlsx([{ nome: "Plan1", mescla: "A2:A3", linhas: [["Turma", "Apelido", "Beneficiário", "Matrícula"], ["2101", "Teca", "Tereza Melo", 777], ["", "Uli", "Ulisses Melo", `${String(ANO).slice(2)}210102`]] }]));
  assert.strictEqual(await p.inputValue("[data-imp-coluna=nome]"), "Beneficiário"); await p.locator("details[data-d=colunas]").evaluate((d) => d.open = true); await p.selectOption("[data-imp-coluna=nome]", "Apelido"); await p.locator("details[data-d='t-2101']").evaluate((d) => d.open = true); await p.waitForSelector("td:text-is('Teca')"); await p.selectOption("[data-imp-coluna=nome]", "Beneficiário"); await p.waitForSelector("text=já é de João D"); r = await resumo(p); assert(/1 estudante em 1 turma/.test(r), r); await grava1(p); assert.strictEqual(conta("select nome from alunos where matricula='777'"), "Tereza Melo"); assert.strictEqual(conta(`select count(*) from alunos where nome='João D''Ávila'`), "1");
  // ---- 5. arquivos que não servem: mensagem clara, nada quebra; tabela HTML com nome .xls funciona
  await nova(p); for (const [n, b, m] of [["a.xls", Buffer.from("d0cf11e0a1b11ae1", "hex"), "formato antigo do Excel"], ["a.pdf", Buffer.from("%PDF-1.4"), "PDF ou uma foto"], ["v.csv", Buffer.from("\r\n;;\r\n"), "está vazia"], ["z.xlsx", Buffer.from("504b0304aaaa", "hex"), "danificado"]]) await manda(p, n, b, `#msg-importar:has-text("${m}")`);
  await manda(p, "e.xls", Buffer.from("<html><table><tr><th>Estudante</th><th>Turma</th></tr><tr><td>Vera &lt;b&gt; Luz</td><td>2101</td></tr><tr><td>Wagner Luz</td><td>2101</td></tr></table></html>")); r = await resumo(p); assert(/1 estudante em 1 turma/.test(r) && /1 fica de fora/.test(r), r);
  // nome malicioso aparece como texto
  await nova(p); await manda(p, "x.csv", Buffer.from("nome;turma\n<img src=x onerror=alert(1)>;2101\nXavier Luz;2101")); assert.strictEqual(await p.locator("main img[src=x]").count(), 0);

  // ---- 6. permissões: coordenação só no próprio segmento; professor não entra
  quem = cEF; p = await abre(cEF, "estudantes"); await manda(p, "c.csv", Buffer.from("nome;turma;nascimento\nYara Luz;1901;01/01/2012\nZeca Luz;2101;01/01/2011")); assert.strictEqual(await p.locator("[data-imp-turma] option:has-text('2101')").count(), 0); r = await resumo(p); assert(/1 estudante em 1 turma/.test(r), r); await grava1(p); assert.strictEqual(conta("select count(*) from alunos where nome in ('Yara Luz','Zeca Luz')"), "1");
  p = await abre(prof, "estudantes"); await p.waitForSelector("text=Acesso não permitido");

  // ---- 7. escola inteira de uma vez
  const nomes = "Ana Bia Caio Davi Eva Fabio Gil Hugo Iara Joao".split(" "), muitos = []; for (let i = 0; i < 600; i++) muitos.push(`${nomes[i % 10]} ${nomes[Math.floor(i / 10) % 10]} Sobrenome${"abcdefghijkl"[Math.floor(i / 100)]};${2201 + Math.floor(i / 20)};${1 + i % 28}/0${1 + i % 9}/2011`);
  quem = dir; p = await abre(dir, "estudantes"); p.removeAllListeners("dialog"); p.on("dialog", (d) => d.accept()); const t0 = Date.now(); await manda(p, "g.csv", Buffer.from("nome;turma;nascimento\n" + muitos.join("\n"))); const t1 = Date.now() - t0; await p.waitForSelector("text=Gravar 600 estudantes e criar 30 turmas"); 
  // a internet cai no terceiro bloco: avisa, mostra o que falta e continua sem duplicar
  await p.evaluate(() => { const o = window.__rpc; let n = 0; window.__rpc = (f, a) => f === "importar_alunos" && ++n === 3 ? Promise.reject(new Error("Failed to fetch")) : o(f, a); });
  await p.click("[data-acao=imp-gravar]"); await p.waitForSelector("text=Sem conexão com o servidor", { timeout: 30000 }); await p.waitForSelector("text=Gravar 500 estudantes"); assert((await resumo(p)).includes("100 já estão iguais"));
  await p.click("[data-acao=imp-gravar]"); await p.waitForSelector("h1:has-text('Estudantes gravados')", { timeout: 60000 }); console.log(`600 estudantes: leitura ${t1} ms, total ${Date.now() - t0} ms`); assert((await p.textContent("main")).includes("500 estudantes novos")); assert.strictEqual(conta("select count(*)||' '||count(distinct nome) from alunos where nome like '% Sobrenome%'"), "600 600");
  await fim(); console.log("ok estudantes por planilha");
})().catch((e) => { console.error(String(e.stack || e).slice(0, 1800)); process.exit(1); });
