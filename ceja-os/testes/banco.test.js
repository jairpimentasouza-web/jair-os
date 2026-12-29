// Testa banco/sorteio_salas.sql num Postgres local descartável, com dados inventados. Uso: PGURI=... node banco.test.js
const { execFileSync } = require("child_process"), assert = require("assert"), S = require("../../docs/ceja-os/sorteio.js");
const id = (x) => `00000000-0000-0000-0000-0000000000${x}`;
const sql = (q, uid, papel = "authenticated") => {
  const pre = uid ? `set t.uid='${uid}'; set role ${papel};` : "";
  return execFileSync("psql", [process.env.PGURI, "-qAtX", "-v", "ON_ERROR_STOP=1"], { input: pre + q, stdio: ["pipe", "pipe", "pipe"] }).toString().trim();
};
const falha = (re, q, uid, papel) => { let m = ""; try { sql(q, uid, papel); } catch (e) { m = e.stderr.toString(); } assert(re.test(m), `esperava ${re} e veio: ${m || "sucesso"}\n${q.slice(0, 200)}`); };
const J = (q, u) => JSON.parse(sql(q, u) || "null");
const DIR = id("0d"), COORD = id("0c"), PF = id("a1"), PH = id("a2"), OUTRA = id("d2"), ALUNO = id("f1");
const lit = (o) => `'${JSON.stringify(o).replace(/'/g, "''")}'::jsonb`;
const hojeE = (d) => sql(`update escolas set data_referencia='${d}'`);
const s1 = sql(`select prova_sala_salvar(${lit({ nome: "Sala 1", ...S.lerMapa("XXXXX\nXXXXX\nXXXXX\nXXXXX") })})`, DIR);
const s2 = sql(`select prova_sala_salvar(${lit({ nome: "Sala 2", ...S.lerMapa("XXXX.\nXXXXX\nXXXXX\nXXXXX") })})`, COORD);
falha(/DUPLICADO/, `select prova_sala_salvar(${lit({ nome: "sala 1", ...S.lerMapa("XX") })})`, DIR);
falha(/SEM_PERMISSAO/, `select prova_sala_salvar(${lit({ nome: "Sala 3", ...S.lerMapa("XX") })})`, PF);
falha(/DADOS_INVALIDOS/, `select prova_sala_salvar(${lit({ nome: "Sala 3", fileiras: 2, colunas: 2, mapa: "111" })})`, DIR);
const salas = J("select json_agg(x) from prova_salas x", DIR); assert.strictEqual(salas.length, 2);
const turmas = J("select json_agg(x) from turmas x"), fis = sql("select id from disciplinas where nome='Física'");
const alunos = J("select json_agg(json_build_object('id',m.id,'serie',t.segmento||'|'||t.serie)) from matriculas m join turmas t on t.id=m.turma_id");
const monta = (data, extra = {}) => { const semente = S.novaSemente(); return { data, titulo: "Teste de Física", chegada: "07:20", inicio: "07:40", fim: "09:40", versoes: 3, semente, disciplina_ids: [fis], turma_ids: turmas.map((t) => t.id), sala_ids: [s1, s2], lugares: S.sortear({ alunos, salas, versoes: 3, semente }).lugares, fiscais: [{ sala_id: s1, inicio: "07:40", fim: "09:40", professor_id: PH }, { sala_id: s2, inicio: "07:40", fim: "09:40", professor_id: null }], ...extra }; };
const salvar = (p, u = DIR) => sql(`select sorteio_salvar(${lit(p)})`, u);
const p = monta("2027-05-14");
falha(/SEM_PERMISSAO/, `select sorteio_salvar(${lit(p)})`, COORD); // 9º ano fora do escopo dela
falha(/SEM_PERMISSAO/, `select sorteio_salvar(${lit(p)})`, PF);
falha(/SEM_PERMISSAO/, `select sorteio_salvar(${lit(p)})`, OUTRA);
falha(/SEM_PERMISSAO/, `select sorteio_salvar(${lit(p)})`, ALUNO);
falha(/já passou/, `select sorteio_salvar(${lit({ ...p, data: "2027-05-11" })})`, DIR);
falha(/LISTA_MUDOU/, `select sorteio_salvar(${lit({ ...p, lugares: p.lugares.slice(1) })})`, DIR);
falha(/FISCAL/, `select sorteio_salvar(${lit({ ...p, fiscais: [{ ...p.fiscais[0], professor_id: PF }] })})`, DIR);
falha(/duas salas/, `select sorteio_salvar(${lit({ ...p, fiscais: p.fiscais.map((x) => ({ ...x, professor_id: PH })) })})`, DIR);
const ser = Object.fromEntries(alunos.map((a) => [a.id, a.serie]));
{ // dois colegas da mesma série lado a lado
  const l = p.lugares.map((x) => ({ ...x })), lado = (y) => l.find((x) => x.sala_id === y.sala_id && x.fileira === y.fileira && Math.abs(x.coluna - y.coluna) === 1 && ser[x.matricula_id] !== ser[y.matricula_id]), a = l.find(lado), v = lado(a), c = l.find((x) => x !== a && x !== v && ser[x.matricula_id] === ser[a.matricula_id]);
  [v.matricula_id, c.matricula_id] = [c.matricula_id, v.matricula_id];
  falha(/VIZINHOS/, `select sorteio_salvar(${lit({ ...p, lugares: l })})`, DIR);
}
{ const l = p.lugares.map((x) => ({ ...x })), ocup = l.find((x) => x.sala_id === s2 && x.fileira === 4) || l[0]; ocup.sala_id = s2; ocup.fileira = 1; ocup.coluna = 5; falha(/lugar que não existe|VIZINHOS/, `select sorteio_salvar(${lit({ ...p, lugares: l })})`, DIR); }
assert.strictEqual(sql("select count(*) from sorteios"), "0");
salvar(p); const sid = salvar(monta("2027-05-14")); // refazer troca o rascunho
assert.strictEqual(sql("select count(*) from sorteios"), "1");
assert.strictEqual(sql("select count(*) from sorteio_lugares", DIR), "30");
for (const u of [COORD, PF, OUTRA, ALUNO]) for (const t of ["sorteios", "sorteio_lugares", "sorteio_fiscais"]) assert.strictEqual(sql(`select count(*) from ${t}`, u), "0", `${t} ${u}`);
falha(/permission denied/, "delete from sorteio_lugares", DIR); falha(/permission denied/, "update sorteios set status='aprovado'", DIR);
falha(/permission denied/, "select * from sorteios", DIR, "anon"); falha(/permission denied/, `select sorteio_aprovar('${sid}')`, DIR, "anon"); falha(/permission denied/, `select sec.sorteio_meu('${sid}')`, DIR);
const aluno = sql("select id from alunos where nome='2101-1'"), outro = sql("select id from alunos where nome='2101-2'"), fam = () => J(`select familia_sorteio('${aluno}')`, ALUNO);
hojeE("2027-05-13"); assert.deepStrictEqual(fam(), [], "rascunho não aparece");
hojeE("2027-05-12"); falha(/SEM_PERMISSAO/, `select sorteio_aprovar('${sid}')`, COORD); sql(`select sorteio_aprovar('${sid}')`, DIR);
assert.deepStrictEqual(fam(), [], "dois dias antes não aparece"); assert.deepStrictEqual(J("select sorteio_fiscal_agenda()", PH), []);
hojeE("2027-05-13"); const v = fam(); assert.strictEqual(v.length, 1); assert(/^Sala [12]$/.test(v[0].sala)); assert(!/fileira|coluna|versao|lugar/.test(JSON.stringify(v)), "lugar não vai para o app");
falha(/SEM_PERMISSAO/, `select familia_sorteio('${outro}')`, ALUNO); falha(/SEM_PERMISSAO/, `select familia_sorteio('${aluno}')`, PF);
let ag = J("select sorteio_fiscal_agenda()", PH); assert(ag.length === 1 && ag[0].lugares === null && ag[0].sala.nome === "Sala 1"); assert.deepStrictEqual(J("select sorteio_fiscal_agenda()", PF), []);
hojeE("2027-05-14"); ag = J("select sorteio_fiscal_agenda()", PH); assert(ag[0].lugares.length > 5 && ag[0].lugares[0].nome);
falha(/JA_APROVADO/, `select sorteio_salvar(${lit(monta("2027-05-14"))})`, DIR);
const fx = sql(`select id from sorteio_fiscais where sala_id='${s2}'`); falha(/disciplina/, `select sorteio_fiscal_trocar('${fx}','${PF}')`, DIR); falha(/duas salas/, `select sorteio_fiscal_trocar('${fx}','${PH}')`, DIR); falha(/SEM_PERMISSAO/, `select sorteio_fiscal_trocar('${fx}',null)`, COORD);
hojeE("2027-05-15"); assert.deepStrictEqual(fam(), [], "some depois da prova"); falha(/ENCERRADO/, `select sorteio_cancelar('${sid}')`, DIR);
hojeE("2027-05-14"); sql(`select sorteio_cancelar('${sid}')`, DIR); assert.deepStrictEqual(fam(), []);
// matrícula nova entre o sorteio e a aprovação
const s3 = salvar(monta("2027-05-14")); sql("update matriculas set status='transferida' where id=(select id from matriculas limit 1)"); falha(/LISTA_MUDOU/, `select sorteio_aprovar('${s3}')`, DIR);
// coordenadora do Médio só com turmas do Médio
{ const em = turmas.filter((t) => t.segmento === "EM"), al = J(`select json_agg(json_build_object('id',m.id,'serie',t.segmento||'|'||t.serie)) from matriculas m join turmas t on t.id=m.turma_id where t.segmento='EM' and m.status='ativa'`), sem = S.novaSemente(); const x = { ...monta("2027-05-20"), semente: sem, turma_ids: em.map((t) => t.id), lugares: S.sortear({ alunos: al, salas, versoes: 3, semente: sem }).lugares }; salvar(x, COORD); assert.strictEqual(sql("select count(*) from sorteios", COORD), "1");
  assert.strictEqual(sql("select count(*) from auditoria where tabela='sorteios'") > 3, true); }
sql(`select prova_sala_remover('${s2}')`, DIR); assert.strictEqual(sql("select count(*) from prova_salas where ativa"), "1");
console.log("ok banco: permissões, véspera, vizinhos, fiscais e cancelamento");
