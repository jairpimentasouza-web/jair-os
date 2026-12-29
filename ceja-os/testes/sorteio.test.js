// node ceja-os/testes/sorteio.test.js — dados inventados
const S = require("../../docs/ceja-os/sorteio.js"), assert = require("assert");
const sala = (id, f, c, buracos = []) => ({ id, fileiras: f, colunas: c, mapa: Array.from({ length: f * c }, (_, i) => buracos.includes(i) ? "0" : "1").join("") });
const turma = (serie, n) => Array.from({ length: n }, (_, i) => ({ id: `${serie}-${i}`, serie }));
const casos = [
  ["4 séries iguais, sala cheia", [["9", 30], ["1", 30], ["2", 30], ["3", 30]], [1, 2, 3, 4], 6, 5, 3],
  ["demonstração (138, 1ª com 58)", [["9", 26], ["1", 58], ["2", 26], ["3", 27]], [1, 2, 3, 4, 5], 6, 5, 3],
  ["2 versões", [["9", 26], ["1", 58], ["2", 26], ["3", 27]], [1, 2, 3, 4, 5], 6, 5, 2],
  ["1 versão, séries iguais, com folga", [["9", 25], ["1", 25], ["2", 25], ["3", 25]], [1, 2, 3, 4], 6, 5, 1],
];
for (const [nome, ts, ids, f, c, v] of casos) {
  const alunos = ts.flatMap(([s, n]) => turma(s, n)), salas = ids.map((i) => sala(`s${i}`, f, c));
  let anterior = {}, t0 = Date.now(), rep = [], serie = [];
  for (let d = 0; d < 10; d++) {
    const e = { alunos, salas, versoes: v, semente: `${d}abc`, anterior }, r = S.sortear(e);
    assert(!r.erro, `${nome}: ${r.erro}`);
    assert.strictEqual(r.lugares.length, alunos.length);
    assert.strictEqual(new Set(r.lugares.map((l) => l.matricula_id)).size, alunos.length);
    assert.strictEqual(new Set(r.lugares.map((l) => `${l.sala_id}${l.fileira},${l.coluna}`)).size, alunos.length);
    assert.strictEqual(r.resumo.mesmaProva, 0);
    if (!d) assert.deepStrictEqual(S.sortear({ ...e, alunos: [...alunos].reverse() }).lugares, r.lugares, "mesma semente, mesmo resultado");
    if (d) rep.push(r.resumo.repetemSala);
    serie.push(r.resumo.mesmaSerie);
    anterior = Object.fromEntries(r.lugares.map((l) => [l.matricula_id, l.sala_id]));
  }
  console.log("ok", nome, "| pares vizinhos da mesma série:", Math.max(...serie), "| repetem sala:", Math.max(...rep), "|", ((Date.now() - t0) / 11).toFixed(0), "ms");
}
assert(S.sortear({ alunos: turma("1", 40), salas: [sala("a", 6, 5)], versoes: 1, semente: "x" }).erro.startsWith("Faltam lugares"));
assert(S.sortear({ alunos: turma("1", 30), salas: [sala("a", 6, 5)], versoes: 1, semente: "x" }).erro.startsWith("Não deu"));
const b = S.sortear({ alunos: [...turma("1", 10), ...turma("2", 10)], salas: [sala("a", 6, 5, [0, 7, 29])], versoes: 3, semente: "q" });
assert(!b.erro && b.lugares.every((l) => ![0, 7, 29].includes((l.fileira - 1) * 5 + l.coluna - 1)));
// justiça: cada aluno cai em qualquer sala com chance parecida
const cont = {}, al = [["9", 30], ["1", 30], ["2", 30], ["3", 30]].flatMap(([s, n]) => turma(s, n)), sl = [1, 2, 3, 4].map((i) => sala(`s${i}`, 6, 5));
for (let i = 0; i < 400; i++) { const r = S.sortear({ alunos: al, salas: sl, versoes: 3, semente: `j${i}` }).lugares.find((l) => l.matricula_id === "1-0"); cont[r.sala_id] = (cont[r.sala_id] || 0) + 1; }
assert(Object.values(cont).length === 4 && Object.values(cont).every((x) => x > 60 && x < 140), JSON.stringify(cont));
const F = S.sortearFiscais({ salas: sl, semente: "z", inicio: "07:40", fim: "09:40", impedidos: ["p1"], horarios: [
  ["07:00", "07:50", "p1"], ["07:00", "07:50", "p2"], ["07:50", "08:40", "p3"], ["07:50", "08:40", "p2"], ["08:40", "09:50", "p4"], ["10:40", "11:30", "p5"]].map(([inicio, fim, professor_id]) => ({ inicio, fim, professor_id })) });
assert(!F.some((x) => ["p1", "p5"].includes(x.professor_id)));
assert.deepStrictEqual([...new Set(F.map((x) => `${x.inicio}-${x.fim}`))], ["07:40-08:40", "08:40-09:40"]);
for (const i of ["07:40", "08:40"]) { const p = F.filter((x) => x.inicio === i && x.professor_id).map((x) => x.professor_id); assert.strictEqual(new Set(p).size, p.length); }
assert.deepStrictEqual(S.lerMapa("XX.XX\nXXXXX\n X.X"), { fileiras: 3, colunas: 5, mapa: "110111111110100" });
assert.strictEqual(S.lerMapa("sala"), null);
console.log("ok tudo", cont);
