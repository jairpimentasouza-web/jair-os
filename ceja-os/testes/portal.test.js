// Painel inicial, Recados e Ocorrências: a resposta segue as regras por item, para cada tipo de conta, e cabe no limite do servidor com um ano de mensagens.
// Uso: PGURI=... node portal.test.js (banco descartável com a estrutura completa)
const { spawnSync } = require("child_process"), crypto = require("crypto"), assert = require("assert"), u = () => crypto.randomUUID();
const psql = (q) => { const r = spawnSync("psql", [process.env.PGURI, "-qAtX", "-v", "ON_ERROR_STOP=1"], { input: q, encoding: "utf8", maxBuffer: 1e8 }); return r.status ? { erro: r.stderr.replace(/^.*?ERROR:\s+/s, "").split("\n")[0] } : { ok: r.stdout.trim() }; };
const sql = (q) => { const r = psql(q); if (r.erro) throw new Error(`${r.erro} | ${q.slice(0, 200)}`); return r.ok; };
const quemE = (i, aal) => `select set_config('request.jwt.claims','${JSON.stringify(i ? { sub: i, session_id: i, aal } : {})}',false) \\g /dev/null\n`;
const como = (i, q, aal = "aal2") => psql(`${quemE(i, aal)}set role authenticated; set statement_timeout='8s'; select ${q}`);   // o servidor corta em 8 s
const pelaRegra = (i, q) => JSON.parse(sql(`${quemE(i, "aal2")}select ${q}`));
const J = (r) => { if (r.erro) throw new Error(r.erro); return JSON.parse(r.ok); };
const conta = (tipo, filtro) => `(select count(*) from familia_interacoes i where i.item_tipo='${tipo}' and i.item_id=x.id and ${filtro})`, LIDO = "i.tipo='ciente'", RESP = "i.tipo='resposta' and i.autor_escola is null";

const E = sql("drop trigger if exists ceja_conta_autorizada on auth.users; select id from escolas");
const pessoa = (nome, papeis, escopos = "", ativo = true) => { const i = u(); sql(`insert into auth.users(id) values('${i}'); insert into auth.sessions(id,user_id) values('${i}','${i}'); insert into perfis(id,escola_id,nome,usuario,papeis,escopos,ativo,deve_trocar_senha) values('${i}','${E}','${nome}','p${i.slice(0, 8)}','{${papeis}}','{${escopos}}',${ativo},false)`); return i; };
const dir = pessoa("Direção Teste", "diretor"), medio = pessoa("Coordena Médio", "coordenador", "EM"), fund = pessoa("Coordena Fundamental", "coordenador", "EF2"), dois = pessoa("Coordena os Dois", "coordenador", "EM,EF2"), misto = pessoa("Coordena e Leciona", "professor,coordenador", "EM");
const ana = pessoa("Ana Professora", "professor"), beto = pessoa("Beto Professor", "professor"), sai = pessoa("Saiu da Escola", "professor", "", false), equipe = { dir, medio, fund, dois, misto, ana, beto };

// Escola sorteada (sempre igual): irmãos, transferidos, contas desativadas, maiores de idade sem autorização, recados para todos os destinos e conversas com a última palavra de cada lado
const povoar = (turmas, porTurma, gerais, daTurma, individuais, ocorrencias, pResposta) => sql(`set session_replication_role=replica; select setseed(0.27) \\g /dev/null
delete from familia_interacoes; delete from recados; delete from ocorrencias; delete from familia_vinculos; delete from familia_contas; delete from matriculas; delete from turmas where ano=2027; delete from alunos;
insert into turmas(escola_id,ano,codigo,serie,segmento) select '${E}',2027,'T'||lpad(i::text,2,'0'),'série',case when i%2=0 then 'EM' else 'EF2' end from generate_series(1,${turmas}) i;
insert into alunos(escola_id,nome,matricula,nascimento) select '${E}','Estudante '||i,'P'||i,case when i%9=0 then null when i%7=0 then date '2005-03-01' else date '2011-03-01' end from generate_series(1,${turmas * porTurma}) i;
create temp table al as select id,(substr(matricula,2))::int n from alunos; create temp table tu as select id,(substr(codigo,2))::int n from turmas where ano=2027; create temp table eq as select id,row_number() over (order by nome) n from perfis where nome ~ '(Teste|Coordena|Professor|Saiu)' and id in ('${[...Object.values(equipe), sai].join("','")}');
insert into matriculas(escola_id,aluno_id,turma_id,numero,inicio,status) select '${E}',al.id,tu.id,al.n,'2027-02-11',case when al.n%8=0 then 'transferida' else 'ativa' end from al join tu on tu.n=1+(al.n-1)/${porTurma};
insert into matriculas(escola_id,aluno_id,turma_id,numero,inicio,status) select '${E}',al.id,tu.id,5000+al.n,'2027-03-11','ativa' from al join tu on tu.n=1+al.n%${turmas} where al.n%16=0 on conflict do nothing;
create temp table co as select gen_random_uuid() id,k,al.id aluno,al.n from al,(values('e'),('r')) v(k) where (al.n+length(k))%5<>0;
insert into auth.users(id) select id from co;
insert into familia_contas(user_id,escola_id,aluno_id,tipo,nome,usuario,ativo,deve_trocar_senha) select id,'${E}',case when k='e' then aluno end,case when k='e' then 'estudante' else 'responsavel' end,'Conta '||k||n,'c'||k||n,n%11<>0,false from co;
insert into familia_vinculos(responsavel_id,aluno_id,escola_id,autorizado_maior) select co.id,al.id,'${E}',al.n%3=0 from co join al on al.n=co.n or (co.n%6=0 and al.n=co.n+1) where co.k='r' on conflict do nothing;
insert into recados(escola_id,autor_id,alvo,turma_id,aluno_id,titulo,texto,criado_em) select '${E}',(select id from eq where eq.n=1+i%(select count(*) from eq)),a.v,case a.v when 'turma' then (select id from tu where tu.n=1+i%${turmas}) end,case a.v when 'aluno' then (select id from al where al.n=1+(i*7)%${turmas * porTurma}) end,'Recado '||i,'Texto',timestamptz '2027-12-01'-(i/2)*interval '3 hours'
  from generate_series(1,${gerais + daTurma + individuais}) i, lateral (select case when i%${gerais + daTurma + individuais}<${gerais} then 'escola' when i%${gerais + daTurma + individuais}<${gerais + daTurma} then 'turma' else 'aluno' end v) a;
insert into ocorrencias(escola_id,aluno_id,turma_id,autor_id,tipo,titulo,descricao,status,data) select '${E}',al.id,(select m.turma_id from matriculas m where m.aluno_id=al.id order by m.numero limit 1),(select id from eq where eq.n=1+i%(select count(*) from eq)),'disciplinar','Ocorrência '||i,'Texto qualquer',(array['aguardando','liberada','arquivada'])[1+i%3],date '2027-11-01'-i%90 from generate_series(1,${ocorrencias}) i join al on al.n=1+(i*5)%${turmas * porTurma};
create temp table pub as select 'recado' t,r.id,c from recados r, lateral sec.destinatarios_recado(r) c union all select 'ocorrencia',o.id,c from ocorrencias o, lateral sec.contas_do_aluno(o.aluno_id) c;
insert into familia_interacoes(escola_id,item_tipo,item_id,familia_id,tipo) select '${E}',t,id,c,'ciente' from pub where random()<.7;
insert into familia_interacoes(escola_id,item_tipo,item_id,familia_id,tipo,texto,autor_escola) select '${E}',t,id,c,'resposta','Mensagem '||k,case when k=2 then (select id from eq where n=1) end from (select pub.*,random() sorte from pub) p,generate_series(1,3) k where sorte<${pResposta}/k order by id,c,k;
set session_replication_role=origin; analyze; select count(*) from familia_interacoes where tipo='resposta'`);

// 1) Mesma resposta das regras por item, conta por conta
povoar(6, 20, 8, 20, 20, 60, 0.25); const visto = {};
for (const [n, i] of Object.entries(equipe)) {
  const rec = J(como(i, "escola_recados()")), esperado = pelaRegra(i, `coalesce(jsonb_agg(jsonb_build_object('id',x.id,'meu',x.autor_id='${i}','familias',(select count(*) from sec.destinatarios_recado(x)),'cientes',${conta("recado", LIDO)},'respostas',${conta("recado", RESP)}) order by x.criado_em desc,x.id),'[]') from (select * from recados r where sec.escola_ve_recado(r) order by r.criado_em desc,r.id limit 200) x`);
  assert.deepStrictEqual(rec.map(({ id, meu, familias, cientes, respostas }) => ({ id, meu, familias, cientes, respostas })), esperado.map(({ id, meu, familias, cientes, respostas }) => ({ id, meu, familias, cientes, respostas })), `recados: ${n}`);
  for (const s of [null, "aguardando", "liberada"]) {
    const oc = J(como(i, `escola_ocorrencias(${s ? `'${s}'` : "null"})`)), regra = pelaRegra(i, `coalesce(jsonb_agg(jsonb_build_object('id',x.id,'pode',sec.gestor_do_aluno(x.aluno_id),'familias',(select count(*) from sec.contas_do_aluno(x.aluno_id)),'cientes',${conta("ocorrencia", LIDO)},'respostas',${conta("ocorrencia", RESP)}) order by x.status='aguardando' desc,x.data desc,x.criado_em desc,x.id),'[]') from ocorrencias x where (x.autor_id='${i}' or sec.gestor_do_aluno(x.aluno_id)) and ${s ? `x.status='${s}'` : "true"}`);
    assert.deepStrictEqual(oc.map((x) => [x.id, x.pode_revisar, x.familias, x.cientes, x.respostas]), regra.map((x) => [x.id, x.pode, x.familias, x.cientes, x.respostas]), `ocorrências ${s}: ${n}`); if (!s) visto[n] = [rec.length, oc.length];
  }
  const pend = J(como(i, "escola_pendencias_portal()")); visto[n].push(pend.ocorrencias_aguardando, pend.mensagens_sem_resposta);
  assert.deepStrictEqual(pend, pelaRegra(i, `jsonb_build_object('ocorrencias_aguardando',(select count(*) from ocorrencias o where o.status='aguardando' and sec.gestor_do_aluno(o.aluno_id)),'mensagens_sem_resposta',(select count(*) from (select distinct on (item_tipo,item_id,familia_id) * from familia_interacoes where tipo='resposta' order by item_tipo,item_id,familia_id,id desc) m where m.autor_escola is null and sec.escola_pode_responder(m.item_tipo,m.item_id)))`), `pendências: ${n}`);
}
for (const k of [0, 1, 3]) assert(visto.dir[k] > visto.medio[k] && visto.medio[k] > visto.ana[k] && visto.ana[k] > 0, "o sorteio precisa separar direção, coordenação e professor: " + JSON.stringify(visto)); assert.deepStrictEqual(visto.dois, visto.dir); assert.strictEqual(visto.ana[2], 0);

// 2) Quem não pode entrar continua de fora
for (const [i, aal] of [[dir, "aal1"], [medio, "aal1"], [sai, "aal2"], [null, "aal1"], [sql("select user_id from familia_contas where ativo limit 1"), "aal1"]]) {
  for (const q of ["escola_recados()", "escola_ocorrencias(null)"]) assert(/SEM_PERMISSAO/.test(como(i, q, aal).erro || ""), q); assert.deepStrictEqual(J(como(i, "escola_pendencias_portal()", aal)), { ocorrencias_aguardando: 0, mensagens_sem_resposta: 0 }); }

// 3) Um ano de uso: 1.050 estudantes e dezenas de milhares de mensagens, cada tela com folga no limite de 8 s
const mensagens = +povoar(30, 35, 80, 500, 600, 500, 0.12); assert(mensagens > 25000, String(mensagens)); let pior = 0;
for (const [n, i] of Object.entries({ dir, medio, ana })) for (const q of ["escola_pendencias_portal()", "escola_recados()", "escola_ocorrencias(null)"]) { const t = Date.now(), r = como(i, q); assert(!r.erro, `${q} para ${n}: ${r.erro}`); const d = Date.now() - t; pior = Math.max(pior, d); assert(d < 3000, `${q} para ${n} levou ${d} ms`); if (q === "escola_recados()") assert.strictEqual(J(r).length, 200); }
console.log(`ok portal: regras iguais para ${Object.keys(equipe).length} contas; com ${mensagens} mensagens, a tela mais lenta levou ${(pior / 1000).toFixed(1)} s`);
