// Telas de acesso e segurança, com a estrutura completa e permissões de verdade. Uso: REAL=1 PGURI=... SAIDA=pasta node seguranca.telas.test.js
const { spawnSync } = require("child_process"), crypto = require("crypto"), assert = require("assert");
const bruto = (q) => { const r = spawnSync("psql", [process.env.PGURI, "-qAtX", "-v", "ON_ERROR_STOP=1"], { input: q, encoding: "utf8" }); if (r.status) throw new Error(r.stderr); return r.stdout.trim(); };
(async () => {
  const E = bruto("drop trigger if exists ceja_conta_autorizada on auth.users; select id from escolas"), pedidos = [];
  const pessoa = (nome, usuario, papeis, escopos = "") => { const i = crypto.randomUUID(); bruto(`insert into auth.users(id) values('${i}'); insert into auth.sessions(id,user_id) values('${i}','${i}'); insert into perfis(id,escola_id,nome,usuario,papeis,escopos,deve_trocar_senha) values('${i}','${E}','${nome}','${usuario}','{${papeis}}','{${escopos}}',false)`); return i; };
  const dir = pessoa("Direção Teste", "direcao", "diretor"), prof = pessoa("Ana Professora", "ana", "professor");
  bruto(`insert into auth.mfa_factors values('${crypto.randomUUID()}','${dir}','verified'); insert into plataforma_config(chave,valor) values('limite_banco_bytes','500000000'),('limite_arquivos_bytes','1000000000'),('limite_trafego_bytes','5000000000'),('plano_supabase','gratuito') on conflict do nothing`);
  const h = { "access-control-allow-origin": "*", "access-control-allow-headers": "*", "content-type": "application/json" };
  const { abre, foto, fim, erros } = await require("./apoio.js")((p) => p.route("**/functions/v1/acessos", (r) => {
    if (r.request().method() === "OPTIONS") return r.fulfill({ status: 204, headers: h });
    const c = r.request().postDataJSON(); pedidos.push(c);
    const o = { equipe_listar: () => ({ equipe: JSON.parse(bruto(`select acesso_equipe('${E}')`)) }), membro_criar: () => ({ conta: { nome: c.nome, usuario: "vera.vice", senha_provisoria: "Abcd-Efgh-1234" } }), chave_nova: () => ({ chave: "nova-chave" }), usuario_sugerir: () => ({ usuario: "vera.vice" }), recuperar: () => ({ usuario: c.usuario, senha_provisoria: "Wxyz-1234-Abcd" }), membro_atualizar: () => ({}) }[c.acao];
    return r.fulfill({ status: 200, headers: h, body: JSON.stringify({ ok: true, ...o() }) });
  }));
  const some = async (p) => { const t = await p.textContent("#app"); assert(!/código da escola|plataforma|demonstra|escolas/i.test(t), t.match(/.{40}(código da escola|plataforma|demonstra|escolas).{40}/i)?.[0]); return t; };
  // entrar: só usuário e senha
  let p = await abre(null, ""); await some(p); assert.strictEqual(await p.locator("input:not([type=checkbox])").count(), 2); await foto(p, "s1-entrar");
  await p.fill("#f-usuario", "Ana"); await p.fill("#f-senha", "x"); await p.click("button[type=submit]"); await p.waitForSelector("text=Usuário ou senha incorretos."); assert.strictEqual(await p.evaluate(() => window.__login.email), "ceja.ana@acesso.ceja-os.invalid");
  p = await abre(null, "recuperar"); await some(p); await p.fill("#r-chave", "k"); await p.fill("#r-usuario", "Direcao"); await p.click("button[type=submit]"); await p.waitForSelector("text=Wxyz-1234-Abcd"); assert.deepStrictEqual(pedidos.pop(), { acao: "recuperar", chave: "k", usuario: "direcao" });
  // direção
  p = await abre(dir, "painel"); await p.waitForSelector("text=Proteção dos dados"); await some(p);
  p = await abre(dir, "seguranca"); let t = await some(p); for (const m of ["Só uma conta da direção", "nenhum backup automático", "Uso do plano", "Chave de recuperação", "primeiro selo sai"]) assert(t.includes(m), m); await foto(p, "s2-seguranca");
  bruto(`select sec.auditoria_selar(clock_timestamp()-interval '1 microsecond'); insert into backup_execucoes(escola_id,dia,tipo,pasta,plano,total_partes,status,concluido_em) values('${E}',(now() at time zone 'America/Sao_Paulo')::date,'completa','x','[]',1,'concluido',now())`);
  p = await abre(dir, "seguranca"); assert(!(await some(p)).includes("atrasado")); await p.click('[data-acao="conferir-auditoria"]'); await p.waitForSelector("text=Íntegra: 1 selo");
  bruto("set session_replication_role=replica; update auditoria set acao='adulterado' where id=(select min(id) from auditoria)"); await p.click('[data-acao="conferir-auditoria"]'); await p.waitForSelector("text=ATENÇÃO: os registros");
  await p.fill("#ch-senha", "minha"); await p.click("text=Gerar nova chave"); await p.waitForSelector("text=nova-chave"); assert.deepStrictEqual(pedidos.pop(), { acao: "chave_nova", senha: "minha" });
  // equipe: outra direção e o próprio nome
  p = await abre(dir, "equipe"); await some(p); assert.strictEqual(await p.locator(`[data-acao="conta-ativar"][data-id="${dir}"]`).count(), 0); await p.fill("#mb-nome", "Vera Vice"); await p.uncheck('[name=papel][value=professor]'); await p.check("[name=papel][value=diretor]"); await foto(p, "s3-equipe"); await p.click("text=Criar acesso"); await p.waitForSelector("text=Abcd-Efgh-1234"); assert.deepStrictEqual(pedidos.filter((x) => x.acao === "membro_criar").pop().papeis, ["diretor"]); await some(p);
  p = await abre(dir, "equipe/" + dir); assert.strictEqual(await p.locator("[name=papel]").count(), 0); await p.click("text=Salvar"); await p.waitForSelector("text=Acesso atualizado"); assert(!("papeis" in pedidos.filter((x) => x.acao === "membro_atualizar").pop()));
  p = await abre(dir, "equipe/" + prof); assert.strictEqual(await p.locator("[name=papel]").count(), 3);
  p = await abre(dir, "conta"); await some(p);
  // professor não chega a nada disso, e no celular nada estoura a largura
  for (const r of ["seguranca", "equipe", "auditoria", "plataforma"]) { p = await abre(prof, r); assert(!/Chave de recuperação|Criar acesso|Uso do plano/.test(await p.textContent("#app")), r); }
  for (const [q, r] of [[null, ""], [dir, "seguranca"], [dir, "equipe"]]) { p = await abre(q, r, true); assert(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth), "largura " + r); }
  await fim(); console.log("ok telas de acesso e segurança");
})().catch((e) => { console.error(String(e.stack || e).slice(0, 1500)); process.exit(1); });
