// Reforços antes do ano letivo: segundo fator, respostas das famílias, retificações, regras, pedidos de prova, limites e listas longas.
// Uso: REAL=1 PGURI=... SAIDA=pasta node reforcos.test.js (banco descartável com a estrutura completa)
const { spawnSync } = require("child_process"), crypto = require("crypto"), assert = require("assert"), u = () => crypto.randomUUID();
const psql = (q) => { const r = spawnSync("psql", [process.env.PGURI, "-qAtX", "-v", "ON_ERROR_STOP=1"], { input: q, encoding: "utf8", maxBuffer: 1e8 }); return r.status ? { erro: r.stderr.replace(/^.*?ERROR:\s+/s, "").split("\n")[0] } : { ok: r.stdout.trim() }; };
const sql = (q) => { const r = psql(q); if (r.erro) throw new Error(`${r.erro} | ${q.slice(0, 160)}`); return r.ok; };
const como = (quem, q, aal = "aal2") => psql(`select set_config('request.jwt.claims','${JSON.stringify({ sub: quem, session_id: quem, aal })}',false) \\g /dev/null\nset role authenticated; ${q}`);
const faz = (quem, q) => { const r = como(quem, q); if (r.erro) throw new Error(`${r.erro} | ${q.slice(0, 160)}`); return r.ok; };
const nega = (re, quem, q, aal) => { const r = como(quem, q, aal); assert(re.test(r.erro || ""), `esperava ${re}, veio ${JSON.stringify(r).slice(0, 300)} | ${q.slice(0, 160)}`); };
const j = (o) => `'${JSON.stringify(o).replace(/'/g, "''")}'::jsonb`, J = (x) => JSON.parse(x || "null");
(async () => {
  const E = sql("drop trigger if exists ceja_conta_autorizada on auth.users; select id from escolas");
  const login = (i) => sql(`insert into auth.users(id) values('${i}'); insert into auth.sessions(id,user_id) values('${i}','${i}')`);
  const pessoa = (nome, papeis, escopos = "") => { const i = u(); login(i); sql(`insert into perfis(id,escola_id,nome,usuario,papeis,escopos,deve_trocar_senha) values('${i}','${E}','${nome}','${i.slice(0, 8)}','{${papeis}}','{${escopos}}',false)`); return i; };
  const dir = pessoa("Direção Teste", "diretor"), coord = pessoa("Caio Coordena", "coordenador,professor", "EM"), ana = pessoa("Ana Professora", "professor"), beto = pessoa("Beto Professor", "professor");
  const turma = sql(`insert into turmas(escola_id,ano,codigo,serie,segmento) values('${E}',2027,'2101','1ª série','EM') returning id`);
  const disc = (n, s) => sql(`insert into disciplinas(escola_id,nome,sigla) values('${E}','${n}','${s}') on conflict do nothing; select id from disciplinas where nome='${n}'`);
  const td = (d, prof) => sql(`insert into turma_disciplinas(escola_id,turma_id,disciplina_id,professor_id) values('${E}','${turma}','${d}','${prof}') returning id`);
  const tdA = td(disc("Física", "FIS"), ana), tdB = td(disc("Química", "QUI"), beto);
  sql("delete from periodos where ano=2027");
  const per = [["1º trimestre", 1, "2027-02-01", "2027-04-30"], ["2º trimestre", 2, "2027-05-01", "2027-08-31"]].map(([n, o, a, b]) => sql(`insert into periodos(escola_id,ano,nome,ordem,inicio,fim) values('${E}',2027,'${n}',${o},'${a}','${b}') returning id`));
  const alunos = ["Bia Aluna", "Davi Aluno", "Eva Aluna"].map((n, k) => { const a = u(); return { a, n, m: sql(`insert into alunos(id,escola_id,nome,matricula) values('${a}','${E}','${n}','M${k}'); insert into matriculas(escola_id,turma_id,aluno_id,numero,inicio) values('${E}','${turma}','${a}',${k + 1},'2027-01-20') returning id`) }; });
  const def = (peso) => ({ nota_maxima: 10, casas_decimais_lancamento: 1, componentes: [{ codigo: "TESTE", nome: "Teste", peso: 1, composicao: "media_aritmetica" }, { codigo: "PROVA", nome: "Prova", peso, composicao: "media_aritmetica" }], arredondamento: { modo: "meio_para_cima", casas: 1 }, recuperacao: { modo: "nenhuma" } });
  const propor = (inicio, d, quem = dir) => faz(quem, `select regra_propor(${j({ nome: "Regra", segmento: "", vigencia_inicio: inicio, justificativa: "Decisão do conselho pedagógico", definicao: d })})`);
  sql("update regras_avaliacao set status='revogada' where status='aprovada'"); faz(dir, `select regra_aprovar('${propor("2027-01-01", def(1))}')`);
  const aval = (t, p, nome, comp) => sql(`insert into avaliacoes(escola_id,periodo_id,td_id,nome,componente) values('${E}','${p}','${t}','${nome}','${comp}') returning id`);
  const av = {}; for (const [k, p] of [[1, per[0]], [2, per[1]]]) for (const [q, t] of [["A", tdA], ["B", tdB]]) for (const c of ["TESTE", "PROVA"]) av[q + k + c[0]] = aval(t, p, `${c === "TESTE" ? "Teste" : "Prova"} de ${q}`, c);
  const lanca = (quem, a, m, v) => faz(quem, `insert into notas(escola_id,avaliacao_id,matricula_id,valor) values('${E}','${a}','${m}',${v})`);
  alunos.forEach((x, k) => { for (const p of [1, 2]) { lanca(ana, av[`A${p}T`], x.m, 5.5 + k); lanca(ana, av[`A${p}P`], x.m, 8 - k); lanca(beto, av[`B${p}T`], x.m, 7); lanca(beto, av[`B${p}P`], x.m, 6); } });
  const medias = (p) => sql(`select coalesce(json_agg(json_build_object('t',td_id,'m',matricula_id,'v',media,'r',regra_id) order by td_id,matricula_id),'[]') from medias where periodo_id='${p}'`);

  // 1) Só com a senha, direção e coordenação não leem nem escrevem nada; com o código, tudo volta
  const rec = (quem, p) => faz(quem, `select recado_publicar(${j({ titulo: "Reunião", texto: "Sexta às 19h", ...p })})`);
  rec(dir, { alvo: "escola" }); rec(coord, { alvo: "turma", turma_ids: [turma] }); rec(ana, { alvo: "turma", turma_ids: [turma] });
  const oc = faz(coord, `select ocorrencia_registrar(${j({ aluno_id: alunos[0].a, tipo: "disciplinar", titulo: "Conversa", descricao: "Texto reservado" })})`);
  const [recGeral, recCoord, recAna] = ["alvo='escola'", `autor_id='${coord}'`, `autor_id='${ana}'`].map((w) => sql(`select id from recados where ${w}`));
  for (const quem of [dir, coord]) for (const q of ["escola_recados()", "escola_ocorrencias(null)", `escola_conversas('ocorrencia','${oc}')`, `escola_conversas('recado','${recCoord}')`, `recado_publicar(${j({ alvo: "turma", turma_ids: [turma], titulo: "Falso", texto: "x" })})`, `ocorrencia_editar('${oc}','{"titulo":"Mudou"}')`, `registrar_documento('backup_manual',null)`, `retificacao_solicitar(${j({ tipo: "nota", justificativa: "motivo qualquer" })})`]) nega(/SEM_PERMISSAO|NAO_ENCONTRADO/, quem, `select ${q}`, "aal1");
  const tabelas = sql("select string_agg(relname,',') from pg_class where relnamespace='public'::regnamespace and relkind='r' and has_table_privilege('authenticated',oid,'select')").split(",");
  for (const quem of [dir, coord]) for (const t of tabelas) assert.strictEqual(como(quem, `select count(*) from ${t}`, "aal1").ok, t === "perfis" ? "1" : "0", `${t} sem o código`);
  assert.strictEqual(J(como(dir, "select meu_contexto()", "aal1").ok).precisa_mfa, true); assert(J(faz(coord, "select escola_ocorrencias(null)")).length === 1);
  assert(J(como(ana, "select escola_recados()", "aal1").ok).length >= 1, "professor sem gestão segue entrando só com a senha");

  // 2) Respostas das famílias
  const fam = u(); login(fam); sql(`insert into familia_contas(user_id,escola_id,aluno_id,tipo,nome,usuario,deve_trocar_senha) values('${fam}','${E}','${alunos[0].a}','estudante','Bia Aluna','est.1',false)`);
  for (const r of [recGeral, recCoord, recAna]) faz(fam, `select familia_responder('recado','${r}','Mensagem da família')`);
  nega(/SEM_PERMISSAO/, ana, `select escola_conversas('recado','${recGeral}')`); nega(/SEM_PERMISSAO/, beto, `select escola_conversas('recado','${recAna}')`);
  assert.strictEqual(J(faz(ana, `select escola_conversas('recado','${recAna}')`)).length, 1); for (const q of [dir, coord]) assert.strictEqual(J(faz(q, `select escola_conversas('recado','${recGeral}')`)).length, 1);
  assert(J(faz(ana, "select escola_recados()")).some((r) => r.id === recGeral), "o recado geral continua visível");

  // 3) Retificações
  const ped = (quem, a, m, valor, x = {}) => como(quem, `select retificacao_solicitar(${j({ tipo: "nota", avaliacao_id: a, matricula_id: m, situacao: "lancada", valor, justificativa: "Erro de digitação na pauta", ...x })})`);
  const linha = (t, p, a, m, ant) => `insert into retificacoes(escola_id,tipo,td_id,periodo_id,dados,anterior,justificativa,solicitado_por) values('${E}','nota','${t}','${p}',${j({ avaliacao_id: a, matricula_id: m, situacao: "lancada", valor: 10 })},${j({ valor: ant, situacao: "lancada" })},'pedido por fora da tela','${ana}')`;
  nega(/permission denied/, ana, linha(tdA, per[0], av.A1T, alunos[0].m, 9));
  for (const p of per.slice(0, 1)) { faz(dir, `select periodo_acao('${p}','encerrar')`); faz(dir, `select periodo_acao('${p}','homologar')`); }
  assert(/NAO_ENCONTRADO/.test(ped(ana, av.B1T, alunos[0].m, "9").erro), "disciplina de outro professor"); assert(/NOTA_INVALIDA/.test(ped(ana, av.A1T, alunos[0].m, "11").erro)); assert(/VINCULO_INVALIDO/.test(ped(ana, av.A1T, u(), "9").erro)); assert(/NAO_ENCONTRADO|SEM_PERMISSAO/.test(ped(fam, av.A1T, alunos[0].m, "9").erro));
  assert(/SEM_PERMISSAO/.test(ped(ana, av.A1T, alunos[0].m, null, { situacao: "dispensado" }).erro));
  const r1 = ped(ana, av.A1T, alunos[0].m, "7,5").ok; assert(r1); assert(/JA_PENDENTE/.test(ped(ana, av.A1T, alunos[0].m, "8").erro));
  const vista = (quem) => J(faz(quem, "select retificacoes_lista()")), x1 = vista(coord)[0];
  assert.deepStrictEqual([x1.estudante, x1.avaliacao, x1.periodo.nome, x1.periodo.status, x1.anterior.valor, x1.atual.valor, x1.dados.valor], ["Bia Aluna", "Teste de A", "1º trimestre", "homologado", 5.5, 5.5, 7.5]); assert.strictEqual(vista(beto).length, 0); assert.strictEqual(vista(ana).length, 1);
  const decide = (quem, id, ok) => como(quem, `select retificacao_decidir('${id}',${ok},'Conferido na prova')`);
  assert(/homologado/.test(decide(coord, r1, true).erro)); assert.strictEqual(decide(dir, r1, true).erro, undefined); assert.strictEqual(sql(`select valor from notas where avaliacao_id='${av.A1T}' and matricula_id='${alunos[0].m}'`), "7.50");
  // pedidos adulterados que já estivessem no banco: não aplicam, mas dá para rejeitar
  const falso = (t, p, a, ant) => { sql(linha(t, p, a, alunos[1].m, ant)); return sql("select id from retificacoes order by solicitado_em desc limit 1"); };
  const f1 = falso(tdA, per[0], av.A1T, 9), f2 = falso(tdA, per[0], av.B1T, 7), f3 = falso(tdA, per[1], av.A1P, 7);
  assert(/PEDIDO_DESATUALIZADO/.test(decide(dir, f1, true).erro)); assert(/VINCULO_INVALIDO/.test(decide(dir, f2, true).erro)); assert(/homologado/.test(decide(coord, f3, true).erro), "o período vem da avaliação"); assert(/VINCULO_INVALIDO/.test(decide(dir, f3, true).erro));
  for (const f of [f1, f2, f3]) assert.strictEqual(decide(dir, f, false).erro, undefined);
  // a nota mudou entre o pedido e a decisão
  const r2 = ped(ana, av.A2T, alunos[1].m, "9").ok; faz(ana, `update notas set valor=4 where avaliacao_id='${av.A2T}' and matricula_id='${alunos[1].m}'`); assert(/PEDIDO_DESATUALIZADO/.test(decide(dir, r2, true).erro)); assert.strictEqual(vista(dir)[0].atual.valor, 4); assert.strictEqual(decide(dir, r2, false).erro, undefined);
  const aula = sql(`insert into aulas(escola_id,td_id,periodo_id,professor_id,data,hora,tempos) values('${E}','${tdA}','${per[0]}','${ana}','2027-03-01','07:00',1) returning id`);
  const r3 = faz(ana, `select retificacao_solicitar(${j({ tipo: "frequencia", aula_id: aula, matricula_id: alunos[2].m, status: "J", justificativa_falta: "Atestado", justificativa: "Atestado entregue depois" })})`); assert.strictEqual(vista(dir)[0].aula.data, "2027-03-01"); assert.strictEqual(decide(dir, r3, true).erro, undefined); assert.strictEqual(sql(`select status from frequencias where aula_id='${aula}'`), "J");

  // 3b) Avaliações de período fechado não mudam nem por fora da tela; com o período aberto, tudo segue funcionando
  const mexer = (p, a) => [`update avaliacoes set status='bloqueada' where id='${a}'`, `update avaliacoes set prazo='2027-12-01' where id='${a}'`, `update avaliacoes set data=null where id='${a}'`, `delete from avaliacoes where id='${a}'`,
    `insert into avaliacoes(escola_id,periodo_id,td_id,nome,componente) values('${E}','${p}','${tdA}','Extra','TESTE')`];
  const trancado = (p, a) => { const antes = medias(p), lista = sql(`select json_agg(x order by id) from avaliacoes x where periodo_id='${p}'`); for (const quem of [dir, coord]) for (const q of mexer(p, a)) nega(/PERIODO_ENCERRADO/, quem, q); assert.strictEqual(medias(p), antes); assert.strictEqual(sql(`select json_agg(x order by id) from avaliacoes x where periodo_id='${p}'`), lista); };
  const livre = () => { for (const quem of [dir, coord]) { for (const s of ["bloqueada", "liberada"]) assert.strictEqual(faz(quem, `update avaliacoes set status='${s}' where id='${av.A2T}' returning status`), s);
    faz(quem, `select criar_avaliacoes(${j({ nome: "Extra", componente: "TESTE", periodo_id: per[1], td_ids: [tdA] })})`); const x = sql("select id from avaliacoes where nome='Extra'"); faz(quem, `select avaliacao_editar('${x}','{"nome":"Extra dois"}')`); assert.strictEqual(faz(quem, `delete from avaliacoes where id='${x}' returning nome`), "Extra dois"); } };
  trancado(per[0], av.A1T); const mediasAbertas = medias(per[1]); livre(); faz(coord, `select periodo_acao('${per[1]}','encerrar')`); trancado(per[1], av.A2T);
  faz(dir, `select periodo_acao('${per[1]}','reabrir','Reabertura para o teste')`); livre(); assert.strictEqual(medias(per[1]), mediasAbertas);

  // 3c) O segmento da turma escolhe a regra: com período fechado não troca; sem período fechado, e nos outros campos, pode
  const seg2 = sql(`select codigo from segmentos where escola_id='${E}' and codigo<>'EM' order by 1 limit 1`), antesSeg = medias(per[0]); assert(seg2);
  nega(/PERIODO_ENCERRADO/, dir, `update turmas set segmento='${seg2}' where id='${turma}'`); assert.strictEqual(faz(dir, `update turmas set segmento='EM', turno=turno where id='${turma}' returning segmento`), "EM");
  const vazia = sql(`insert into turmas(escola_id,ano,codigo,serie,segmento) values('${E}',2027,'2199','1ª série','EM') returning id`); assert.strictEqual(faz(dir, `update turmas set segmento='${seg2}' where id='${vazia}' returning segmento`), seg2); sql(`delete from turmas where id='${vazia}'`); assert.strictEqual(medias(per[0]), antesSeg);

  // 4) Regra nova: período encerrado não muda; fórmula vazia não passa; mudanças ficam registradas
  const m1 = medias(per[0]), m2 = medias(per[1]), velha = propor("2027-01-15", def(3));
  assert(/REGRA_RETROATIVA.*1º trimestre/.test(como(dir, `select regra_aprovar('${velha}')`).erro)); assert.strictEqual(medias(per[0]), m1); assert.strictEqual(medias(per[1]), mediasAbertas);
  const nova = propor("2027-05-01", def(3)); for (const ruim of ["{}", "null", '{"componentes":[]}']) { assert(!como(coord, `update regras_avaliacao set definicao='${ruim}' where id='${nova}'`).erro); assert(/REGRA_INVALIDA/.test(como(dir, `select regra_aprovar('${nova}')`).erro), ruim); }
  assert.strictEqual(medias(per[1]), m2); faz(coord, `update regras_avaliacao set definicao=${j(def(3))} where id='${nova}'`); nega(/SEM_PERMISSAO/, coord, `select regra_aprovar('${nova}')`); faz(dir, `select regra_aprovar('${nova}')`);
  assert.strictEqual(medias(per[0]), m1, "trimestre homologado intacto"); assert.notStrictEqual(medias(per[1]), m2);
  const reg = J(sql(`select json_agg(m) from auditoria a, jsonb_array_elements(a.depois->'medias') m where a.acao='medias_recalculadas' and a.depois->>'regra_id'='${nova}'`)), de = new Map(J(m2).map((x) => [x.t + x.m, x.v])), mudadas = J(medias(per[1])).filter((x) => de.get(x.t + x.m) !== x.v);
  assert(mudadas.length > 0 && reg.length === mudadas.length, `${reg.length} registradas, ${mudadas.length} mudaram`); for (const x of mudadas) assert(reg.some((y) => y.matricula_id === x.m && y.antes === de.get(x.t + x.m) && y.depois === x.v));
  // retificar no trimestre fechado segue com a regra antiga
  const r4 = ped(ana, av.A1P, alunos[2].m, "10").ok; assert.strictEqual(decide(dir, r4, true).erro, undefined); const antes = J(m1), agora = J(medias(per[0])); assert.strictEqual(agora.filter((x, k) => x.v !== antes[k].v).length, 1); assert(agora.every((x, k) => x.r === antes[k].r));

  // 5) Pedido de prova: criar, mudar prazo, encerrar; professor continua de fora
  const p5 = { titulo: "Provas do 2º trimestre", categoria: "teste", periodo_id: per[1], prazo: "2099-05-10T12:00:00Z", td_ids: [tdA] }, idp = faz(coord, `select prova_pedido_salvar(${j(p5)})`);
  faz(coord, `select prova_pedido_salvar(${j({ ...p5, id: idp, prazo: "2099-06-10T12:00:00Z" })})`); faz(dir, `select prova_pedido_salvar(${j({ ...p5, id: idp, prazo: "2099-06-10T12:00:00Z", categoria: "", status: "encerrado" })})`);
  assert.strictEqual(sql(`select categoria||status||extract(month from prazo) from prova_pedidos where id='${idp}'`), "testeencerrado6"); nega(/SEM_PERMISSAO/, ana, `select prova_pedido_salvar(${j({ ...p5, id: idp })})`); faz(ana, "update prova_pedidos set categoria='prova'"); assert.strictEqual(sql(`select categoria from prova_pedidos where id='${idp}'`), "teste");

  // 6) Limites
  const doc = (quem, t, r) => como(quem, `select registrar_documento('${t}',${r ? `'${r}'` : "null"})`), total = () => +sql("select count(*) from auditoria where acao='documento_emitido'");
  for (const [q, t, r] of [[fam, "relatorio_notas", tdA], [ana, "relatorio_notas", tdB], [ana, "x".repeat(5000), tdA], [ana, "backup_manual"], [coord, "backup_manual"], [coord, "backup_baixado", u()], [dir, "backup_baixado", u()], [ana, "relatorio_notas"]]) assert(/SEM_PERMISSAO/.test(doc(q, t, r).erro), t.slice(0, 20));
  assert.strictEqual(total(), 0); for (const [q, t, r] of [[ana, "relatorio_notas", tdA], [ana, "relatorio_diario", tdA], [coord, "relatorio_frequencia", tdB], [dir, "backup_manual"]]) assert.strictEqual(doc(q, t, r).erro, undefined); assert.strictEqual(total(), 4);
  faz(ana, `select count(registrar_documento('relatorio_notas','${tdA}')) from generate_series(1,298)`); assert(/LIMITE_DIARIO/.test(doc(ana, "relatorio_notas", tdA).erro)); assert.strictEqual(doc(beto, "relatorio_notas", tdB).erro, undefined);
  faz(fam, `select count(familia_responder('recado','${recAna}','oi')) from generate_series(1,27)`); nega(/LIMITE_DIARIO/, fam, `select familia_responder('recado','${recAna}','oi')`); faz(ana, `select escola_responder('recado','${recAna}','${fam}','Resposta da escola')`);

  // 7) Telas: o caso completo na retificação, o botão de respostas só para quem pode, e listas com mais de 1.000 linhas
  const r5 = ped(ana, av.A1T, alunos[1].m, "9,5").ok; assert(r5); const r6 = ped(ana, av.A2P, alunos[0].m, "3").ok; faz(ana, `update notas set valor=6 where avaliacao_id='${av.A2P}' and matricula_id='${alunos[0].m}'`); assert(r6);
  sql(`insert into turmas(escola_id,ano,codigo,serie,segmento) select '${E}',2024,'A'||g,'1ª série','EM' from generate_series(1,600) g; insert into turma_disciplinas(escola_id,turma_id,disciplina_id) select '${E}',t.id,d.id from turmas t, (select id from disciplinas where nome in('Física','Química')) d where t.ano=2024`);
  const { abre, foto, fim } = await require("./apoio.js")();
  let p = await abre(dir, "retificacoes"); await p.waitForSelector("text=Davi Aluno"); let t = await p.textContent("#app"); for (const m of ["Bia Aluna", "Nota de Teste de A", "1º trimestre de 2027 (homologado)", "6,5 → 9,5", "mudou depois do pedido", "Agora está: 6"]) assert(t.includes(m), m); await foto(p, "f1-retificacoes");
  assert.strictEqual(await p.locator('button[value="1"]:disabled').count(), 1); assert.strictEqual(await p.locator('button[value="1"]:enabled').count(), 1);
  const f = p.locator(`form[data-id="${r5}"]`); await f.locator("[name=parecer]").fill("Conferido na prova"); await f.locator('button[value="1"]').click(); await p.waitForSelector("text=Retificação aprovada e aplicada"); assert.strictEqual(sql(`select status from retificacoes where id='${r5}'`), "aplicada");
  p = await abre(ana, "recados"); await p.waitForSelector("text=Recados enviados"); assert.strictEqual(await p.locator('a[href^="#/recados?ver="]').count(), 1); p = await abre(ana, "recados?ver=" + recGeral); await p.waitForSelector("text=Recados enviados"); t = await p.textContent("#app"); assert(!t.includes("Mensagem da família")); await foto(p, "f2-recados");
  p = await abre(coord, "recados?ver=" + recGeral); await p.waitForSelector("text=Mensagem da família");
  p = await abre(dir, "auditoria?tabela=medias"); await p.waitForSelector("text=mudaram com a regra nova"); await foto(p, "f3-auditoria");
  p = await abre(dir, "regras"); await p.waitForSelector("text=ainda aberto");
  p = await abre(dir, "retificacoes", true); await p.waitForSelector("text=Davi Aluno"); assert(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth), "largura"); await foto(p, "f4-celular");
  const ultima = sql("select td.id from turma_disciplinas td order by td.ctid desc limit 1"); p = await abre(dir, `td/${ultima}/diario`); await p.waitForSelector("h1"); t = await p.textContent("#app"); assert(/ A\d+/.test(t) && !/não encontrada/.test(t), "turma depois da milésima linha: " + t.slice(0, 300));
  await fim(); console.log("ok reforços: segundo fator, respostas, retificações, regras, pedidos, limites e telas");
})().catch((e) => { console.error(String(e.stack || e).slice(0, 1800)); process.exit(1); });
