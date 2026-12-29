// Motor da grade: escola inventada do tamanho de uma escola real, sem nenhum dado de verdade. Uso: node grade.test.js [segundos]
const G = require("../../docs/ceja-os/grade.js"), assert = require("assert");
const sem = (s) => () => { s = s + 0x6d2b79f5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
const tempos = (ini, rec) => Array.from({ length: 6 }, (_, i) => { const a = ini + i * 50 + (i >= rec ? 20 : 0); return [a, a + 50]; });
// conferência independente do motor
function valida(p, aulas) {
  const n = {};
  for (const a of aulas) {
    const td = p.tds.find((x) => x.id === a.td), t = p.turmas.find((x) => x.id === td.turma), pr = p.profs.find((x) => x.id === td.prof), [i, f] = t.tempos[a.t]; Object.assign(a, { i, f, turma: t.id, prof: td.prof });
    assert(a.t < t.dias[a.dia - 1]); n[a.td] = (n[a.td] || 0) + 1;
    if (pr) for (const b of [...pr.bloqueios.filter((x) => x.tipo === "bloqueado"), ...pr.externas]) assert(!(b.dia === a.dia && i < b.fim && f > b.ini), "bloqueio desrespeitado");
  }
  aulas.forEach((a, k) => aulas.slice(k + 1).forEach((b) => assert(!(a.dia === b.dia && a.i < b.f && a.f > b.i && (a.turma === b.turma || a.prof && a.prof === b.prof)), "choque")));
  for (const pr of p.profs) if (pr.maxDia) for (let d = 1; d < 7; d++) assert(aulas.filter((a) => a.prof === pr.id && a.dia === d).length <= pr.maxDia);
  for (const td of p.tds) assert((n[td.id] || 0) <= td.aulas);
}
const CARGA = { "Português": [5, 1], "Matemática": [5, 1], "Física": [3, 1], "Química": [3, 1], "Biologia": [3, 1], "História": [2, 0], "Geografia": [2, 0], "Inglês": [2, 0], "Filosofia": [1, 0], "Arte": [1, 0], "Ed. Física": [2, 1], "Redação": [1, 0] };
function escola(nTurmas, rnd) {
  const p = { turmas: [], tds: [], profs: [] };
  for (let i = 0; i < nTurmas; i++) p.turmas.push({ id: "t" + i, codigo: String(2101 + i), tempos: tempos(i % 3 ? 420 : 430, i % 3 ? 3 : 2), dias: [6, 6, 6, 6, 6, 0] });
  for (const [d, [aulas, geminadas]] of Object.entries(CARGA)) for (let i = 0, prof = null, carga = 99; i < nTurmas; i++) {
    if (carga + aulas > 20) { prof = `${d}-${i}`; carga = 0; const folga = 1 + Math.floor(rnd() * 5); p.profs.push({ id: prof, nome: "Prof. " + prof, maxDia: 6, externas: [], bloqueios: [{ dia: folga, ini: 0, fim: 1440, tipo: "bloqueado" }, { dia: folga % 5 + 1, ini: 420, fim: 480, tipo: "evitar" }] }); }
    carga += aulas; p.tds.push({ id: `${d}|${i}`, turma: "t" + i, prof, nome: d, aulas, geminadas });
  }
  return p;
}
(async () => {
  const ms = 1e3 * (process.argv[2] || 6);
  for (const [nT, s] of [[6, 1], [12, 2], [18, 3]]) {
    const p = escola(nT, sem(s)), e = G.criar(p); assert.deepStrictEqual(G.conferir(e).filter((x) => x.grave), []);
    const a = Date.now(), r = await G.gerar(e, { ms, acaso: sem(s) }); valida(p, G.aulas(e));
    console.log(`${nT} turmas, ${p.profs.length} professores, ${r.colocadas + r.pendentes} aulas: pendentes ${r.pendentes}, janelas ${r.janelas}, buracos ${r.buracos}, evitar ${r.evitar}, ${Date.now() - a} ms`);
    assert.strictEqual(r.pendentes, 0); assert.strictEqual(r.buracos, 0); assert.strictEqual(r.conflitos.length, 0);
    // guardar e reabrir dá a mesma grade
    const e2 = G.criar(p, G.aulas(e)); assert.deepStrictEqual(G.resumo(e2), r);
    // sugestões: toda opção oferecida pode ser aplicada sem criar choque, e o estado volta exatamente
    const antes = G.foto(e); let c = 0, pior = 0;
    for (const b of e.blocos.filter((_, i) => i % 9 === 0)) { const t0 = Date.now(), ops = G.opcoesDe(e, b); pior = Math.max(pior, Date.now() - t0); assert.deepStrictEqual(G.foto(e), antes); for (const o of ops.filter((x) => x.tipo !== "nao").slice(0, 4)) { G.aplicar(e, o.movs); valida(p, G.aulas(e)); assert(b.dia === o.dia && b.t === o.t); G.voltar(e, antes); c++; } }
    assert(c > 0); console.log(`  ${c} sugestões aplicadas sem choque; a mais lenta levou ${pior} ms`);
    // travadas não saem do lugar ao refazer
    const fixas = e.blocos.filter((b, i) => i % 10 === 0); fixas.forEach((b) => { b.fixa = true; }); const onde = fixas.map((b) => [b.dia, b.t]);
    const r3 = await G.gerar(e, { refazer: true, ms: 2 * ms, acaso: sem(9) }); valida(p, G.aulas(e)); assert.deepStrictEqual(fixas.map((b) => [b.dia, b.t]), onde); assert.strictEqual(r3.pendentes, 0);
  }
  // impossíveis explicados
  const p = escola(3, sem(5)); const f = p.profs.find((x) => x.id.startsWith("Física")); f.bloqueios = [1, 2, 3, 4].map((dia) => ({ dia, ini: 0, fim: 1440, tipo: "bloqueado" }));
  const m = G.conferir(G.criar(p)).filter((x) => x.grave).map((x) => x.texto); assert(m.some((x) => x.includes("Física") && x.includes("não cabem em 1 dia")) && m.some((x) => x.startsWith("Prof. Física")), m.join("\n"));
  const q = { turmas: [{ id: "a", codigo: "A", tempos: tempos(420, 3), dias: [2, 2, 0, 0, 0, 0] }], profs: ["x", "y"].map((id) => ({ id, nome: id, maxDia: 0, externas: [], bloqueios: [{ dia: 2, ini: 0, fim: 1440, tipo: "bloqueado" }] })), tds: [{ id: "1", turma: "a", prof: "x", nome: "X", aulas: 1, geminadas: 0 }, { id: "2", turma: "a", prof: "y", nome: "Y", aulas: 2, geminadas: 1 }] };
  assert(G.conferir(G.criar(q)).some((x) => x.grave && /precisam de 3 tempos, mas só há 2/.test(x.texto)));
  const eq = G.criar(q), rq = await G.gerar(eq, { ms: 300 }); valida(q, G.aulas(eq)); assert(rq.pendentes > 0);
  // professor trocado depois: o conflito aparece e some ao completar
  q.profs.forEach((x) => { x.bloqueios = []; }); q.turmas.push({ ...q.turmas[0], id: "b", codigo: "B" }); q.tds.push({ id: "3", turma: "b", prof: "x", nome: "X", aulas: 1, geminadas: 0 });
  const er = G.criar(q, [{ td: "1", dia: 1, t: 0 }, { td: "3", dia: 1, t: 0 }]); assert.strictEqual(G.conflitos(er).length, 2); const rr = await G.gerar(er, { ms: 300 }); valida(q, G.aulas(er)); assert.strictEqual(rr.pendentes + rr.conflitos.length, 0);
  console.log("ok motor da grade");
})().catch((x) => { console.error(x); process.exit(1); });
