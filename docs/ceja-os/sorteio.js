"use strict";
// CEJA OS — motor do sorteio de salas. Trabalha só com números (id da matrícula, série): nunca recebe nome, foto ou nota.
// A mesma semente com os mesmos dados dá sempre o mesmo resultado, o que permite conferir o sorteio depois.
var CejaSorteio = (() => {
  function gerador(semente) {
    let h = [1779033703, 3144134277, 1013904242, 2773480762];
    for (let i = 0; i < semente.length; i++) {
      const k = semente.charCodeAt(i);
      h = [h[1] ^ Math.imul(h[0] ^ k, 597399067), h[2] ^ Math.imul(h[1] ^ k, 2869860233), h[3] ^ Math.imul(h[2] ^ k, 951274213), h[0] ^ Math.imul(h[3] ^ k, 2716044179)];
    }
    let [a, b, c, d] = h;
    const f = () => {
      a |= 0; b |= 0; c |= 0; d |= 0;
      const t = (a + b | 0) + d | 0;
      d = d + 1 | 0;
      a = b ^ b >>> 9;
      b = c + (c << 3) | 0;
      c = c << 21 | c >>> 11;
      c = c + t | 0;
      return (t >>> 0) / 4294967296;
    };
    for (let i = 0; i < 20; i++) f();
    return f;
  }
  const inteiro = (rnd, n) => Math.floor(rnd() * n);
  function embaralhar(lista, rnd) {
    const a = [...lista];
    for (let i = a.length - 1; i > 0; i--) {
      const j = inteiro(rnd, i + 1);
      [a[i], a[j]] = [a[j], a[i]];
    }
    return a;
  }
  function novaSemente() {
    return [...crypto.getRandomValues(new Uint8Array(16))].map((x) => x.toString(16).padStart(2, "0")).join("");
  }
  const agrupar = (lista, f) => lista.reduce((m, x) => m.set(f(x), [...m.get(f(x)) || [], x]), new Map());
  function lugaresDaSala(sala) {
    const r = [];
    for (let f = 1; f <= sala.fileiras; f++) for (let c = 1; c <= sala.colunas; c++) if (sala.mapa[(f - 1) * sala.colunas + c - 1] === "1") r.push({ f, c });
    return r;
  }
  // Coloca as séries nas carteiras. contagem: Map(série -> quantidade). Devolve [{f, c, serie}] ou null.
  function montarSala(sala, contagem, versoes, rnd) {
    const cad = lugaresDaSala(sala), n = cad.length;
    const total = [...contagem.values()].reduce((s, x) => s + x, 0);
    if (total > n) return null;
    const viz = cad.map((a) => cad.map((b, j) => ({ j, df: Math.abs(a.f - b.f), dc: Math.abs(a.c - b.c) })).filter((v) => v.df <= 1 && v.dc <= 1 && v.df + v.dc > 0));
    const versao = (i) => (cad[i].f - 1) % versoes;
    const peso = (i, v) => versao(i) === versao(v.j) ? 1e3 : v.df + v.dc === 1 ? 10 : 4;
    const pesos = viz.map((vs, i) => vs.map((v) => peso(i, v)));
    const ordem = embaralhar([...contagem.keys()], rnd);
    for (let tentativa = 0; tentativa < 6; tentativa++) {
      // começo pela "zebra": as séries se repetem na fileira e a fileira seguinte começa duas séries à frente
      const est = new Array(n).fill(null), falta = new Map(contagem), k = Math.max(4, ordem.length);
      const giro = inteiro(rnd, k);
      for (const i of embaralhar(cad.map((_, i2) => i2), rnd)) {
        const s = ordem[(cad[i].c + 2 * cad[i].f + giro) % k];
        if (s !== void 0 && falta.get(s) > 0) {
          est[i] = s;
          falta.set(s, falta.get(s) - 1);
        }
      }
      const vagas = embaralhar(cad.map((_, i) => i).filter((i) => est[i] === null), rnd);
      for (const [s, q] of falta) for (let x = 0; x < q; x++) est[vagas.pop()] = s;
      const custoDe = (i, s) => s === null ? 0 : viz[i].reduce((t, v, x) => t + (est[v.j] === s ? pesos[i][x] : 0), 0);
      let custo = cad.reduce((t, _, i) => t + custoDe(i, est[i]), 0) / 2;
      let melhor = custo, copia = [...est], temp = 25;
      const passos = 400 * n;
      for (let p = 0; p < passos && melhor > 0; p++, temp = 25 * Math.pow(0.01, p / passos)) {
        const i = inteiro(rnd, n), j = inteiro(rnd, n);
        if (est[i] === est[j]) continue;
        const antes = custoDe(i, est[i]) + custoDe(j, est[j]);
        [est[i], est[j]] = [est[j], est[i]];
        const d = custoDe(i, est[i]) + custoDe(j, est[j]) - antes;
        if (d <= 0 || rnd() < Math.exp(-d / temp)) {
          custo += d;
          if (custo < melhor) {
            melhor = custo;
            copia = [...est];
          }
        } else [est[i], est[j]] = [est[j], est[i]];
      }
      if (melhor < 1e3) return { custo: melhor, lugares: cad.map((x, i) => ({ ...x, serie: copia[i], versao: versao(i) + 1 })).filter((x) => x.serie !== null) };
    }
    return null;
  }
  // Quantos alunos de cada série em cada sala, proporcional ao tamanho da sala.
  function repartir(grupos, salas, rnd) {
    const cap = salas.map((s) => lugaresDaSala(s).length), total = [...grupos.values()].reduce((t, g) => t + g.length, 0);
    const lug = cap.reduce((a, b) => a + b, 0);
    if (total > lug) return null;
    const ocup = salas.map(() => 0), partes = salas.map(() => new Map());
    const restos = [];
    for (const [s, g] of grupos) {
      let posto = 0;
      salas.forEach((_, i) => {
        const q = Math.floor(g.length * cap[i] / lug);
        partes[i].set(s, q);
        ocup[i] += q;
        posto += q;
      });
      for (let x = posto; x < g.length; x++) restos.push(s);
    }
    for (const s of embaralhar(restos, rnd)) {
      // sala com mais folga proporcional para esta série
      const cand = embaralhar(salas.map((_, i) => i).filter((i) => ocup[i] < cap[i]), rnd);
      cand.sort((a, b) => partes[a].get(s) / cap[a] - partes[b].get(s) / cap[b] || ocup[a] / cap[a] - ocup[b] / cap[b]);
      partes[cand[0]].set(s, partes[cand[0]].get(s) + 1);
      ocup[cand[0]]++;
    }
    return partes;
  }
  // alunos: [{id, serie}], salas: [{id, fileiras, colunas, mapa}], anterior: {matricula: sala_id} do dia de prova anterior
  function sortear({ alunos, salas, versoes, semente, anterior = {} }) {
    const porId = (a, b) => a.id < b.id ? -1 : a.id > b.id ? 1 : 0;
    const as = [...alunos].sort(porId), ss = [...salas].sort(porId);
    const cap = ss.reduce((t, s) => t + lugaresDaSala(s).length, 0);
    if (!as.length) return { erro: "Nenhum estudante ativo nas turmas escolhidas." };
    if (as.length > cap) return { erro: `Faltam lugares: são ${as.length} estudantes para ${cap} carteiras. Escolha mais salas.` };
    const rnd = gerador(semente), grupos = agrupar(as, (a) => a.serie);
    let montadas = null;
    for (let t = 0; t < 4 && !montadas; t++) {
      const partes = repartir(grupos, ss, rnd);
      const m = ss.map((s, i) => montarSala(s, partes[i], versoes, rnd));
      if (m.every(Boolean)) montadas = m;
    }
    if (!montadas) return { erro: `Não deu para separar todos os vizinhos com ${ss.length} sala(s) e ${versoes} ${versoes > 1 ? "versões" : "versão"} da prova. Escolha mais salas, misture mais séries ou use mais versões.` };
    const lugares = [];
    for (const [serie, g] of grupos) {
      const vagas = montadas.flatMap((m, i) => m.lugares.filter((l) => l.serie === serie).map((l) => ({ sala_id: ss[i].id, fileira: l.f, coluna: l.c, versao: l.versao })));
      const quem = embaralhar(g, rnd);
      // evita repetir a sala do dia anterior sempre que houver com quem trocar
      const repete = (k, v) => anterior[quem[k].id] === vagas[v].sala_id;
      for (let i = 0; i < quem.length; i++) {
        if (!repete(i, i)) continue;
        const ops = embaralhar(quem.map((_, j2) => j2).filter((j2) => j2 !== i && !repete(i, j2) && !repete(j2, i)), rnd);
        if (ops.length) [quem[i], quem[ops[0]]] = [quem[ops[0]], quem[i]];
      }
      quem.forEach((a, i) => lugares.push({ matricula_id: a.id, ...vagas[i] }));
    }
    return { lugares, resumo: conferir(lugares, as, anterior) };
  }
  function conferir(lugares, alunos, anterior = {}) {
    const serie = Object.fromEntries(alunos.map((a) => [a.id, a.serie]));
    let mesmaProva = 0, mesmaSerie = 0;
    for (const g of agrupar(lugares, (l) => l.sala_id).values()) {
      for (let i = 0; i < g.length; i++) for (let j = i + 1; j < g.length; j++) {
        if (Math.abs(g[i].fileira - g[j].fileira) > 1 || Math.abs(g[i].coluna - g[j].coluna) > 1 || serie[g[i].matricula_id] !== serie[g[j].matricula_id]) continue;
        mesmaSerie++;
        if (g[i].versao === g[j].versao) mesmaProva++;
      }
    }
    return { mesmaProva, mesmaSerie, repetemSala: lugares.filter((l) => anterior[l.matricula_id] === l.sala_id).length };
  }
  // horarios: [{inicio, fim, professor_id}] das turmas que fazem prova, no dia da semana. impedidos: professores da disciplina.
  function sortearFiscais({ horarios, impedidos, salas, inicio, fim, semente }) {
    const rnd = gerador(`${semente}:fiscais`), h5 = (x) => String(x).slice(0, 5);
    const ini = h5(inicio), ate = h5(fim), fora = new Set(impedidos);
    const hs = horarios.map((h) => ({ ...h, i: h5(h.inicio), f: h5(h.fim) })).filter((h) => h.i < ate && h.f > ini);
    // só corta onde um tempo de aula começa: a troca de fiscal acompanha o sinal
    const sinais = [...new Set([ini, ...hs.map((h) => h.i).filter((x) => x > ini)])].sort();
    // turno de menos de 20 minutos não compensa a troca: o fiscal do tempo seguinte já entra no começo
    const min = (x) => Number(x.slice(0, 2)) * 60 + Number(x.slice(3, 5));
    const cortes = [], refs = [];
    for (const x of sinais) {
      if (cortes.length && min(x) - min(cortes[cortes.length - 1]) < 20) refs[refs.length - 1] = x;
      else if (!cortes.length || min(ate) - min(x) >= 20) {
        cortes.push(x);
        refs.push(x);
      }
    }
    const saida = [];
    let antes = {};
    cortes.forEach((c, k) => {
      const f = cortes[k + 1] || ate, agora = {};
      // só entra quem teria aula com estas turmas naquele tempo
      const livres = new Set(hs.filter((h) => h.professor_id && !fora.has(h.professor_id) && h.i <= refs[k] && h.f > refs[k]).map((h) => h.professor_id));
      for (const s of salas) if (antes[s.id] && livres.has(antes[s.id])) {
        agora[s.id] = antes[s.id];
        livres.delete(antes[s.id]);
      }
      const fila = embaralhar([...livres].sort(), rnd);
      for (const s of embaralhar([...salas].sort((a, b) => a.id < b.id ? -1 : 1), rnd)) if (!agora[s.id]) agora[s.id] = fila.pop() || null;
      for (const s of salas) saida.push({ sala_id: s.id, inicio: c, fim: f, professor_id: agora[s.id] });
      antes = agora;
    });
    return saida;
  }
  // Mapa em texto: uma linha por fileira (a primeira é a da frente), X = carteira, ponto = espaço vazio.
  function lerMapa(texto) {
    const ls = String(texto || "").split(/[\n/]+/).map((l) => l.replace(/[\s|`]/g, "").toUpperCase()).filter(Boolean);
    if (!ls.length || ls.some((l) => !/^[X.O01_-]+$/.test(l))) return null;
    const colunas = Math.max(...ls.map((l) => l.length));
    if (ls.length > 15 || colunas > 12) return null;
    const mapa = ls.map((l) => l.padEnd(colunas, ".").replace(/[X1]/g, "#").replace(/[^#]/g, "0").replace(/#/g, "1")).join("");
    return mapa.includes("1") ? { fileiras: ls.length, colunas, mapa } : null;
  }
  const lugarTexto = (f, c) => `${String.fromCharCode(64 + c)}${f}`;
  return { sortear, sortearFiscais, conferir, lerMapa, lugaresDaSala, lugarTexto, novaSemente };
})();
if (typeof module !== "undefined") module.exports = CejaSorteio;
