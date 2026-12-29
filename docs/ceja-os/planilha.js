/* CEJA OS — leitura de planilhas de estudantes (Excel .xlsx, CSV, tabela HTML ou texto colado).
 * Tudo acontece no navegador: o arquivo não sai do computador; só os dados aproveitados são gravados. */
(function (raiz) {
  "use strict";
  class ErroPlanilha extends Error {}
  const erro = (m) => { throw new ErroPlanilha(m); };
  const LIMITE = 5e6, LIMITE_ABERTO = 6e7, MAX_LINHAS = 20000, MAX_COLUNAS = 200;
  const norm = (s) => String(s ?? "").normalize("NFKD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
  const limpo = (s) => String(s ?? "").replace(/[\u0000-\u001f\u00a0\u200b-\u200f\u202a-\u202e\ufeff]+/g, " ").replace(/\s+/g, " ").trim();
  const dois = (n) => String(n).padStart(2, "0");

  // ---------------------------------------------------------------- arquivo -> abas [{ nome, linhas: [[texto]] }]
  async function abrirZip(buf) {
    const v = new DataView(buf), u = new Uint8Array(buf);
    let f = buf.byteLength - 22;
    while (f >= 0 && v.getUint32(f, true) !== 0x06054b50) f--;
    if (f < 0) erro("O arquivo está incompleto ou danificado. Salve a planilha de novo e tente outra vez.");
    const arquivos = new Map();
    let p = v.getUint32(f + 16, true), abertos = 0;
    for (let i = v.getUint16(f + 10, true); i > 0 && p + 46 <= buf.byteLength && v.getUint32(p, true) === 0x02014b50; i--) {
      const nome = new TextDecoder().decode(u.subarray(p + 46, p + 46 + v.getUint16(p + 28, true)));
      arquivos.set(nome, { cifrado: v.getUint16(p + 8, true) & 1, metodo: v.getUint16(p + 10, true), tam: v.getUint32(p + 20, true), pos: v.getUint32(p + 42, true) });
      p += 46 + v.getUint16(p + 28, true) + v.getUint16(p + 30, true) + v.getUint16(p + 32, true);
    }
    return {
      tem: (n) => arquivos.has(n),
      async texto(n) {
        const a = arquivos.get(n);
        if (!a) return "";
        if (a.cifrado) erro("A planilha tem senha. Tire a senha, salve e tente de novo.");
        const ini = a.pos + 30 + v.getUint16(a.pos + 26, true) + v.getUint16(a.pos + 28, true), dados = u.subarray(ini, ini + a.tam);
        if (a.metodo === 0) return new TextDecoder().decode(dados);
        if (a.metodo !== 8) erro("Formato de compactação não reconhecido. Salve a planilha como .xlsx no Excel e tente de novo.");
        const leitor = new Blob([dados]).stream().pipeThrough(new DecompressionStream("deflate-raw")).getReader(), partes = [];
        for (;;) {
          const { done, value } = await leitor.read();
          if (done) break;
          abertos += value.length;
          if (abertos > LIMITE_ABERTO) { leitor.cancel(); erro("A planilha é grande demais. Deixe só a lista de estudantes e tente de novo."); }
          partes.push(value);
        }
        return new Blob(partes).text();
      },
    };
  }
  function xml(t) {
    if (/<!DOCTYPE/i.test(t.slice(0, 2000))) erro("Arquivo recusado por segurança. Salve a planilha de novo como .xlsx.");
    const d = new DOMParser().parseFromString(t, "application/xml");
    if (d.getElementsByTagName("parsererror").length) erro("Não consegui ler a planilha. Salve de novo como .xlsx e tente outra vez.");
    return d;
  }
  const filhos = (e, n) => [...e.getElementsByTagNameNS("*", n)];
  const numCol = (r) => { let n = 0; for (const c of r) { const k = c.charCodeAt(0) - 64; if (k < 1 || k > 26) break; n = n * 26 + k; } return n - 1; };
  function dataSerial(n, base1904) {
    const d = new Date(Date.UTC(1899, 11, 30) + Math.floor(n + (base1904 ? 1462 : 0)) * 864e5);
    return `${d.getUTCFullYear()}-${dois(d.getUTCMonth() + 1)}-${dois(d.getUTCDate())}`;
  }
  async function lerXlsx(buf) {
    const z = await abrirZip(buf);
    if (!z.tem("xl/workbook.xml")) erro(z.tem("content.xml") ? "Este arquivo é do LibreOffice (.ods). Use “Salvar como” e escolha Excel (.xlsx)." : "Este arquivo não é uma planilha do Excel.");
    const livro = xml(await z.texto("xl/workbook.xml")), rels = new Map(filhos(xml(await z.texto("xl/_rels/workbook.xml.rels")), "Relationship").map((r) => [r.getAttribute("Id"), r.getAttribute("Target")]));
    const textoDe = (e) => filhos(e, "t").filter((t) => t.parentNode.localName !== "rPh").map((t) => t.textContent).join("");
    const comuns = z.tem("xl/sharedStrings.xml") ? filhos(xml(await z.texto("xl/sharedStrings.xml")), "si").map(textoDe) : [];
    const base1904 = filhos(livro, "workbookPr").some((e) => /^(1|true)$/.test(e.getAttribute("date1904") || ""));
    // quais estilos são data ou hora
    const tipos = [];
    if (z.tem("xl/styles.xml")) {
      const est = xml(await z.texto("xl/styles.xml")), fm = new Map(filhos(est, "numFmt").map((e) => [e.getAttribute("numFmtId"), e.getAttribute("formatCode") || ""]));
      const xfs = filhos(est, "cellXfs")[0];
      for (const x of xfs ? filhos(xfs, "xf") : []) {
        const id = Number(x.getAttribute("numFmtId")), c = (fm.get(String(id)) || "").replace(/"[^"]*"|\[[^\]]*\]|\\./g, "").toLowerCase();
        tipos.push(id >= 14 && id <= 17 || id === 22 || /d|y/.test(c) ? "data" : id >= 18 && id <= 21 || /h/.test(c) ? "hora" : "");
      }
    }
    const abas = [];
    for (const s of filhos(livro, "sheet")) {
      if (/hidden/i.test(s.getAttribute("state") || "")) continue;
      const alvo = rels.get(s.getAttributeNS("http://schemas.openxmlformats.org/officeDocument/2006/relationships", "id") || s.getAttribute("r:id")) || "";
      const cam = alvo.startsWith("/") ? alvo.slice(1) : `xl/${alvo}`;
      if (!z.tem(cam)) continue;
      const d = xml(await z.texto(cam)), linhas = [];
      let n = -1;
      for (const r of filhos(d, "row")) {
        n = r.getAttribute("r") ? Number(r.getAttribute("r")) - 1 : n + 1;
        if (n >= MAX_LINHAS) break;
        const l = linhas[n] = [];
        let c = -1;
        for (const e of filhos(r, "c")) {
          c = e.getAttribute("r") ? numCol(e.getAttribute("r")) : c + 1;
          if (c >= MAX_COLUNAS) break;
          const t = e.getAttribute("t"), v = filhos(e, "v")[0]?.textContent ?? "";
          let x = v;
          if (t === "s") x = comuns[Number(v)] ?? "";
          else if (t === "inlineStr") x = textoDe(e);
          else if (t === "e") x = "";
          else if (t === "d") x = v.slice(0, 10);
          else if (t !== "str" && t !== "b" && v !== "" && Number.isFinite(Number(v))) {
            const k = tipos[Number(e.getAttribute("s"))], num = Number(v);
            if (k === "data" && num >= 1) x = dataSerial(num, base1904);
            else if (k === "hora" || k === "data") { const m = Math.round((num % 1) * 1440) % 1440; x = `${dois(Math.floor(m / 60))}:${dois(m % 60)}`; }
            else x = Number.isInteger(num) ? num.toFixed(0) : String(num);
          }
          l[c] = limpo(x);
        }
      }
      // células mescladas na vertical (ex.: a turma escrita uma vez para o grupo todo)
      for (const m of filhos(d, "mergeCell")) {
        const [a, b] = (m.getAttribute("ref") || "").split(":"), c = numCol(a), i = Number(a.replace(/\D/g, "")) - 1, f = Math.min(Number((b || a).replace(/\D/g, "")) - 1, MAX_LINHAS), v = linhas[i]?.[c];
        if (v) for (let k = i + 1; k <= f; k++) if (linhas[k]?.length && !linhas[k][c]) linhas[k][c] = v;
      }
      abas.push({ nome: s.getAttribute("name") || "", linhas: Array.from(linhas, (l) => Array.from(l || [], (x) => x || "")) });
    }
    return abas;
  }
  function deTexto(t, nome = "") {
    t = t.replace(/^\ufeff/, "").replace(/^sep=.\r?\n/i, "");
    const amostra = t.split(/\r?\n/).slice(0, 20).join("\n"), conta = (c) => amostra.split(c).length;
    const sep = conta("\t") > 1 ? "\t" : conta(";") >= conta(",") ? ";" : ",", linhas = [];
    let l = [], cel = "", aspas = false;
    for (let i = 0; i < t.length; i++) {
      const ch = t[i];
      if (aspas) {
        if (ch !== '"') cel += ch;
        else if (t[i + 1] === '"') { cel += '"'; i++; } else aspas = false;
      } else if (ch === '"' && !cel.trim()) { aspas = true; cel = ""; }
      else if (ch === sep) { l.push(limpo(cel)); cel = ""; }
      else if (ch === "\n" || ch === "\r") {
        if (ch === "\r" && t[i + 1] === "\n") i++;
        l.push(limpo(cel)); cel = ""; linhas.push(l); l = [];
        if (linhas.length > MAX_LINHAS) erro("A planilha é grande demais. Deixe só a lista de estudantes e tente de novo.");
      } else cel += ch;
    }
    if (cel || l.length) { l.push(limpo(cel)); linhas.push(l); }
    return [{ nome, linhas }];
  }
  function deHtml(t) {
    const d = new DOMParser().parseFromString(t, "text/html");
    const linhas = [...d.querySelectorAll("tr")].filter((r) => !r.querySelector("tr")).slice(0, MAX_LINHAS).map((r) => [...r.children].flatMap((c) => [limpo(c.textContent), ...Array(Math.min(50, Math.max(1, c.colSpan || 1)) - 1).fill("")]));
    if (!linhas.length) erro("Não encontrei uma tabela neste arquivo. Abra no Excel e salve como .xlsx.");
    return [{ nome: "", linhas }];
  }
  function textoDe(buf) {
    const b = new Uint8Array(buf, 0, Math.min(2, buf.byteLength));
    if (b[0] === 0xff && b[1] === 0xfe) return new TextDecoder("utf-16le").decode(buf);
    try { return new TextDecoder("utf-8", { fatal: true }).decode(buf); } catch { return new TextDecoder("windows-1252").decode(buf); }
  }
  async function ler(arq) {
    if (arq.size > LIMITE) erro("Arquivo grande demais (máximo de 5 MB). Deixe só a lista de estudantes e tente de novo.");
    if (!arq.size) erro("O arquivo está vazio.");
    const buf = await arq.arrayBuffer(), b = new Uint8Array(buf);
    if (b[0] === 0x50 && b[1] === 0x4b) return lerXlsx(buf);
    if (b[0] === 0xd0 && b[1] === 0xcf) erro("Esta planilha está no formato antigo do Excel (.xls) ou tem senha. No Excel, use “Salvar como”, escolha “Pasta de Trabalho do Excel (.xlsx)” e envie de novo. Outra saída: selecione a tabela, copie e cole aqui.");
    if (b[0] === 0x25 && b[1] === 0x50 || b[0] === 0xff && b[1] === 0xd8 || b[0] === 0x89 && b[1] === 0x50) erro("Isto é um PDF ou uma foto, não uma planilha. Peça à secretaria o arquivo do Excel, ou abra o PDF, copie a tabela e cole aqui.");
    const t = textoDe(buf);
    if (/<table|<html/i.test(t.slice(0, 5000))) return deHtml(t);
    if (t.includes("\u0000")) erro("Não reconheci este arquivo. Envie uma planilha do Excel (.xlsx) ou CSV.");
    return deTexto(t);
  }

  // ---------------------------------------------------------------- colunas
  const CAMPOS = { nome: "Nome do estudante", turma: "Turma", serie: "Série/ano", turno: "Turno", matricula: "Matrícula", numero: "Número da chamada", nascimento: "Data de nascimento", inicio: "Início na turma", responsavel: "Responsável", parentesco: "Parentesco", contato: "Telefone do responsável", situacao: "Situação" };
  function campoDe(rotulo) {
    const n = norm(rotulo);
    if (!n || n.length > 45) return null;
    if (/\b(mae|pai|responsave(l|is)|resp|filiacao)\b/.test(n)) {
      if (/tel|cel|fone|whats|contato/.test(n)) return "contato";
      if (/parentesco|grau|vinculo/.test(n)) return "parentesco";
      return /mail|cpf|rg|profiss|ender|nasc/.test(n) ? null : "responsavel";
    }
    if (/^(grau de )?parentesco$/.test(n)) return "parentesco";
    if (/^(telefones?|celular(es)?|whatsapp|contatos?|fone|tel)( [0-9])?$/.test(n)) return "contato";
    if (/\bnasc(imento)?\b|^dn$|^d n$|^aniversario$/.test(n)) return /local|cidade|municipio|\buf\b|estado|pais|certidao/.test(n) ? null : "nascimento";
    if (/^(situacao|status)( d[aoe] (aluno|estudante|matricula))?$/.test(n)) return "situacao";
    if (/^(data|dt)( d[ae])? (matricula|ingresso|inicio|entrada)$|^(inicio|ingresso|entrada)$/.test(n)) return "inicio";
    if (/^(turma|classe)s?\b/.test(n) || /^(serie|ano)( e)? turma$/.test(n) || n === "sala") return "turma";
    if (/^turno$|^periodo$/.test(n)) return "turno";
    if (/^(serie|ano|ano escolar|serie ano|ano serie|etapa)$/.test(n)) return "serie";
    if (/^(n |no |num |numero |cod |codigo )?(d[ae] )?matricula( d[oe] (aluno|estudante))?$|^(ra|rm|r a|r m|registro|prontuario|id)$|^(registro|cod|codigo|id)( d[oe])? (aluno|estudante|academico)$/.test(n)) return "matricula";
    if (/^(n|no|num|nr|numero|ord|ordem|chamada|(n|no|num|numero|nr)( d[ae])? (chamada|ordem))$/.test(n)) return "numero";
    if (/^(nome|nomes)( completo)?( (d[oae]s? )?((aluno|estudante|discente)s?|crianca)( [ao]s?)?)?( completo)?$|^(aluno|estudante|discente)s?( [ao]s?)?( nome)?$|^nome civil$|^relacao de (alunos|estudantes)$/.test(n)) return "nome";
    return null;
  }
  const NAO_NOME = /^(total|subtotal|quantidade|assinatura|observa|legenda|obs|data|professor|diretor|secretari|coordena|emitido|pagina|turma|serie|ensino|colegio|escola|centro|relacao|lista|ano letivo|masculino|feminino|meninos|meninas)\b/;
  const pareceNome = (s) => /^[\p{L}][\p{L}\p{M}'’´`.\- ]{2,119}$/u.test(s) && !NAO_NOME.test(norm(s));

  function data(v, americana) {
    v = String(v || "").trim();
    let m, a, me, d;
    if ((m = v.match(/^(\d{4})-(\d{1,2})-(\d{1,2})/))) [a, me, d] = [+m[1], +m[2], +m[3]];
    else if ((m = v.match(/^(\d{1,2})[/.\- ](\d{1,2})[/.\- ](\d{4}|\d{2})(?:\s|$)/))) {
      [d, me, a] = [+m[1], +m[2], +m[3]];
      if (americana) [d, me] = [me, d];
      if (a < 100) a += a > 40 ? 1900 : 2000;
    } else if (/^\d{8}$/.test(v)) [d, me, a] = [+v.slice(0, 2), +v.slice(2, 4), +v.slice(4)];
    else if (/^\d{5}$/.test(v) && +v > 14000 && +v < 60000) return dataSerial(+v);
    else return null;
    const x = new Date(Date.UTC(a, me - 1, d));
    return x.getUTCFullYear() === a && x.getUTCMonth() === me - 1 && x.getUTCDate() === d && a > 1900 && a < 2100 ? `${a}-${dois(me)}-${dois(d)}` : null;
  }
  const MIUDAS = new Set(["da", "de", "do", "das", "dos", "e", "di", "du", "del", "von", "van"]);
  function nomeBonito(s) {
    s = limpo(s);
    if (s !== s.toUpperCase() && s !== s.toLowerCase()) return s;
    return s.toLowerCase().split(" ").map((p, i) => i && MIUDAS.has(p) ? p : p.replace(/(^|[-'’])(\p{L})/gu, (_, a, b) => a + b.toUpperCase())).join(" ");
  }

  // ---------------------------------------------------------------- turmas
  function serieDe(t) {
    const s = String(t || "").normalize("NFKD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
    let m = s.match(/(?:^|\D)([1-9])\s*[oa°ª.]?\s*(serie|ano|em\b|medio)/);
    if (m) {
      const n = +m[1], medio = m[2] !== "ano" || /medio|\bem\b/.test(s);
      if (n >= 6) return { serie: `${n}º ano`, segmento: "EF2" };
      if (n <= 3 && (medio || !/fund/.test(s))) return { serie: `${n}ª série`, segmento: "EM" };
      return { serie: `${n}º ano`, segmento: "EF1" };
    }
    m = s.match(/(?:^|\D)(1[6-9]|2[1-3])\d{2}(?:\D|$)/); // padrão da escola: 1901 = 9º ano, 2101 = 1ª série
    if (m) return m[1][0] === "1" ? { serie: `${m[1][1]}º ano`, segmento: "EF2" } : { serie: `${m[1][1]}ª série`, segmento: "EM" };
    return null;
  }
  const turnoDe = (t) => { const n = norm(t); return /manha|matutin|^m$/.test(n) ? "manha" : /tarde|vespertin|^t$/.test(n) ? "tarde" : /noite|noturn|^n$/.test(n) ? "noite" : /integral|^i$/.test(n) ? "integral" : ""; };
  function acharTurma(texto, turmas) {
    const n = norm(texto), fichas = n.split(" "), junto = n.replace(/ /g, ""), cod = (t) => norm(t.codigo).replace(/ /g, "");
    const exata = turmas.find((t) => cod(t) === junto);
    if (exata) return { id: exata.id, certa: true };
    const dentro = turmas.filter((t) => cod(t).length > 1 && fichas.includes(cod(t)));
    if (dentro.length === 1) return { id: dentro[0].id, certa: true };
    const s = serieDe(texto), iguais = s ? turmas.filter((t) => serieDe(t.serie)?.serie === s.serie) : [];
    return iguais.length === 1 ? { id: iguais[0].id, certa: false } : null;
  }
  function sugerirTurma(texto, serie, turno) {
    const s = serieDe(serie) || serieDe(texto) || { serie: "", segmento: "" }, m = String(texto).match(/\b\d{3,4}\b/);
    let codigo = m ? m[0] : "";
    if (!codigo) {
      const letra = norm(texto).split(" ").filter((x) => /^[a-z]$/.test(x) && x !== "o").pop() || (norm(texto).match(/^\d([b-z])$/) || [])[1] || "";
      codigo = s.serie ? `${s.serie[0]}${letra.toUpperCase() || (/\ba\b/.test(norm(texto).replace(/\d ?a (serie|ano)/, "")) ? "A" : "")}` : norm(texto).replace(/ /g, "-").toUpperCase().slice(0, 12).replace(/-+$/, "");
    }
    return { codigo, serie: s.serie, segmento: s.segmento, turno: turnoDe(turno) || turnoDe(texto) || "manha" };
  }

  // ---------------------------------------------------------------- abas -> estudantes
  /** mapa: { campo: rótulo da coluna ou "" } escolhido por quem importa; sem ele, as colunas são reconhecidas sozinhas. */
  function interpretar(abas, { turmas = [], mapa = {}, turmaPadrao = "" } = {}) {
    const registros = [], colunas = new Map(), usadas = {};
    const ignoradas = [];
    const codigos = new Set(turmas.map((t) => norm(t.codigo).replace(/ /g, "")));
    const contexto = (l) => {
      const t = l.filter(Boolean).join(" ").slice(0, 200), n = norm(t);
      const m = t.match(/(?:turma|classe)\s*[:\-–]?\s*([\p{L}\d][^|;,()]{0,30})/iu);
      if (m) return limpo(m[1]).replace(/\s+(turno|per[ií]odo|sala|ano letivo|professor|manh[ãa]|tarde|noite).*$/i, "");
      if (codigos.has(n.replace(/ /g, ""))) return t;
      return l.filter(Boolean).length <= 2 && serieDe(t) && n.length <= 40 ? t : "";
    };
    for (const aba of abas) {
      const linhas = aba.linhas, nomeAba = /^(planilha|plan|sheet|folha|pagina|página)\s*\d*$/i.test(aba.nome) ? "" : aba.nome;
      const eCab = (l) => {
        const c = l.map(campoDe), cheias = l.filter(Boolean).length;
        return c.includes("nome") && (c.filter(Boolean).length > 1 || cheias === 1) || Object.values(mapa).some((r) => r && !/^Coluna [A-Z]+$/.test(r) && l.includes(r)) && c.filter(Boolean).length > 1;
      };
      let cab = null, rotulos = [], respons = [], ctx = "", contextoAba = nomeAba && (acharTurma(nomeAba, turmas)?.certa || serieDe(nomeAba) || /turma/i.test(nomeAba)) ? limpo(nomeAba.replace(/turma/i, "")) : "";
      const usar = (l) => {
        rotulos = l.map((x, i) => x || `Coluna ${letra(i)}`);
        const c = l.map(campoDe);
        cab = {};
        for (const k of Object.keys(CAMPOS)) {
          let i = c.indexOf(k);
          if (k === "responsavel") { const cand = c.flatMap((x, j) => x === k ? [j] : []), pr = (j) => /respons|\bresp\b/.test(norm(l[j])) ? 0 : /mae|filiacao/.test(norm(l[j])) ? 1 : 2; cand.sort((a, b) => pr(a) - pr(b)); i = cand[0] ?? -1; respons = cand; }
          cab[k] = i;
        }
        aplicarMapa();
      };
      const aplicarMapa = () => { for (const [k, r] of Object.entries(mapa)) cab[k] = r ? rotulos.indexOf(r) : -1; if ("responsavel" in mapa) respons = [cab.responsavel].filter((i) => i >= 0); };
      const temCab = linhas.some(eCab);
      let titulos = -1;
      if (!temCab) {
        // sem linha de títulos: descobre pelo conteúdo
        const larg = Math.max(0, ...linhas.slice(0, 200).map((l) => l.length)), col = (i) => linhas.slice(titulos + 1).map((l) => l[i] || "").filter(Boolean);
        titulos = linhas.slice(0, 30).findIndex((l) => l.filter(campoDe).length > 1); // há títulos, só o do nome não foi reconhecido
        if (titulos >= 0) usar(linhas[titulos]);
        else cab = Object.fromEntries(Object.keys(CAMPOS).map((k) => [k, -1]));
        rotulos = Array.from({ length: larg }, (_, i) => rotulos[i] || `Coluna ${letra(i)}`);
        const parte = (i, f) => { const v = col(i); return v.length ? v.filter(f).length / v.length : 0; };
        let melhor = 0;
        for (let i = 0; i < larg; i++) {
          const v = col(i), nomes = v.filter((x) => pareceNome(x) && x.includes(" ")).length;
          if (nomes > melhor && nomes / v.length > 0.6) { melhor = nomes; cab.nome = i; }
        }
        for (let i = 0; i < larg; i++) if (cab.nome >= 0 && !Object.values(cab).includes(i)) {
          const v = col(i), unicos = new Set(v).size;
          if (cab.nascimento < 0 && parte(i, (x) => !/^\d{8}$/.test(x) && data(x)) > 0.7) cab.nascimento = i;
          else if (cab.turma < 0 && parte(i, (x) => acharTurma(x, turmas)?.certa || serieDe(x)) > 0.7 && unicos <= v.length / 2) cab.turma = i;
          else if (cab.numero < 0 && parte(i, (x) => /^\d{1,2}$/.test(x)) > 0.9) cab.numero = i;
          else if (cab.matricula < 0 && unicos === v.length && parte(i, (x) => /^\d{4,15}$/.test(x)) > 0.9) cab.matricula = i;
        }
        aplicarMapa();
      }
      const guardarColunas = (l) => rotulos.forEach((r, i) => { const x = colunas.get(r) || []; if (l[i] && x.length < 3 && !x.includes(l[i])) x.push(l[i]); colunas.set(r, x); });
      const antes = registros.length;
      linhas.forEach((l, i) => {
        if (!l.some(Boolean)) return;
        if (temCab && eCab(l)) { usar(l); return; }
        if (i === titulos) return;
        if (!cab || i < titulos) { ctx = contexto(l) || ctx; return; }
        const g = (k) => cab[k] >= 0 ? l[cab[k]] || "" : "", nome = g("nome"), cheias = l.filter(Boolean).length;
        const novo = contexto(l);
        if (novo && !pareceNome(nome) && !(nome && g("turma"))) { ctx = novo; return; }
        if (!nome || !pareceNome(nome) && (cheias < 3 && !g("turma") || NAO_NOME.test(norm(nome)))) {
          if (cheias > 1) ignoradas.push({ onde: `${abas.length > 1 && aba.nome ? `${aba.nome}, ` : ""}linha ${i + 1}`, texto: l.filter(Boolean).join(" · ").slice(0, 80) });
          return;
        }
        guardarColunas(l);
        for (const k of Object.keys(CAMPOS)) if (cab[k] >= 0) usadas[k] ??= rotulos[cab[k]];
        const t = g("turma"), s = g("serie"), tt = t && (/^\w{1,2}$/.test(t) || !/\d/.test(t)) && s ? `${s} ${t}` : t || (ctx || contextoAba) || s;
        const ir = respons.find((i) => l[i]) ?? -1, rot = norm(rotulos[ir] || ""); // responsável legal; se vazio, a mãe; depois o pai
        registros.push({ i: registros.length, onde: `${abas.length > 1 && aba.nome ? `${aba.nome}, ` : ""}linha ${i + 1}`, nome: nomeBonito(nome), valido: pareceNome(nome), matricula: g("matricula"), turmaTexto: limpo(tt) || turmaPadrao, serie: s, turno: g("turno"),
          numero: g("numero"), nascimentoTexto: g("nascimento"), inicioTexto: g("inicio"), responsavel: nomeBonito((l[ir] || "").split(/\s*[/;]\s*/)[0]), parentesco: limpo(g("parentesco")).toLowerCase() || (/respons/.test(rot) ? "" : /\bmae\b/.test(rot) ? "mãe" : /\bpai\b/.test(rot) ? "pai" : ""),
          contato: g("contato").replace(/\D/g, ""), situacao: g("situacao") });
      });
      if (registros.length === antes) for (const r of rotulos) if (!colunas.has(r)) colunas.set(r, linhas.map((l) => l[rotulos.indexOf(r)]).filter(Boolean).slice(0, 3));
    }
    // 05/23/2011: só é data americana se a coluna inteira concordar
    const partes = registros.map((r) => r.nascimentoTexto.match(/^(\d{1,2})[/.-](\d{1,2})[/.-]\d{2,4}$/)).filter(Boolean), americana = partes.some((m) => +m[2] > 12) && !partes.some((m) => +m[1] > 12);
    for (const r of registros) { r.nascimento = data(r.nascimentoTexto, americana); r.inicio = data(r.inicioTexto, americana); }
    const textos = new Map();
    for (const r of registros) { const k = norm(r.turmaTexto); if (!textos.has(k)) textos.set(k, { chave: k, texto: r.turmaTexto, serie: r.serie, turno: r.turno, n: 0 }); textos.get(k).n++; }
    return { registros, colunas: [...colunas].map(([rotulo, exemplos]) => ({ rotulo, exemplos })), usadas, turmas: [...textos.values()], ignoradas };
  }
  function letra(i) { let s = ""; for (i++; i > 0; i = Math.floor((i - 1) / 26)) s = String.fromCharCode(65 + (i - 1) % 26) + s; return s; }

  // ---------------------------------------------------------------- confere com o que já está no sistema
  /** escolha: Map chave da turma -> { id, codigo } · alunos: [{ id, nome, matricula, nascimento, turma_id }] já cadastrados
   *  Devolve cada registro com: estado (novo | igual | muda | troca | fora), motivo, avisos e a linha pronta para o banco. */
  function cruzar(registros, { escolha, alunos, ano, hoje }) {
    const porMat = new Map(alunos.map((a) => [a.matricula, a])), porNome = new Map(), noArquivo = new Set(registros.map((r) => r.matricula).filter(Boolean)), vistas = new Map(), seq = new Map(), nomesTurma = new Map(), usados = new Set();
    for (const a of alunos) { const k = norm(a.nome); porNome.set(k, [...porNome.get(k) || [], a]); }
    const idade = (n) => { const [a, m, d] = n.split("-").map(Number), [ha, hm, hd] = hoje.split("-").map(Number); return ha - a - (hm < m || hm === m && hd < d ? 1 : 0); };
    const gerar = (t) => {
      const pre = `${String(ano).slice(2)}${t.codigo.replace(/[^A-Za-z0-9]/g, "")}`;
      let n = seq.get(pre);
      if (n === undefined) n = Math.max(0, ...alunos.filter((a) => a.matricula.startsWith(pre)).map((a) => Number(a.matricula.slice(pre.length)) || 0));
      do n++; while (porMat.has(pre + dois(n)) || noArquivo.has(pre + dois(n)));
      seq.set(pre, n);
      return pre + dois(n);
    };
    return registros.map((r) => {
      const s = { ...r, avisos: [], estado: "fora", motivo: "" }, t = escolha.get(norm(r.turmaTexto)), fora = (m) => { s.motivo = m; return s; };
      if (/transf|cancel|evad|desist|trancad|inativ|exclu|remanej/.test(norm(r.situacao))) return fora(`na planilha está como “${r.situacao}”`);
      if (!r.valido) return fora("o nome tem números ou símbolos");
      if (!t) return fora(r.turmaTexto ? `falta escolher a turma de “${r.turmaTexto}”` : "sem turma");
      s.turma = t;
      let mat = r.matricula.replace(/\s+/g, "").replace(/^['’]/, "");
      if (mat && !/^[A-Za-z0-9./-]{1,30}$/.test(mat)) return fora(`matrícula inválida: “${r.matricula}”`);
      const kn = norm(r.nome);
      let a = mat ? porMat.get(mat) : null;
      if (a) {
        const p = norm(a.nome).split(" "), q = kn.split(" ");
        if (p[0] !== q[0] && !(r.nascimento && r.nascimento === a.nascimento)) return fora(`a matrícula ${mat} já é de ${a.nome}`);
      } else {
        // sem matrícula (ou com número diferente): procura a mesma pessoa pelo nome, com nascimento ou turma iguais
        const c = (porNome.get(kn) || []).filter((x) => !usados.has(x.id) && !noArquivo.has(x.matricula) && (r.nascimento && x.nascimento ? r.nascimento === x.nascimento : x.turma_id === t.id || !x.turma_id || !mat));
        if (c.length > 1) return fora("há mais de um estudante com este nome no sistema; informe a matrícula");
        if (c.length) { a = c[0]; if (mat) s.avisos.push(`já está no sistema com a matrícula ${a.matricula}, que foi mantida`); mat = a.matricula; }
      }
      const kt = `${kn}|${t.id || t.codigo}|${r.nascimento || ""}`;
      if (mat && vistas.has(mat) || nomesTurma.has(kt) && (!r.matricula || nomesTurma.get(kt) === mat)) return fora("repetido na planilha");
      if (!mat) { mat = gerar(t); s.gerada = true; }
      vistas.set(mat, 1);
      nomesTurma.set(kt, r.matricula ? mat : "");
      if (a) usados.add(a.id);
      s.matricula = mat;
      if (r.nascimentoTexto && !r.nascimento) s.avisos.push(`data de nascimento não reconhecida: “${r.nascimentoTexto}”`);
      let nasc = r.nascimento;
      if (nasc && (nasc > hoje || idade(nasc) < 5 || idade(nasc) > 90)) { s.avisos.push(`data de nascimento improvável: ${nasc.split("-").reverse().join("/")}`); nasc = null; }
      s.nascimento = nasc;
      if (!nasc && !a?.nascimento && !s.avisos.length) s.semNascimento = true;
      if (!kn.includes(" ")) s.avisos.push("só o primeiro nome");
      const num = /^\d{1,3}$/.test(r.numero) && +r.numero > 0 ? +r.numero : null;
      s.aluno = a || null;
      s.linha = { linha: r.i, matricula: mat, nome: s.nome, turma: t.codigo, numero: num === null ? "" : String(num), nascimento: nasc || "", inicio: r.inicio && r.inicio.slice(0, 4) === String(ano) ? r.inicio : "" };
      if (a && a.turma_id && a.turma_id !== t.id) { s.estado = "troca"; s.turmaAntiga = a.turma_id; }
      else if (!a) s.estado = "novo";
      else s.estado = a.turma_id && a.nome === s.nome && (!nasc || nasc === a.nascimento) && (num === null || num === a.numero) ? "igual" : "muda";
      return s;
    });
  }
  /** Responsáveis: mesmo nome + mesmo telefone = a mesma pessoa (irmãos). Só o nome igual não basta: vira pergunta. */
  function agruparResponsaveis(lista) {
    const g = new Map(), duvidas = new Map();
    for (const x of lista) {
      const n = pareceNome(x.responsavel) && x.responsavel.includes(" ") ? norm(x.responsavel) : "", tel = x.contato && x.contato.length >= 8 ? x.contato.slice(-8) : "", k = n && tel ? `${n}|${tel}` : `#${x.i}`;
      if (!g.has(k)) g.set(k, { chave: k, nomeNorm: n, nome: n ? x.responsavel : "", itens: [] });
      g.get(k).itens.push(x);
    }
    for (const x of g.values()) if (x.nomeNorm) duvidas.set(x.nomeNorm, [...duvidas.get(x.nomeNorm) || [], x]);
    return { grupos: [...g.values()], duvidas: [...duvidas.values()].filter((d) => d.length > 1) };
  }
  const paraCsv = (abas) => (abas.find((a) => a.linhas.some((l) => l.some(Boolean))) || { linhas: [] }).linhas.filter((l) => l.some(Boolean)).map((l) => l.map((c) => /[;"\n]/.test(c) ? `"${c.replace(/"/g, '""')}"` : c).join(";")).join("\n");

  raiz.Planilha = { ler, deTexto, interpretar, cruzar, acharTurma, sugerirTurma, agruparResponsaveis, paraCsv, nomeBonito, data, norm, CAMPOS, ErroPlanilha };
})(typeof window !== "undefined" ? window : globalThis);
if (typeof module !== "undefined") module.exports = globalThis.Planilha;
