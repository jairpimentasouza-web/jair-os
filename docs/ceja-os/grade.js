"use strict";
// CEJA OS — motor da grade de horários. Roda no navegador e só usa identificadores e horários.
// Método: coloca primeiro as aulas mais difíceis e, quando não há lugar, remaneja as outras em cadeia; depois melhora a grade aos poucos
// (menos janelas, preferências, aulas espalhadas na semana). Nunca aceita choque de professor ou turma, nem horário bloqueado.
var CejaGrade = (() => {
  const DIA = ["", "segunda", "terça", "quarta", "quinta", "sexta", "sábado"];
  const PESO = { buraco: 40, janela: 5, evitar: 4, presenca: 1.5, vizinho: 1, mesmoDia: 3, recreio: 1 };
  const minutos = (h) => Number(h.slice(0, 2)) * 60 + Number(h.slice(3, 5));
  const cruza = (a, b, c, d) => a < d && b > c;

  // p = { turmas: [{ id, codigo, tempos: [[ini, fim]], dias: [n1..n6] }], tds: [{ id, turma, prof, nome, aulas, geminadas }],
  //       profs: [{ id, nome, maxDia, bloqueios: [{ dia, ini, fim, tipo }], externas: [{ dia, ini, fim, turma }] }] }  (minutos)
  // aulas = [{ td, dia, t, fixa }], um item por tempo; t começa em 0
  function criar(p, aulas = []) {
    const turmas = new Map(p.turmas.map((t) => [t.id, { ...t, cel: Array.from({ length: 7 }, () => Array(t.tempos.length).fill(null)) }]));
    const profs = new Map(p.profs.map((x) => [x.id, { ...x, dia: Array.from({ length: 7 }, () => []) }]));
    const e = { turmas, profs, tds: new Map(), blocos: [] };
    let n = 0;
    for (const x of p.tds) {
      const turma = turmas.get(x.turma), uteis = turma.dias.filter(Boolean).length || 1;
      const td = { ...x, turma, prof: profs.get(x.prof) || null, blocos: [], limDia: Math.max(x.geminadas ? 2 : 1, Math.ceil(x.aulas / uteis)) };
      e.tds.set(x.id, td);
      const postas = aulas.filter((a) => a.td === x.id && a.dia >= 1 && a.dia <= 6 && a.t >= 0 && a.t < turma.dias[a.dia - 1]).sort((a, b) => a.dia - b.dia || a.t - b.t).slice(0, x.aulas);
      let g = x.geminadas, falta = x.aulas;
      const novo = (tam, dia, t, fixa) => {
        const b = { id: n++, td, tam, dia: 0, t: 0, fixa: false, ejetado: 0 };
        td.blocos.push(b);
        e.blocos.push(b);
        falta -= tam;
        if (dia) b.querer = [dia, t, fixa];
      };
      for (let i = 0; i < postas.length; i++) {
        const a = postas[i], b = postas[i + 1];
        if (g > 0 && b && b.dia === a.dia && b.t === a.t + 1) {
          novo(2, a.dia, a.t, a.fixa || b.fixa);
          g--;
          i++;
        } else novo(1, a.dia, a.t, a.fixa);
      }
      while (falta > 0) novo(g-- > 0 && falta >= 2 ? 2 : 1);
    }
    for (const b of [...e.blocos].sort((a, c) => Number(c.querer?.[2] || 0) - Number(a.querer?.[2] || 0))) {
      if (!b.querer) continue;
      const [dia, t, fixa] = b.querer;
      delete b.querer;
      if (celulas(b, dia, t).some((x) => x)) continue;
      por(b, dia, t);
      b.fixa = !!fixa;
    }
    return e;
  }
  const celulas = (b, dia, t) => b.td.turma.cel[dia].slice(t, t + b.tam);
  const faixa = (b, t) => [b.td.turma.tempos[t][0], b.td.turma.tempos[t + b.tam - 1][1]];
  function por(b, dia, t) {
    b.dia = dia;
    b.t = t;
    [b.ini, b.fim] = faixa(b, t);
    for (let i = 0; i < b.tam; i++) b.td.turma.cel[dia][t + i] = b;
    if (b.td.prof) b.td.prof.dia[dia].push(b);
  }
  function tirar(b) {
    if (!b.dia) return;
    for (let i = 0; i < b.tam; i++) if (b.td.turma.cel[b.dia][b.t + i] === b) b.td.turma.cel[b.dia][b.t + i] = null;
    if (b.td.prof) b.td.prof.dia[b.dia].splice(b.td.prof.dia[b.dia].indexOf(b), 1);
    b.dia = 0;
  }
  // O que impede o bloco de ir para lá: motivo definitivo (nao) ou aulas que precisariam sair (sai)
  function impedimento(b, dia, t, proibidos) {
    const turma = b.td.turma, pr = b.td.prof;
    if (t + b.tam > turma.dias[dia - 1]) return { nao: b.tam > 1 && t < turma.dias[dia - 1] ? "não cabem as duas aulas juntas" : "a turma não tem este tempo" };
    const [ini, fim] = faixa(b, t), sai = new Set();
    if (pr) {
      for (const x of pr.bloqueios) if (x.tipo === "bloqueado" && x.dia === dia && cruza(ini, fim, x.ini, x.fim)) return { nao: `${pr.nome} não pode neste horário` };
      for (const x of pr.externas) if (x.dia === dia && cruza(ini, fim, x.ini, x.fim)) return { nao: `${pr.nome} já tem aula na turma ${x.turma}` };
      for (const x of pr.dia[dia]) if (x !== b && cruza(ini, fim, x.ini, x.fim)) sai.add(x);
    }
    for (const x of celulas(b, dia, t)) if (x && x !== b) sai.add(x);
    let noDia = b.tam;
    for (const x of b.td.blocos) if (x !== b && x.dia === dia && !sai.has(x)) {
      noDia += x.tam;
      if (noDia > b.td.limDia) {
        sai.add(x);
        noDia -= x.tam;
      }
    }
    if (pr && pr.maxDia) {
      let soma = b.tam + pr.externas.filter((x) => x.dia === dia).length;
      const outros = pr.dia[dia].filter((x) => x !== b && !sai.has(x));
      for (const x of outros) soma += x.tam;
      for (const x of outros.sort((a, c) => Number(a.fixa) - Number(c.fixa) || a.ejetado - c.ejetado)) {
        if (soma <= pr.maxDia) break;
        sai.add(x);
        soma -= x.tam;
      }
      if (soma > pr.maxDia) return { nao: `${pr.nome} passaria do limite de ${pr.maxDia} aulas no dia` };
    }
    for (const x of sai) if (x.fixa || proibidos?.has(x)) return { nao: `a aula de ${x.td.nome} (${x.td.turma.codigo}) está travada`, travada: true };
    return { sai: [...sai] };
  }
  // ---------- qualidade
  const buracos = (turma, dia) => {
    const c = turma.cel[dia];
    let u = c.length - 1, n = 0;
    while (u >= 0 && !c[u]) u--;
    for (let i = 0; i < u; i++) if (!c[i]) n++;
    return n;
  };
  function janelas(pr, dia) {
    const l = [...pr.dia[dia], ...pr.externas.filter((x) => x.dia === dia)].sort((a, b) => a.ini - b.ini);
    let n = 0;
    for (let i = 1; i < l.length; i++) {
      const vao = l[i].ini - l[i - 1].fim;
      // almoço entre turnos não é janela
      if (vao >= 40 && !(l[i - 1].fim <= 13 * 60 + 30 && l[i].ini >= 12 * 60 + 30)) n += Math.max(1, Math.round(vao / 50));
    }
    return n;
  }
  const evitadas = (pr, dia) => pr.bloqueios.filter((x) => x.tipo === "evitar" && x.dia === dia).reduce((n, x) => n + pr.dia[dia].reduce((a, b) => a + b.td.turma.tempos.slice(b.t, b.t + b.tam).filter(([i, f]) => cruza(i, f, x.ini, x.fim)).length, 0), 0);
  function custoProf(pr, dia) {
    if (!pr.dia[dia].length) return 0;
    return PESO.presenca + PESO.janela * janelas(pr, dia) + PESO.evitar * evitadas(pr, dia);
  }
  function custoTd(td) {
    let c = 0;
    const l = td.blocos.filter((b) => b.dia);
    for (let i = 0; i < l.length; i++) {
      if (l[i].tam > 1 && td.turma.tempos[l[i].t + 1][0] - td.turma.tempos[l[i].t][1] > 5) c += PESO.recreio;
      for (let j = i + 1; j < l.length; j++) {
        const d = Math.abs(l[i].dia - l[j].dia);
        if (d === 0) c += PESO.mesmoDia;
        else if (d === 1 && td.blocos.length <= 3) c += PESO.vizinho;
      }
    }
    return c;
  }
  // custo só do que um conjunto de mudanças pode afetar
  function custoLocal(afeta) {
    let c = 0;
    for (const [td, dias] of afeta) c += custoTd(td);
    const t = new Map(), p = new Map();
    for (const [td, dias] of afeta) for (const d of dias) {
      t.set(td.turma, (t.get(td.turma) || new Set()).add(d));
      if (td.prof) p.set(td.prof, (p.get(td.prof) || new Set()).add(d));
    }
    for (const [x, ds] of t) for (const d of ds) c += PESO.buraco * buracos(x, d);
    for (const [x, ds] of p) for (const d of ds) c += custoProf(x, d);
    return c;
  }
  function custo(e) {
    let c = 0;
    for (const t of e.turmas.values()) for (let d = 1; d < 7; d++) c += PESO.buraco * buracos(t, d);
    for (const p of e.profs.values()) for (let d = 1; d < 7; d++) c += custoProf(p, d);
    for (const td of e.tds.values()) c += custoTd(td);
    return c;
  }
  function resumo(e) {
    const r = { pendentes: 0, colocadas: 0, janelas: 0, buracos: 0, evitar: 0, conflitos: conflitos(e) };
    for (const b of e.blocos) b.dia ? r.colocadas += b.tam : r.pendentes += b.tam;
    for (const t of e.turmas.values()) for (let d = 1; d < 7; d++) r.buracos += buracos(t, d);
    for (const p of e.profs.values()) for (let d = 1; d < 7; d++) {
      if (p.dia[d].length) r.janelas += janelas(p, d);
      r.evitar += evitadas(p, d);
    }
    return r;
  }
  // conflitos já existentes (ex.: o professor da disciplina mudou depois da montagem)
  function conflitos(e) {
    const r = [];
    for (const b of e.blocos) {
      if (!b.dia) continue;
      const i = impedimento(b, b.dia, b.t);
      if (i.nao && !i.travada) r.push({ bloco: b, motivo: i.nao });
      else if (i.travada || i.sai.length) {
        const pr = b.td.prof, x = pr && pr.dia[b.dia].find((y) => y !== b && cruza(b.ini, b.fim, y.ini, y.fim));
        r.push({ bloco: b, motivo: x ? `${pr.nome} também está na turma ${x.td.turma.codigo}` : `aulas demais de ${b.td.nome} no mesmo dia` });
      }
    }
    return r;
  }
  const aulas = (e) => e.blocos.filter((b) => b.dia).flatMap((b) => Array.from({ length: b.tam }, (_, i) => ({ td: b.td.id, dia: b.dia, t: b.t + i, fixa: b.fixa })));
  const foto = (e) => e.blocos.map((b) => [b.dia, b.t, b.fixa]);
  function voltar(e, f) {
    for (const b of e.blocos) tirar(b);
    e.blocos.forEach((b, i) => {
      if (f[i][0]) por(b, f[i][0], f[i][1]);
      b.fixa = f[i][2];
    });
  }
  function posicoes(b) {
    const r = [], n = b.td.turma.dias;
    for (let d = 1; d < 7; d++) for (let t = 0; t + b.tam <= n[d - 1]; t++) r.push([d, t]);
    return r;
  }
  // ---------- mudança com remanejamento em cadeia: devolve os movimentos feitos, ou null (e deixa tudo como estava)
  function mover(b, dia, t, fundo = 3, limite = 1500) {
    const antes = new Map(), presos = new Set([b]), orc = { n: limite };
    const guarda = (x) => antes.has(x) || antes.set(x, [x.dia, x.t]);
    const desfaz = (marca) => {
      const l = [...antes].slice(marca);
      for (const [x] of l) tirar(x);
      for (const [x, [d, h]] of l) {
        if (d) por(x, d, h);
        antes.delete(x);
      }
    };
    const tenta = (x, d, h, nivel) => {
      const i = impedimento(x, d, h, presos);
      if (i.nao || i.sai.length && nivel <= 0 || i.sai.length > 3) return false;
      const marca = antes.size;
      guarda(x);
      tirar(x);
      for (const y of i.sai) {
        guarda(y);
        tirar(y);
      }
      por(x, d, h);
      const novos = i.sai.filter((y) => !presos.has(y));
      for (const y of i.sai) presos.add(y);
      const ok = i.sai.every((y) => {
        const ops = [];
        for (const [d2, h2] of posicoes(y)) {
          if (--orc.n < 0) return false;
          const k = impedimento(y, d2, h2, presos);
          if (!k.nao && (k.sai.length === 0 || nivel > 1)) ops.push([k.sai.length, d2, h2]);
        }
        ops.sort((a, c) => a[0] - c[0]);
        // entre os lugares livres, o melhor; depois, os que exigem mexer em mais alguém
        const livres = ops.filter((o) => !o[0]).map((o) => {
          por(y, o[1], o[2]);
          const c = custoLocal(new Map([[y.td, [o[1]]]]));
          tirar(y);
          return [c, o[1], o[2]];
        }).sort((a, c) => a[0] - c[0]);
        if (livres.length) {
          por(y, livres[0][1], livres[0][2]);
          return true;
        }
        for (const [, d2, h2] of ops.slice(0, 6)) if (tenta(y, d2, h2, nivel - 1)) return true;
        return false;
      });
      if (!ok) {
        desfaz(marca);
        for (const y of novos) presos.delete(y);
      }
      return ok;
    };
    if (!tenta(b, dia, t, fundo)) return null;
    return [...antes].filter(([x, [d, h]]) => x.dia !== d || x.t !== h).map(([x, [d, h]]) => ({ bloco: x, de: d ? [d, h] : null, para: [x.dia, x.t] }));
  }
  function reverter(movs) {
    for (const m of movs) tirar(m.bloco);
    for (const m of movs) if (m.de) por(m.bloco, m.de[0], m.de[1]);
  }
  // Para cada lugar da turma: pode, pode com troca, ou não pode (e por quê)
  function opcoesDe(e, b) {
    const r = [], n = b.td.turma.dias, base = custo(e);
    for (let d = 1; d < 7; d++) for (let t = 0; t < n[d - 1]; t++) {
      if (b.dia === d && b.t === t) continue;
      const i = impedimento(b, d, t);
      if (i.nao) {
        r.push({ dia: d, t, tipo: "nao", motivo: i.nao });
        continue;
      }
      const movs = mover(b, d, t);
      if (!movs) {
        r.push({ dia: d, t, tipo: "nao", motivo: "não há para onde levar as aulas que sairiam daqui" });
        continue;
      }
      const delta = custo(e) - base;
      reverter(movs);
      // trocar uma aula por outra igual não muda nada
      const lugar = (k) => movs.map((m) => `${m.bloco.td.id}|${m.bloco.tam}|${m[k]}`).sort().join();
      if (lugar("de") === lugar("para")) {
        r.push({ dia: d, t, tipo: "nao", motivo: "já é a mesma disciplina; a troca não mudaria nada" });
        continue;
      }
      r.push({ dia: d, t, tipo: movs.length > 1 ? "troca" : "livre", delta, movs: movs.map((m) => ({ bloco: m.bloco.id, de: m.de, para: m.para })), nota: delta + (movs.length - 1) * 2 });
    }
    return r;
  }
  // ---------- conferência antes de gerar: por que não caberia
  function conferir(e) {
    const r = [];
    const erro = (texto) => r.push({ grave: true, texto }), alerta = (texto) => r.push({ grave: false, texto });
    const pode = (td, d, t) => !td.prof || ![...td.prof.bloqueios.filter((x) => x.tipo === "bloqueado"), ...td.prof.externas].some((x) => x.dia === d && cruza(td.turma.tempos[t][0], td.turma.tempos[t][1], x.ini, x.fim));
    for (const t of e.turmas.values()) {
      const l = [...e.tds.values()].filter((x) => x.turma === t && x.aulas), soma = l.reduce((a, x) => a + x.aulas, 0), cabe = t.dias.reduce((a, b) => a + b, 0);
      if (!l.length) alerta(`Turma ${t.codigo}: nenhuma disciplina com aulas por semana.`);
      else if (soma > cabe) erro(`Turma ${t.codigo}: são ${soma} aulas por semana para ${cabe} tempos.`);
      else if (soma < cabe) alerta(`Turma ${t.codigo}: ${soma} aulas para ${cabe} tempos; ${cabe - soma} ficam livres no fim dos dias.`);
      const semProf = l.filter((x) => !x.prof).map((x) => x.nome);
      if (semProf.length) alerta(`Turma ${t.codigo}: sem professor em ${semProf.join(", ")}. A grade sai, mas sem conferir choques dessas aulas.`);
      if (soma > cabe) continue;
      // emparelhamento aula × tempo: mostra o grupo de disciplinas que não cabe nos horários dos seus professores
      const vagas = t.dias.flatMap((n, d) => Array.from({ length: n }, (_, h) => [d + 1, h])), dono = vagas.map(() => null);
      let falhou = null;
      for (const td of l) for (let k = 0; k < td.aulas && !falhou; k++) {
        const visto = new Set(), tds = new Set();
        const acha = (x) => {
          tds.add(x);
          return vagas.some(([d, h], v) => {
            if (visto.has(v) || !pode(x, d, h)) return false;
            visto.add(v);
            if (dono[v] && !acha(dono[v])) return false;
            dono[v] = x;
            return true;
          });
        };
        if (!acha(td)) falhou = [tds, visto.size];
      }
      if (falhou) {
        const nomes = [...falhou[0]], quer = nomes.reduce((a, x) => a + x.aulas, 0);
        erro(`Turma ${t.codigo}: ${nomes.map((x) => `${x.nome} (${x.prof?.nome || "sem professor"})`).join(" + ")} ${nomes.length > 1 ? "precisam" : "precisa"} de ${quer} tempos, mas só há ${falhou[1]} em que ${nomes.length > 1 ? "esses professores podem" : "o professor pode"}.`);
      }
    }
    for (const p of e.profs.values()) {
      const l = [...e.tds.values()].filter((x) => x.prof === p && x.aulas), soma = l.reduce((a, x) => a + x.aulas, 0);
      if (!soma) continue;
      let cabe = 0;
      for (let d = 1; d < 7; d++) {
        // maior número de aulas sem sobreposição no dia, entre os tempos das turmas que ele atende
        const f = [];
        for (const t of new Set(l.map((x) => x.turma))) t.tempos.slice(0, t.dias[d - 1]).forEach((x, h) => pode({ prof: p, turma: t }, d, h) && f.push(x));
        f.sort((a, b) => a[1] - b[1]);
        let fim = 0, n = 0;
        for (const [a, b] of f) if (a >= fim) {
          fim = b;
          n++;
        }
        cabe += p.maxDia ? Math.min(n, Math.max(0, p.maxDia - p.externas.filter((x) => x.dia === d).length)) : n;
      }
      if (soma > cabe) erro(`${p.nome}: tem ${soma} aulas por semana e só ${cabe} tempos possíveis, contando bloqueios e limite por dia.`);
      else if (soma >= cabe - 1 && cabe > 4) alerta(`${p.nome}: ${soma} aulas para ${cabe} tempos possíveis. Está quase sem folga, o que dificulta a grade.`);
    }
    for (const td of e.tds.values()) {
      const dias = td.turma.dias.filter((n, i) => Array.from({ length: n }, (_, h) => h).some((h) => pode(td, i + 1, h))).length;
      if (td.aulas > dias * td.limDia) erro(`${td.nome} na ${td.turma.codigo}: ${td.aulas} aulas não cabem em ${dias} dia(s) possíveis (até ${td.limDia} por dia). Use aulas duplas ou libere mais dias.`);
    }
    return r;
  }
  // ---------- gerar
  const respiro = () => new Promise((ok) => setTimeout(ok));
  async function gerar(e, { refazer = false, ms = 12e3, acaso = Math.random, progresso = () => {}, parar = () => false } = {}) {
    const t0 = Date.now(), decorrido = () => Date.now() - t0;
    if (refazer) for (const b of e.blocos) if (!b.fixa) tirar(b);
    for (const { bloco } of conflitos(e)) if (!bloco.fixa && bloco.dia && (impedimento(bloco, bloco.dia, bloco.t).nao || impedimento(bloco, bloco.dia, bloco.t).sai.length)) tirar(bloco);
    const pos = new Map(e.blocos.map((b) => [b, posicoes(b).filter(([d, t]) => {
      const i = impedimento(b, d, t);
      return !i.nao || i.travada;
    })]));
    const fila = e.blocos.filter((b) => !b.dia);
    const carga = (b) => b.td.prof ? b.td.prof.dia.reduce((a, l) => a + l.length, 0) + fila.filter((x) => x.td.prof === b.td.prof).length : 0;
    const dif = new Map(fila.map((b) => [b, pos.get(b).length / b.tam - carga(b)]));
    fila.sort((a, b) => dif.get(a) - dif.get(b));
    let melhor = foto(e), falta = fila.reduce((a, b) => a + b.tam, 0), passo = Date.now(), semSaida = new Set();
    const pausa = async (fase) => {
      if (Date.now() - passo < 40) return;
      progresso({ fase, falta, parte: Math.min(1, decorrido() / ms), resumo: resumo(e) });
      await respiro();
      passo = Date.now();
    };
    // 1) encaixar tudo
    while (fila.length && decorrido() < ms * 0.7 && !parar()) {
      const b = fila.shift();
      let bom = null, nota = Infinity;
      for (const [d, t] of pos.get(b)) {
        const i = impedimento(b, d, t);
        if (i.nao) continue;
        let v = acaso() * 0.5;
        for (const x of i.sai) v += 8 * x.tam + 3 * x.ejetado;
        if (v > nota + 12) continue;
        if (!i.sai.length) {
          por(b, d, t);
          v += 0.15 * custoLocal(new Map([[b.td, [d]]]));
          tirar(b);
        }
        if (v < nota) {
          nota = v;
          bom = [d, t, i.sai];
        }
      }
      if (!bom) semSaida.add(b);
      else {
        for (const x of bom[2]) {
          tirar(x);
          x.ejetado++;
          fila.push(x);
        }
        por(b, bom[0], bom[1]);
      }
      const f = [...fila, ...semSaida].reduce((a, x) => a + x.tam, 0);
      if (f < falta) {
        falta = f;
        melhor = foto(e);
      }
      await pausa("encaixar");
    }
    if (fila.length) voltar(e, melhor);
    // 2) melhorar sem nunca criar choque
    const moveis = e.blocos.filter((b) => b.dia && !b.fixa);
    let atual = custo(e), menor = atual;
    melhor = foto(e);
    const ini2 = decorrido();
    while (moveis.length && menor > 0 && decorrido() < ms && !parar()) {
      for (let k = 0; k < 60; k++) {
        const temp = 5 * (1 - (decorrido() - ini2) / Math.max(1, ms - ini2)) ** 2 + 0.05;
        const b = moveis[Math.floor(acaso() * moveis.length)], ps = pos.get(b), alvo = ps[Math.floor(acaso() * ps.length)];
        if (!alvo || alvo[0] === b.dia && alvo[1] === b.t) continue;
        const movs = mover(b, alvo[0], alvo[1], 2, 120);
        if (!movs) continue;
        const af = new Map();
        for (const m of movs) af.set(m.bloco.td, (af.get(m.bloco.td) || new Set()).add(m.de[0]).add(m.para[0]));
        const depois = custoLocal(af);
        reverter(movs);
        const antes = custoLocal(af), delta = depois - antes;
        if (delta <= 0 || acaso() < Math.exp(-delta / temp)) {
          for (const m of movs) tirar(m.bloco);
          for (const m of movs) por(m.bloco, m.para[0], m.para[1]);
          atual += delta;
          if (atual < menor - 1e-6) {
            menor = atual;
            melhor = foto(e);
          }
        }
      }
      await pausa("melhorar");
    }
    voltar(e, melhor);
    // última chance para o que sobrou: remanejamento em cadeia mais fundo
    for (const b of e.blocos) if (!b.dia) posicoes(b).some(([d, t]) => mover(b, d, t, 4, 4e3));
    return resumo(e);
  }
  function aplicar(e, movs) {
    const l = movs.map((m) => ({ b: e.blocos[m.bloco], ...m }));
    for (const m of l) tirar(m.b);
    for (const m of l) if (m.para) por(m.b, m.para[0], m.para[1]);
  }
  return { DIA, minutos, criar, aulas, foto, voltar, resumo, conflitos, opcoesDe, conferir, gerar, aplicar, tirar, buracos, janelas, custo };
})();
if (typeof module !== "undefined") module.exports = CejaGrade;
