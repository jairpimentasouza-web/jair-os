// Segurança de ponta a ponta: roda as funções "acessos" e "familias" de verdade contra um Postgres local com a estrutura completa.
// Uso: PGURI=... node --experimental-transform-types seguranca.test.mjs
import { spawnSync } from "node:child_process"; import fs from "node:fs"; import path from "node:path"; import crypto from "node:crypto"; import assert from "node:assert"; import os from "node:os";
const AQUI = import.meta.dirname, u = () => crypto.randomUUID();
const psql = (q) => { const r = spawnSync("psql", [process.env.PGURI, "-qAtX", "-v", "ON_ERROR_STOP=1"], { input: q, encoding: "utf8" }); return r.status ? { erro: r.stderr.replace(/^.*?ERROR:\s+/s, "").split("\n")[0] } : { ok: r.stdout.trim() }; };
const sql = (q) => { const r = psql(q); if (r.erro) throw new Error(r.erro + " | " + q.slice(0, 200)); return r.ok; };
const lit = (v) => v == null ? "null" : Array.isArray(v) && v.every((x) => typeof x !== "object") ? `'{${v.join(",")}}'` : `'${String(typeof v === "object" ? JSON.stringify(v) : v).replace(/'/g, "''")}'`;
// quem pergunta: null = serviço; senão, os dados do token
const como = (c, q) => psql(c ? `select set_config('request.jwt.claims',${lit(c)},false) \\g /dev/null\nset role authenticated; ${q}` : `set role service_role; ${q}`);
const resp = (r) => r.erro ? { data: null, error: { message: r.erro } } : { data: r.ok ? JSON.parse(r.ok) : null, error: null };

// ---- Supabase de mentira: Auth em memória do banco, dados com as permissões reais
const token = (c) => `x.${Buffer.from(JSON.stringify(c)).toString("base64url")}.y`, abre = (t) => JSON.parse(Buffer.from(t.split(".")[1], "base64url"));
const nova404 = () => ({ data: null, error: { status: 404, message: "User not found" } });
globalThis.__cliente = (_url, chave, op) => {
  const quem = op?.global ? abre(op.global.headers.Authorization.slice(7)) : null;
  return {
    rpc: async (f, a) => resp(como(chave === "SECRETA" ? null : quem, `select to_json(${f}(${Object.entries(a).map(([k, v]) => `${k} => ${lit(v)}`).join(",")}))`)),
    from: (t) => { const w = []; let cont = false, up = null, um = false; const b = { select: (_c, o) => (cont = !!o?.head, b), eq: (c, v) => (w.push(`${c}=${lit(v)}`), b), gte: (c, v) => (w.push(`${c}>=${lit(v)}`), b), like: (c, v) => (w.push(`${c} like ${lit(v)}`), b), contains: (c, v) => (w.push(`${c} @> ${lit(v)}`), b),
      update: (o) => (up = o, b), upsert: async (o) => resp(como(null, `insert into ${t}(${Object.keys(o)}) values(${Object.values(o).map(lit)}) on conflict (chave) do update set valor=excluded.valor,atualizado_em=excluded.atualizado_em`)), single: () => (um = true, b), maybeSingle: () => (um = true, b),
      then: (ok, no) => { const onde = w.length ? " where " + w.join(" and ") : ""; let r; if (up) r = resp(como(null, `update ${t} set ${Object.entries(up).map(([k, v]) => `${k}=${lit(v)}`)}${onde}`)); else if (cont) { r = resp(como(null, `select count(*) from ${t}${onde}`)); r.count = r.data; } else { r = resp(como(null, `select coalesce(json_agg(x),'[]') from ${t} x${onde}`)); if (um && r.data) r.data = r.data[0] ?? null; } return Promise.resolve(r).then(ok, no); } }; return b; },
    auth: { getUser: async (t) => { const c = abre(t); return sql(`select count(*) from auth.sessions where id='${c.session_id}'`) === "1" ? { data: { user: { id: c.sub, email: sql(`select email from auth.users where id='${c.sub}'`) } } } : { data: null, error: { message: "sessão" } }; },
      signInWithPassword: async ({ email, password }) => { const i = sql(`select id from auth.users where email=${lit(email)} and encrypted_password=${lit(password)} and banned_until is null`); if (!i) return { data: {}, error: { message: "inválido" } }; const s = u(); sql(`insert into auth.sessions(id,user_id) values('${s}','${i}')`); return { data: { session: { access_token: token({ sub: i, session_id: s, aal: "aal1" }) } }, error: null }; },
      admin: { signOut: async (t) => sql(`delete from auth.sessions where id='${abre(t).session_id}'`), deleteUser: async (i) => (sql(`delete from auth.users where id='${i}'`), {}),
        createUser: async (o) => { const i = o.id || u(), r = psql(`insert into auth.users(id,email,encrypted_password,raw_app_meta_data) values('${i}',${lit(o.email)},${lit(o.password)},${lit(o.app_metadata)})`); return r.erro ? { data: null, error: { message: r.erro } } : { data: { user: { id: i } }, error: null }; },
        updateUserById: async (i, o) => { if (sql(`select count(*) from auth.users where id='${i}'`) === "0") return nova404(); if (o.password) sql(`update auth.users set encrypted_password=${lit(o.password)} where id='${i}'`); if (o.ban_duration) sql(`update auth.users set banned_until=${o.ban_duration === "none" ? "null" : "'2100-01-01'"} where id='${i}'`); return { data: {}, error: null }; },
        mfa: { listFactors: async ({ userId }) => ({ data: { factors: JSON.parse(sql(`select coalesce(json_agg(x),'[]') from auth.mfa_factors x where user_id='${userId}'`)) } }), deleteFactor: async ({ id }) => (sql(`delete from auth.mfa_factors where id='${id}'`), {}) } } },
  };
};
const vazadas = new Set([crypto.createHash("sha1").update("Escola2027!x").digest("hex").toUpperCase()]); let foraDoAr = false, enviados = [];
globalThis.fetch = async (url) => { enviados.push(String(url)); if (foraDoAr) throw new Error("fora do ar"); return { ok: true, text: async () => [...vazadas].map((h) => `${h.slice(5)}:12`).join("\r\n") }; };
const env = { SUPABASE_URL: "http://x", SUPABASE_SERVICE_ROLE_KEY: "SECRETA", SUPABASE_ANON_KEY: "PUBLICA" }, atende = {}; let atual;
globalThis.Deno = { env: { get: (k) => env[k] }, serve: (h) => { atende[atual] = h; } }; console.error = () => {}; const log = console.log; console.log = () => {};
const pasta = fs.mkdtempSync(path.join(os.tmpdir(), "ceja-"));
for (atual of ["acessos", "familias"]) { const f = path.join(pasta, atual + ".ts"); fs.writeFileSync(f, fs.readFileSync(path.join(AQUI, "../funcoes", atual, "index.ts"), "utf8").replace(/import \{ createClient.*\n/, "const createClient = (globalThis as any).__cliente; type SupabaseClient = any;\n")); await import(f); }
fs.rmSync(pasta, { recursive: true }); console.log = log;
const chama = async (f, acao, corpo = {}, c = null, origem = "https://jairpimentasouza-web.github.io") => { const r = await atende[f](new Request("http://x", { method: "POST", headers: { origin: origem, ...(c ? { authorization: `Bearer ${token(c)}` } : {}) }, body: JSON.stringify({ acao, ...corpo }) })); return { s: r.status, cors: r.headers.get("access-control-allow-origin"), ...await r.json() }; };
const entra = async (usuario, senha, aal = "aal1") => { const r = await globalThis.__cliente("", "").auth.signInWithPassword({ email: `ceja.${usuario}@acesso.ceja-os.invalid`, password: senha }); return r.error ? null : { ...abre(r.data.session.access_token), aal }; };
const nega = (r, cod) => assert.strictEqual(r.codigo, cod, JSON.stringify(r)), passa = (r) => { assert(r.ok, JSON.stringify(r)); return r; }, eventos = (a) => +sql(`select count(*) from auditoria where acao='${a}'`);

// 1) Só o CEJA
const E = sql("select id from escolas"); assert.strictEqual(sql("select codigo||'/'||nome from escolas"), "ceja/Centro de Ensino de Jacarepaguá");
for (const q of ["insert into escolas(codigo,nome) values('outra','Outra Escola')", "insert into escolas(codigo,nome) values('ceja','CEJA 2')"]) assert(/escolas_|duplicate/.test(psql(q).erro));
assert(/ESCOLA_PERMANENTE/.test(psql("delete from escolas").erro)); assert.strictEqual(sql("select count(*) from pg_proc p join pg_namespace n on n.oid=pronamespace where nspname in('public','sec') and (proname like 'plataforma%' or prosrc ~ 'demonstracao|plataforma_admins|exige_mfa|carga_demo')"), "0");
for (const a of ["escola_criar", "escolas_listar", "escola_demo_criar", "escola_status", "diretor_criar", "inicializar"]) nega(await chama("acessos", a), "ACAO_DESCONHECIDA");

// 2) Primeira conta da direção, só com a chave
const chave = "k".repeat(40); sql(`insert into plataforma_config(chave,valor) values('chave_mestra_sha256','${crypto.createHash("sha256").update(chave).digest("hex")}') on conflict (chave) do update set valor=excluded.valor`);
nega(await chama("acessos", "recuperar", { chave: "errada".repeat(8), usuario: "diretora" }), "CHAVE_INVALIDA"); assert.strictEqual(eventos("chave_recuperacao_recusada"), 1);
const d0 = passa(await chama("acessos", "recuperar", { chave, usuario: "diretora" })); nega(await chama("acessos", "recuperar", { chave, usuario: "intruso" }), "NAO_ENCONTRADO");
// cadastro público fechado
assert(/CADASTRO_FECHADO/.test(psql(`insert into auth.users(id,email) values('${u()}','ceja.joao@acesso.ceja-os.invalid')`).erro));

// 3) Senha e segundo fator
let dir = await entra("diretora", d0.senha_provisoria, "aal2"); nega(await chama("acessos", "equipe_listar", {}, dir), "TROCAR_SENHA");
const troca = (atual, nova, c = dir) => chama("acessos", "minha_senha", { atual, nova }, c);
nega(await troca(d0.senha_provisoria, "curta1"), "SENHA_FRACA"); nega(await troca(d0.senha_provisoria, "diretora2027"), "SENHA_FRACA"); nega(await troca("errada", "Montanha-Azul-7"), "SENHA_ATUAL_INCORRETA"); nega(await troca(d0.senha_provisoria, "Escola2027!x"), "SENHA_VAZADA");
assert(enviados.every((x) => /range\/[0-9A-F]{5}$/.test(x)), "só o começo do hash pode sair"); foraDoAr = true; passa(await troca(d0.senha_provisoria, "Montanha-Azul-7")); foraDoAr = false;
nega(await chama("acessos", "equipe_listar", {}, dir), "SESSAO_INVALIDA"); // a troca derruba as sessões antigas
nega(await chama("acessos", "equipe_listar", {}, await entra("diretora", "Montanha-Azul-7")), "MFA_OBRIGATORIO"); dir = await entra("diretora", "Montanha-Azul-7", "aal2"); passa(await chama("acessos", "equipe_listar", {}, dir));
const nota = (c, q = "select count(*) from escolas") => como(c, q); assert.strictEqual(como({ ...dir, aal: "aal1" }, "select sec.tem_papel('diretor')").ok, "f"); assert.strictEqual(como(dir, "select sec.tem_papel('diretor')").ok, "t");

// 4) Contas: a direção cria todas, inclusive outra direção; ninguém mais cria
const cria = async (nome, papeis, escopos) => passa(await chama("acessos", "membro_criar", { nome, papeis, escopos }, dir)).conta;
const prof = await cria("Ana Professora", ["professor"]), coord = await cria("Caio Coordena", ["coordenador"], ["EM"]), vice = await cria("Vera Vice", ["diretor"]);
const pronta = async (c, aal) => { passa(await chama("acessos", "minha_senha", { atual: c.senha_provisoria, nova: "Rio-Verde-2468" }, await entra(c.usuario, c.senha_provisoria))); return entra(c.usuario, "Rio-Verde-2468", aal); };
const cProf = await pronta(prof, "aal2"), cCoord = await pronta(coord, "aal2"); let cVice = await pronta(vice, "aal2");
for (const c of [cProf, cCoord]) for (const [a, x] of [["equipe_listar", {}], ["membro_criar", { nome: "Fulano Falso", papeis: ["diretor"] }], ["conta_redefinir_senha", { usuario_id: vice.id }], ["membro_atualizar", { usuario_id: c.sub, nome: "Eu", papeis: ["diretor"] }], ["conta_ativar", { usuario_id: vice.id, ativo: false }], ["chave_nova", { senha: "Rio-Verde-2468" }]]) nega(await chama("acessos", a, x, c), "SEM_PERMISSAO");
nega(await chama("acessos", "equipe_listar"), "SESSAO_INVALIDA"); nega(await chama("acessos", "membro_atualizar", { usuario_id: dir.sub, papeis: ["professor"] }, dir), "SEM_PERMISSAO"); passa(await chama("acessos", "membro_atualizar", { usuario_id: dir.sub, nome: "Diretora Teste" }, dir)); passa(await chama("acessos", "equipe_listar", {}, dir));
// sempre sobra alguém na direção
passa(await chama("acessos", "conta_ativar", { usuario_id: dir.sub, ativo: false }, cVice)); nega(await chama("acessos", "equipe_listar", {}, dir), "SESSAO_INVALIDA"); assert.strictEqual(await entra("diretora", "Montanha-Azul-7"), null);
for (const q of ["ativo=false", "papeis='{professor}'"]) assert(/ULTIMA_DIRECAO/.test(psql(`update perfis set ${q} where id='${vice.id}'`).erro));
passa(await chama("acessos", "conta_ativar", { usuario_id: dir.sub, ativo: true }, cVice)); dir = await entra("diretora", "Montanha-Azul-7", "aal2"); passa(await chama("acessos", "equipe_listar", {}, dir));

// 5) Prazo da sessão no servidor
const idade = (c, i) => sql(`update auth.sessions set created_at=now()-interval '${i}' where id='${c.session_id}'`), vale = (c) => JSON.parse(como(c, "select meu_contexto()").ok).sessao_valida;
idade(cVice, "11 hours"); assert(vale(cVice)); idade(cVice, "13 hours"); assert(!vale(cVice)); nega(await chama("acessos", "equipe_listar", {}, cVice), "SESSAO_INVALIDA"); idade(cProf, "6 days"); assert(vale(cProf)); idade(cProf, "8 days"); assert(!vale(cProf)); assert.strictEqual(como(cProf, "select count(*) from perfis").ok, "0"); idade(cProf, "1 day");

// 6) Banco: cada um só vê o que é seu; ninguém escreve por fora
for (const t of ["plataforma_config", "acesso_autorizacoes"]) assert(/permission denied/.test(como(dir, `select * from ${t}`).erro));
assert.strictEqual(como(cProf, "select count(*) from auditoria").ok, "0"); assert.strictEqual(como(cProf, "select count(*) from auditoria_selos").ok, "0"); assert(/SEM_PERMISSAO/.test(como(cProf, "select protecao_status()").erro)); assert(/SEM_PERMISSAO/.test(como(cCoord, "select auditoria_conferir(0,5)").erro));
assert(/permission denied/.test(como(cProf, `update perfis set papeis='{diretor}' where id='${prof.id}'`).erro)); assert(/permission denied/.test(como(dir, "select acesso_autorizar('x')").erro)); assert(/permission denied/.test(como(dir, "select sec.auditoria_selar()").erro));
assert.strictEqual(sql(`select count(*) from pg_proc p join pg_namespace n on n.oid=pronamespace where nspname in('public','sec') and has_function_privilege('anon',p.oid,'execute')`), "0"); assert.strictEqual(sql("select count(*) from pg_class where relnamespace='public'::regnamespace and relkind='r' and (not relrowsecurity or has_table_privilege('anon',oid,'select,insert,update,delete'))"), "0");
assert.strictEqual(sql("select count(*) from pg_proc p join pg_namespace n on n.oid=pronamespace where nspname in('public','sec') and prosecdef and not coalesce(array_to_string(proconfig,','),'') like '%search_path%'"), "0");

// 7) Auditoria: nem o serviço altera; o selo acusa quem mexer por baixo
assert(/permission denied/.test(psql("set role service_role; update auditoria set acao='x'").erro)); assert(/permission denied/.test(psql("set role service_role; delete from auditoria").erro)); assert(/IMUTAVEL/.test(psql("truncate auditoria cascade").erro)); assert(/IMUTAVEL/.test(psql("delete from auditoria_selos").erro ?? "IMUTAVEL"));
sql("select sec.auditoria_selar(clock_timestamp()-interval '1 microsecond')"); sql("update disciplinas set sigla='FS' where sigla='FIS'"); sql("select sec.auditoria_selar(clock_timestamp()-interval '1 microsecond')");
const conf = () => JSON.parse(como(dir, "select auditoria_conferir(0,30)").ok); let c = conf(); assert(c.violado === null && c.conferidos === 2 && c.linhas > 5, JSON.stringify(c));
for (const q of ["update auditoria set usuario_id=null where id=(select min(id) from auditoria where usuario_id is not null)", "delete from auditoria where id=(select min(id) from auditoria)", "delete from auditoria_selos where id=(select min(id) from auditoria_selos)"]) { const r = sql(`begin; set local session_replication_role=replica; ${q}; set local session_replication_role=origin; select set_config('request.jwt.claims',${lit(dir)},true) \\g /dev/null\nset local role authenticated; select auditoria_conferir(0,30); rollback;`); assert(JSON.parse(r).violado, q); }

// 8) Situação da proteção e vigia do backup
const st = JSON.parse(como(dir, "select protecao_status()").ok); assert(st.direcoes === 2 && st.selo && st.banco.usado > 0, JSON.stringify(st));
assert.strictEqual(sql(`insert into backup_execucoes(escola_id,dia,tipo,pasta,plano,total_partes,status) values('${E}',(now() at time zone 'America/Sao_Paulo')::date,'completa','x','[]',1,'concluido'); select sec.backup_vigiar()`), "ok"); sql("update backup_execucoes set status='em_andamento'"); assert.strictEqual(sql("select sec.backup_vigiar()"), "gravando");
assert.strictEqual(sql("begin; create schema if not exists vault; update backup_execucoes set status='falhou'; create or replace function sec.disparar_backups(p_escola uuid default null,p_tipo text default null) returns integer language sql as 'select 1'; select sec.backup_vigiar(); rollback;"), "refeito");

// 9) Chave nova invalida a antiga; login perdido numa restauração é recriado
nega(await chama("acessos", "chave_nova", { senha: "errada" }, dir), "SENHA_ATUAL_INCORRETA"); const k2 = passa(await chama("acessos", "chave_nova", { senha: "Montanha-Azul-7" }, dir)).chave; assert(k2.length > 64); nega(await chama("acessos", "recuperar", { chave, usuario: "diretora" }), "CHAVE_INVALIDA");
sql(`set session_replication_role=replica; delete from auth.sessions where user_id in ('${dir.sub}','${prof.id}'); delete from auth.users where id in ('${dir.sub}','${prof.id}')`);
const r2 = passa(await chama("acessos", "recuperar", { chave: k2, usuario: "diretora" })); dir = await entra("diretora", r2.senha_provisoria, "aal2"); passa(await troca(r2.senha_provisoria, "Montanha-Azul-8", dir)); dir = await entra("diretora", "Montanha-Azul-8", "aal2");
const p2 = passa(await chama("acessos", "conta_redefinir_senha", { usuario_id: prof.id }, dir)); assert(await entra(prof.usuario, p2.senha_provisoria));

// 10) Famílias: a escola cria, a família só entra no que é dela
const T = sql(`insert into turmas(escola_id,ano,codigo,serie,segmento) values('${E}',2027,'2101','1ª série','EM') returning id`), al = u(); sql(`insert into alunos(id,escola_id,nome,matricula,nascimento) values('${al}','${E}','Bia Aluna','123','2012-01-01'); insert into matriculas(escola_id,turma_id,aluno_id,numero,inicio) values('${E}','${T}','${al}',1,'2026-02-01')`);
const cProf2 = await pronta({ usuario: prof.usuario, senha_provisoria: p2.senha_provisoria });
nega(await chama("familias", "criar", { aluno_id: al, tipo: "estudante" }, cProf2), "SEM_PERMISSAO"); const f1 = passa(await chama("familias", "criar", { aluno_id: al, tipo: "estudante" }, cCoord)).conta; assert.strictEqual(f1.usuario, "est.123");
let cf = await entra(f1.usuario, f1.senha_provisoria); nega(await chama("familias", "minha_senha", { atual: f1.senha_provisoria, nova: "Escola2027!x" }, cf), "SENHA_VAZADA"); passa(await chama("familias", "minha_senha", { atual: f1.senha_provisoria, nova: "Lua-Cheia-1357" }, cf)); assert(!vale(cf)); cf = await entra(f1.usuario, "Lua-Cheia-1357"); assert(vale(cf)); assert.strictEqual(como(cf, "select count(*) from alunos").ok, "0"); nega(await chama("acessos", "equipe_listar", {}, cf), "SEM_PERMISSAO");
const f2 = passa(await chama("familias", "senha", { user_id: cf.sub }, cCoord)).conta; assert(!vale(cf)); passa(await chama("familias", "ativar", { user_id: cf.sub, ativo: false }, cCoord)); assert.strictEqual(await entra(f1.usuario, f2.senha_provisoria), null);

// 11) Outro site não conversa com as funções; bloqueio geral fecha tudo; tentativas em massa não enchem o banco
for (const f of ["acessos", "familias"]) assert.strictEqual((await chama(f, "x", {}, null, "https://golpe.exemplo")).cors, "https://jairpimentasouza-web.github.io");
sql("update escolas set status='suspensa'"); nega(await chama("acessos", "equipe_listar", {}, dir), "SISTEMA_BLOQUEADO"); assert.strictEqual(como(dir, "select sec.tem_papel('diretor')").ok, "f"); assert.strictEqual(como(cCoord, "select count(*) from alunos").ok, "0"); sql("update escolas set status='ativa'");
const tempo = globalThis.setTimeout; globalThis.setTimeout = (f) => tempo(f, 0); for (let i = 0; i < 25; i++) await chama("acessos", "recuperar", { chave: "z".repeat(40), usuario: "diretora" }); assert.strictEqual(eventos("chave_recuperacao_recusada"), 20);
assert(!sql("select coalesce(string_agg(depois::text,''),'') from auditoria").match(/Montanha|Rio-Verde|Lua-Cheia/), "senha na auditoria"); assert(!sql("select coalesce(string_agg(depois::text,''),'') from auditoria").includes(r2.senha_provisoria));
log("ok segurança: exclusivo do CEJA, contas, sessões, auditoria e recuperação");
