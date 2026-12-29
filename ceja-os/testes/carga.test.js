// Testa a carga inicial (equipe e grade por planilha) com a estrutura completa e permissões de verdade. Uso: REAL=1 PGURI=... SAIDA=pasta node carga.test.js
const { spawnSync } = require("child_process"), crypto = require("crypto"), fs = require("fs"), path = require("path"), assert = require("assert");
const bruto = (q) => { const r = spawnSync("psql", [process.env.PGURI, "-qAtX", "-v", "ON_ERROR_STOP=1"], { input: q, encoding: "utf8" }); if (r.status) throw new Error(r.stderr); return r.stdout.trim(); };
(async () => {
  const E = bruto(`select plataforma_escola_criar('{"codigo":"carga","nome":"Escola Carga","ano":2027}')`);
  const pessoa = (nome, usuario, papeis, escopos = "") => { const i = crypto.randomUUID(); bruto(`insert into auth.users(id) values('${i}'); insert into auth.sessions(id,user_id) values('${i}','${i}'); insert into perfis(id,escola_id,nome,usuario,papeis,escopos,deve_trocar_senha) values('${i}','${E}','${nome}','${usuario}','{${papeis}}','{${escopos}}',false)`); return i; };
  const dir = pessoa("Direção Teste", "direcao", "diretor"), coord = pessoa("Coord Dois", "coord.dois", "coordenador", "EF2");
  let criados = 0;
  const h = { "access-control-allow-origin": "*", "access-control-allow-headers": "*", "content-type": "application/json" };
  const { abre, foto, psql, OUT, erros, fim } = await require("./apoio.js")((p) => p.route("**/functions/v1/acessos", (r) => {
    if (r.request().method() === "OPTIONS") return r.fulfill({ status: 204, headers: h });
    const c = r.request().postDataJSON();
    if (c.acao === "equipe_listar") return r.fulfill({ status: 200, headers: h, body: JSON.stringify({ ok: true, equipe: JSON.parse(bruto(`select plataforma_equipe('${E}')`)), escola: { nome: "Escola Carga", codigo: "carga" } }) });
    if (c.nome.startsWith("Falha")) return r.fulfill({ status: 409, headers: h, body: JSON.stringify({ ok: false, codigo: "USUARIO_EM_USO", mensagem: "Este usuário já existe." }) });
    const usuario = c.usuario || `pessoa${++criados}`; pessoa(c.nome, usuario, c.papeis.join(","), c.escopos.join(","));
    return r.fulfill({ status: 200, headers: h, body: JSON.stringify({ ok: true, conta: { nome: c.nome, usuario, codigo_escola: "carga", senha_provisoria: "Abcd-Efgh-1234" } }) });
  }));
  const arquivo = (n, linhas, cod = "utf8") => { const f = path.join(OUT, n); fs.writeFileSync(f, Buffer.from(linhas.join("\r\n"), cod)); return f; };
  // ---- equipe (arquivo salvo pelo Excel antigo, com acentos em Windows-1252)
  let p = await abre(dir, "equipe");
  const baixa = p.waitForEvent("download"); await p.click('[data-modelo="equipe"]'); assert(fs.readFileSync(await (await baixa).path(), "utf8").includes("nome;funcao"));
  await p.setInputFiles("#eq-arq", arquivo("equipe.csv", ["Nome;Função;Segmentos;Email;Usuario", "José Antônio Física;Professor;;;jose.fisica", "Márcia Química;professora;;marcia@exemplo.com;", "Célia Matemática;Professor, Coordenador;EM;;", "Falha Certa;professor;;;", "José  antonio fisica;professor;;;", "Zé;?;;;", "Rita Diretora;diretora;;;", "Caio Sem Segmento;coordenador;;;", "coord dois;professor;;;"], "latin1"));
  await p.click('button:has-text("Conferir planilha")'); await p.waitForSelector("text=Criar 4 acesso(s)"); assert.strictEqual(await p.locator("#relatorio-equipe .etiqueta, #relatorio-equipe [class*=vermelha]").filter({ hasText: "erro" }).count() >= 3, true); await foto(p, "9-equipe");
  await p.click("text=Criar 4 acesso(s)"); await p.waitForSelector("text=3 acesso(s) criado(s)"); await p.waitForSelector("text=Falha Certa"); assert.strictEqual(await p.locator(".credencial").count(), 3);
  assert.strictEqual(bruto(`select count(*) from perfis where escola_id='${E}' and nome='José Antônio Física'`), "1");
  // ---- grade
  const cab = "turma;serie;segmento;turno;disciplina;professor;dia;inicio;fim;tempos", boas = [cab, "2101;1ª série;EM;manhã;Física;José Antônio Física;segunda;07:00;08:40;2", "2101;;;;Matemática;celia matematica;Terça-feira;07:00;07:50;1", "2101;;;;Fisica;jose.fisica;5;07:00;07:50;", "1901;9º ano;Ensino Fundamental II;tarde;Robótica;Márcia Química;sáb;13:00;13:50;1", "1902;9º ano;EF2;;;;;;;"];
  const envia = async (n, l) => { await p.setInputFiles("#gr-arq", arquivo(n, l)); await p.click('form[data-form="grade-importar"] button[type=submit]'); };
  const conta = (t) => bruto(`select count(*) from ${t} where escola_id='${E}'`);
  p = await abre(dir, "turmas");
  await envia("ruim.csv", [...boas, "2102;1ª série;EM;manhã;Física;jose.fisica;1;07:50;08:40;1", "2101;;;;Química;Márcia Química;seg;08:00;09:00;1", "2101;;;;Física;Fulano Sumido;;;;", "2103;1ª série;EJA;;Física;;;;;", "2101;;;;Física;;domingo;07:00;08:00;1", "2101;;;;Física;;2;25:00;26:00;1"]);
  await p.waitForSelector("text=só é gravada quando não há erros"); const rel = await p.textContent("#relatorio-grade");
  for (const m of ["Linha 7: Choque de horário com 2101 · Física", "Linha 8: Choque de horário com 2101 · Física", "“Fulano Sumido” não está em Equipe", "Linha 10: Turma 2103 não existe no seu segmento", "Linha 11: Dia inválido", "Linha 12: Horário inválido", "3 turma(s) nova(s)"]) assert(rel.includes(m), m + " | " + rel);
  assert.strictEqual(await p.locator('[data-acao="grade-confirmar"]').count(), 0); assert.strictEqual(conta("turmas"), "0");
  await envia("boa.csv", boas); await p.waitForSelector('[data-acao="grade-confirmar"]'); assert.strictEqual(conta("turmas"), "0", "simulação não grava"); assert((await p.textContent("#relatorio-grade")).includes("Robótica")); await foto(p, "10-grade");
  await p.click('[data-acao="grade-confirmar"]'); await p.waitForSelector("text=Grade gravada"); assert.deepStrictEqual([conta("turmas"), conta("turma_disciplinas"), conta("horarios")], ["3", "3", "4"]);
  await envia("boa.csv", boas); await p.waitForSelector("text=Simulação (nada foi gravado)"); assert((await p.textContent("#relatorio-grade")).includes("5 sem alteração")); assert.strictEqual(await p.locator('[data-acao="grade-confirmar"]').count(), 0);
  // ---- permissões
  const chama = (u, l) => psql(`select importar_grade('${JSON.stringify([l])}'::jsonb,2027,false)`, u);
  const prof = bruto(`select id from perfis where usuario='jose.fisica'`); bruto(`update perfis set deve_trocar_senha=false where id='${prof}'`);
  assert(/SEM_PERMISSAO/.test(JSON.stringify(chama(prof, { linha: 2, turma: "9", disciplina: "Física" }).error)));
  assert(/não existe no seu segmento/i.test(chama(coord, { linha: 2, turma: "2101", disciplina: "História" }).data)); assert(/Fora do seu segmento/i.test(chama(coord, { linha: 2, turma: "2109", serie: "1ª série", segmento: "EM", disciplina: "História" }).data)); assert(/"gravado": ?true/.test(chama(coord, { linha: 2, turma: "1901", disciplina: "História" }).data));
  // ---- estudantes: a planilha de alunos continua funcionando
  p = await abre(dir, "estudantes"); await p.setInputFiles("#im-arq", arquivo("alunos.csv", ["matricula;nome;turma;numero;nascimento;inicio", "1;João da Conceição;2101;1;15/03/2011;"], "latin1")); await p.click('form[data-form="importar"] button[type=submit]'); await p.click('[data-acao="importar-confirmar"]'); await p.waitForSelector("text=Importação concluída"); assert.strictEqual(bruto(`select nome from alunos where escola_id='${E}'`), "João da Conceição");
  assert.strictEqual(erros.length, 1); assert(erros.pop().includes("409")); // a recusa simulada de propósito
  await fim(); console.log("ok carga inicial");
})().catch((e) => { console.error(String(e.stack || e).slice(0, 1500)); process.exit(1); });
