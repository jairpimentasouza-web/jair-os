// Ensaio de desastre: backup completo + alterações do dia → banco vazio → comparação linha a linha.
// Uso: ORIGEM=... DESTINO=... SAIDA=pasta node recuperacao.test.js  (dois bancos locais com a mesma estrutura e sem uso)
const { execFileSync } = require("child_process"), assert = require("assert"), fs = require("fs"), path = require("path"), zlib = require("zlib"), crypto = require("crypto");
const { ORIGEM, DESTINO, SAIDA } = process.env, py = path.resolve(__dirname, "../recuperar.py");
const sql = (db, q) => execFileSync("psql", [db, "-qAtX", "-v", "ON_ERROR_STOP=1"], { input: q, stdio: ["pipe", "pipe", "pipe"], maxBuffer: 5e8 }).toString().trim();
const o = (q) => sql(ORIGEM, q), u = () => crypto.randomUUID();
const E = (o(fs.readFileSync(path.join(__dirname, "dados_ficticios.sql"), "utf8")), o(`drop trigger if exists ceja_conta_autorizada on auth.users; select id from escolas`));
const ids = Object.fromEntries(["diretor", "coord_em", "coord_ef2", "ana", "bruno", "carla", "diego"].map((k) => [k, u()]));
o(Object.entries(ids).map(([k, v]) => `insert into auth.users(id,email) values('${v}','${k}@x.invalid'); insert into perfis(id,escola_id,nome,usuario,papeis,escopos) values('${v}','${E}','Pessoa ${k}','${k.replace("_", ".")}','{${k === "diretor" ? k : k.startsWith("coord") ? "coordenador" : "professor"}}','{${k === "coord_em" ? "EM" : k === "coord_ef2" ? "EF2" : ""}}');`).join("\n"));
o(`select teste_popular('${E}','${JSON.stringify(ids)}')`);
const fam = u();
o(`insert into auth.users(id) values('${fam}');
insert into familia_contas(user_id,escola_id,tipo,nome,usuario) values('${fam}','${E}','responsavel','Mãe d''Ávila "Teste" \\ ç','mae.teste');
insert into familia_vinculos(responsavel_id,aluno_id,escola_id) select '${fam}',id,'${E}' from alunos limit 1;
insert into recados(escola_id,autor_id,alvo,titulo,texto) values('${E}','${ids.diretor}','escola','Reunião',E'Linha 1\\nLinha 2 $c$ ''aspas''');
insert into familia_interacoes(escola_id,item_tipo,item_id,familia_id,tipo) select '${E}','recado',id,'${fam}','ciente' from recados;
insert into ocorrencias(escola_id,aluno_id,tipo,data,titulo,descricao,autor_id) select '${E}',id,'elogio','2027-03-03','Bom trabalho','Ajudou os colegas','${ids.ana}' from alunos limit 1;
insert into drive_pastas(escola_id,professor_id,url) values('${E}','${ids.ana}','https://drive.google.com/drive/folders/${"a".repeat(20)}');
update plataforma_config set valor='4000' where chave='backup_linhas_por_parte'; insert into plataforma_config(chave,valor) select 'backup_linhas_por_parte','4000' on conflict do nothing;`);
const copia = (tipo) => {
  const x = o(`select sec.backup_planejar('${E}','${tipo}')`), n = +o(`select total_partes from backup_execucoes where id='${x}'`), gz = [];
  for (let p = 1; p <= n; p++) {
    const d = JSON.parse(o(`select backup_dados('${x}',${p})`)), e = JSON.parse(o(`select to_jsonb(b) from backup_execucoes b where id='${x}'`));
    const cab = { formato: "ceja-os-backup", versao: 2, execucao: x, tipo, dia: e.dia, base: e.base_id, parte: p, de: n, incrementais: d.incrementais, contagens: d.contagens };
    gz.push(zlib.gzipSync(`${JSON.stringify(cab)}\n${JSON.stringify(d.segmentos)}\n`)); o(`select backup_parte_ok('${x}',${p},1,1,1)`);
  }
  return gz;
};
o("select sec.auditoria_selar(clock_timestamp()-interval '1 microsecond')");
const inicio = o("select clock_timestamp()"), cheia = copia("completa"); assert(cheia.length > 2, "deveria ter várias partes");
// o plano volta 10 minutos antes da completa; aqui a margem é descontada para a segunda cópia trazer só o que mudou de fato
o(`update backup_execucoes set criado_em='${inicio}'::timestamptz+interval '10 minutes'`);
o(`update notas set valor=case when valor=10 then 9 else 10 end where id in (select id from notas where valor is not null order by id limit 40);
delete from notas where id in (select id from notas order by id desc limit 5);
delete from aulas where id in (select id from aulas order by id limit 2);
update alunos set nome='Nome Corrigido' where id=(select id from alunos order by id limit 1);
delete from drive_pastas; insert into drive_pastas(escola_id,url) values('${E}','https://drive.google.com/drive/folders/${"b".repeat(20)}');`);
const marca = o("select clock_timestamp()"), dia = copia("alteracoes");
assert(dia.length < cheia.length, "a cópia do dia deveria ser menor");
const arq = path.join(SAIDA, "ensaio.json.gz"), saida = path.join(SAIDA, "ensaio.sql"), py3 = (a, ...x) => execFileSync("python3", [py, a, saida, ...x], { stdio: ["pipe", "pipe", "pipe"] }).toString();
const roda = () => execFileSync("psql", [DESTINO, "-qAtX", "-v", "ON_ERROR_STOP=1", "-f", saida], { stdio: ["ignore", "pipe", "pipe"] });
const falha = (re, f) => { let m = ""; try { f(); } catch (e) { m = String(e.stderr || e); } assert(re.test(m), `esperava ${re}: ${m.slice(0, 300) || "sucesso"}`); };
fs.writeFileSync(arq, Buffer.concat(cheia.slice(1).concat(dia))); falha(/incompleto/, () => py3(arq));
fs.writeFileSync(arq, Buffer.concat(dia)); falha(/cópia completa/, () => py3(arq));
fs.writeFileSync(arq, Buffer.concat(cheia.concat(dia))); py3(arq, "--ensaio"); roda(); assert.strictEqual(sql(DESTINO, "select count(*) from turmas"), "0", "ensaio não pode gravar");
const t0 = Date.now(); console.log(py3(arq).trim()); roda(); const seg = ((Date.now() - t0) / 1000).toFixed(1);
let total = 0;
for (const t of ["escolas", ...o("select unnest(sec.backup_tabelas())").split("\n")]) {
  const q = `select coalesce(json_agg(x order by x.id),'[]') from ${t} x ${t === "auditoria" ? `where criado_em < '${marca}'` : ""}`;
  const a = JSON.parse(o(q)), b = JSON.parse(sql(DESTINO, q)); assert.strictEqual(b.length, a.length, `diferença em ${t}`); // compara valores: 9.2500 = 9.25
  a.forEach((x, i) => assert.deepStrictEqual(b[i], x, `diferença em ${t}`)); total += a.length;
}
falha(/já existe/, roda);
// cópia manual, lida com as permissões da direção, também recria a escola inteira (só os modelos de aula, que são pessoais, ficam no automático)
const lista = eval(fs.readFileSync(path.resolve(__dirname, "../../docs/ceja-os/app.js"), "utf8").match(/const TABELAS_BACKUP = (\[[^\]]+\])/)[1]);
assert.deepStrictEqual(["escolas", ...o("select unnest(sec.backup_tabelas())").split("\n")].filter((t) => !lista.includes(t)), ["aula_modelos"]);
o(`insert into auth.sessions(id,user_id) values('${ids.diretor}','${ids.diretor}'); update perfis set deve_trocar_senha=false where id='${ids.diretor}'`);
const tabelas = Object.fromEntries(lista.map((t) => [t, JSON.parse(o(`select set_config('request.jwt.claims','{"sub":"${ids.diretor}","session_id":"${ids.diretor}","aal":"aal2"}',false) \\g /dev/null\nset role authenticated; select coalesce(json_agg(x order by id),'[]') from ${t} x`))]));
fs.writeFileSync(arq, JSON.stringify({ formato: "ceja-os-backup", versao: 1, contagens: Object.fromEntries(Object.entries(tabelas).map(([k, v]) => [k, v.length])), tabelas }));
// a auditoria restaurada continua batendo com o selo
const confere = (q) => JSON.parse(sql(DESTINO, `drop trigger if exists ceja_conta_autorizada on auth.users; insert into auth.users(id) values('${ids.diretor}') on conflict do nothing; insert into auth.sessions(id,user_id) values('${ids.diretor}','${ids.diretor}') on conflict do nothing; update perfis set deve_trocar_senha=false where id='${ids.diretor}'; ${q || ""} select set_config('request.jwt.claims','{"sub":"${ids.diretor}","session_id":"${ids.diretor}","aal":"aal2"}',false) \\g /dev/null\nset role authenticated; select auditoria_conferir(0,30)`));
let sel = confere(); assert(sel.violado === null && sel.conferidos === 1 && sel.linhas > 500, JSON.stringify(sel));
sel = confere("set session_replication_role=replica; update auditoria set depois=jsonb_set(depois,'{nome}','1') where id=(select min(id) from auditoria where tabela='alunos'); set session_replication_role=origin;"); assert(sel.violado, "a adulteração deveria aparecer");
sql(DESTINO, "set session_replication_role=replica; truncate escolas cascade"); py3(arq); roda();
for (const t of lista) { const n = `select count(*) from ${t}`; assert.strictEqual(sql(DESTINO, n), o(n), `cópia manual sem tudo de ${t}`); }
// depois de recuperado o sistema continua gravando: a numeração da auditoria segue de onde parou
sql(DESTINO, `insert into auth.users(id) select id from perfis on conflict do nothing; update alunos set nome='Depois da volta' where id=(select id from alunos limit 1)`);
console.log(`ok recuperação: ${total} linhas idênticas, em ${seg} s`);
