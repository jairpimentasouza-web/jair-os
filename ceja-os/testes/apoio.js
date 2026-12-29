// Apoio dos testes de tela: serve o site com um Supabase de mentira ligado a um Postgres local de dados inventados.
const { chromium } = require("playwright"), http = require("http"), fs = require("fs"), path = require("path"), assert = require("assert"), { spawnSync } = require("child_process");
const RAIZ = path.resolve(__dirname, "../../docs/ceja-os"), OUT = process.env.SAIDA, id = (x) => `00000000-0000-0000-0000-0000000000${x}`;
// REAL=1: banco com a estrutura completa do sistema (migrações), com sessão e permissões de verdade
const REAL = process.env.REAL === "1";
let uid;
// lista simples vira vetor do Postgres, como faz a API; lista de objetos vira jsonb
const lista = (v) => Array.isArray(v) && v.length && v.every((x) => typeof x !== "object");
const lit = (v) => v === null || v === undefined ? "null" : typeof v === "object" ? `'${JSON.stringify(v).replace(/'/g, "''")}'::jsonb` : `'${String(v).replace(/'/g, "''")}'`;
const psql = (q, u) => { const r = spawnSync("psql", [process.env.PGURI, "-qAtX", "-v", "ON_ERROR_STOP=1"], { input: (u ? REAL ? `select set_config('request.jwt.claims','{"sub":"${u}","session_id":"${u}","aal":"aal2"}',false) \\g /dev/null
set role authenticated;` : `set t.uid='${u}'; set role authenticated;` : "") + q, encoding: "utf8", maxBuffer: 1e8 }); if (r.status) return { error: { message: r.stderr.replace(/^.*?ERROR:\s+/s, "").split("\n")[0] } }; return { data: r.stdout.trim() }; };
const EMB = { turma_disciplinas: "(select to_jsonb(t) from turmas t where t.id=x.turma_id) turmas,(select to_jsonb(d) from disciplinas d where d.id=x.disciplina_id) disciplinas,(select to_jsonb(p) from perfis p where p.id=x.professor_id) perfis",
  sorteio_lugares: "(select jsonb_build_object('numero',m.numero,'turmas',to_jsonb(t),'alunos',to_jsonb(a)) from matriculas m join turmas t on t.id=m.turma_id join alunos a on a.id=m.aluno_id where m.id=x.matricula_id) matriculas" };
const consulta = ({ t, w, o, l, r }) => { const s = psql(`select coalesce(json_agg(y),'[]') from (select x.*${EMB[t] ? "," + EMB[t] : ""} from ${t} x where true ${w.map(([c, op, v]) => ` and x.${c} ${op === "in" ? `in (${v.map(lit).join(",") || "null"})` : `${op} ${lit(v)}`}`).join("")} ${o.length ? "order by " + o.map(([c, d]) => `x.${c} ${d ? "desc" : ""}`).join(",") : ""} ${l ? `limit ${l}` : ""} ${r ? `offset ${r[0]} limit ${r[1] - r[0] + 1}` : ""}) y`, uid); return s.error ? s : { data: JSON.parse(s.data) }; };
const rpc = (f, a) => {
  if (f === "meu_contexto" && !REAL) { const fam = uid === id("f1"); return { data: { sessao_valida: true, usuario_id: uid, nome: fam ? "Aluno Teste" : JSON.parse(psql(`select to_json(nome) from perfis where id='${uid}'`).data), papeis: fam ? [] : [uid === id("0d") ? "diretor" : "professor"], familia: fam, ativo: true, hoje: psql("select data_referencia from escolas").data, escola: { id: id("e1"), nome: "Centro de Ensino de Jacarepaguá", status: "ativa", demonstracao: true } } }; }
  const al = REAL ? null : psql(`select aluno_id from familia_contas`).data;
  if (f === "familia_inicio") return { data: { hoje: psql("select data_referencia from escolas").data, alunos: [{ id: al, nome: "Aluno Teste", turma: { codigo: "2101", serie: "1ª série" }, recados_novos: 0, ocorrencias_novas: 0 }], aguardando_autorizacao: [] } };
  if (f === "familia_aluno") return { data: { disciplinas: [], calendario: [], conteudos: [], horario: [], frequencia_minima: 75, media_referencia: 6, periodo: { nome: "2º bimestre" } } };
  const s = psql(`select to_json(${f}(${Object.entries(a).map(([k, v]) => `${k} => ${lista(v) ? `'{${v.join(",")}}'` : lit(v)}`).join(",")}))`, uid); return s.error ? s : { data: s.data ? JSON.parse(s.data) : null };
};
const STUB = `window.supabase={createClient:()=>({auth:{getSession:async()=>({data:{session:{access_token:'x',user:{}}}}),onAuthStateChange(){},signOut:async()=>({})},rpc:(f,a)=>window.__rpc(f,a),from:(t)=>{const s={t,w:[],o:[]};const b={select:()=>b,eq:(c,v)=>(s.w.push([c,'=',v]),b),lt:(c,v)=>(s.w.push([c,'<',v]),b),in:(c,v)=>(s.w.push([c,'in',v]),b),order:(c,o)=>(s.o.push([c,o&&o.ascending===false]),b),limit:(n)=>(s.l=n,b),range:(a,z)=>(s.r=[a,z],b),then:(r,j)=>window.__sql(s).then(r,j)};return b}})};`;
module.exports = async (rotas) => {
  const tipo = { ".js": "text/javascript", ".css": "text/css", ".png": "image/png", ".html": "text/html" };
  const srv = http.createServer((q, r) => { const p = q.url.split("?")[0], f = path.join(RAIZ, p === "/" ? "index.html" : p); if (!f.startsWith(RAIZ) || !fs.existsSync(f)) { r.statusCode = 404; return r.end(); } r.setHeader("content-type", tipo[path.extname(f)] || "text/plain"); if (p === "/vendor/supabase.js") return r.end(STUB); let b = fs.readFileSync(f); if (p === "/") b = String(b).replace(/(vendor\/supabase\.js\?v=\w+") integrity="[^"]*"/, "$1"); r.end(b); }).listen(0);
  const url = `http://localhost:${srv.address().port}/`, nav = await chromium.launch(), erros = [];
  const abre = async (quem, rota, celular) => { uid = quem; const c = await nav.newContext({ viewport: celular ? { width: 390, height: 844 } : { width: 1280, height: 900 } }), p = await c.newPage(); await p.exposeFunction("__rpc", (f, a) => rpc(f, a || {})); await p.exposeFunction("__sql", consulta); if (rotas) await rotas(p); p.on("console", (m) => m.type() === "error" && erros.push(m.text())); p.on("pageerror", (e) => erros.push(String(e))); p.on("dialog", (d) => d.accept()); await p.goto(url + "#/" + rota); await p.waitForSelector("main h1", { timeout: 12e3 }).catch((e) => { throw new Error(`${e.message} | ${erros.join(" | ")}`); }); return p; };
  const foto = (p, n) => p.screenshot({ path: path.join(OUT, n + ".png"), fullPage: true });
  return { abre, foto, psql, id, assert, erros, url, OUT, quem: (u) => { uid = u; }, fim: async () => { await nav.close(); srv.close(); assert.deepStrictEqual(erros, []); } };
};
