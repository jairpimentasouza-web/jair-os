#!/usr/bin/env node
// Banco de Questões da Poliedro (pmais-questoes.p4ed.com) com a conta do professor.
//
// Uso:
//   node poliedro_questoes.js materias                      matérias e quantidade de questões
//   node poliedro_questoes.js fontes [palavras]             bancas e vestibulares (ex.: fontes uerj)
//   node poliedro_questoes.js assuntos <matéria> [assunto > subassunto]   árvore de assuntos, nível a nível
//   node poliedro_questoes.js buscar <pasta> --materia Física [filtros]   traz as questões
//     --assunto "Eletromagnetismo > Magnetismo"   caminho como aparece em `assuntos`
//     --fonte "uerj|enem"     bancas (cada uma por palavras que identifiquem uma só)
//     --vestibulares          reparte entre as principais bancas (ENEM, FUVEST, UERJ, UNICAMP, ITA, EsPCEx…)
//     --dificuldade "Muito Fácil|Fácil|Intermediário|Difícil|Muito Difícil"
//     --tipo "Simples Escolha|Dissertativa|Somatório|Verdadeiro ou Falso"   --serie "2ª Série"
//     --com-figura            só as que têm figura, gráfico ou tabela
//     --limite N              padrão 20, máximo 300 por execução
//     --ja-tenho arquivo.txt  ids que já estão no acervo, um por linha: são pulados
//
//   node poliedro_questoes.js montar <pasta> <id,id,...> --saida spec.json
//     questões escolhidas no formato do gerador de provas (mater_provas.py gerar); falta preencher o cabeçalho
//   node poliedro_questoes.js gravar <pasta>   guarda no acervo do Jair OS (texto, HTML literal e figuras), sem repetir
//
// Saída de `buscar` na pasta:
//   questoes.json   enunciado literal em HTML e em texto, alternativas, gabarito, resolução, assunto, banca, ano
//   figuras/        imagens originais, na resolução em que a Poliedro as guarda
//   cartoes/        cada questão renderizada em PNG de alta resolução (sem gabarito), com fórmulas e gráficos
// A pasta acumula: uma nova busca nela só traz questões que ainda não estão lá.
//
// Uso restrito às aulas do professor. Não publique nem revenda este conteúdo: é da Poliedro e das bancas.
// Credenciais, stdout e códigos de saída: iguais aos de poliedro_livro.js. Requer pandoc e playwright.
const { spawnSync } = require('child_process');
const crypto = require('crypto');
const fs = require('fs');
const path = require('path');
const { PARALELO, DIA, Falha, simplificar, limpo, contem, emParalelo, lerCache, gravarCache, gravar, pedir, api } = require('./poliedro_sessao.js');

const BANCO = '/banco-questoes';
const MAXIMO = 300;
const PAGINA = 50;
const PUBLICADA = 1;
const resumo = dados => crypto.createHash('sha256').update(dados).digest('hex');

// ---------------------------------------------------------------- filtros

const vazio = () => ({ status: PUBLICADA, bnccs: [], traditionals: [], enems: [], difficulties: [], formats: [],
  grades: [], knowledgeAreas: [], segments: [], sources: [], createdByMe: false, search: '' });

async function materias() {
  const nome = 'questoes-materias.json';
  let lista = lerCache(nome, DIA);
  if (!lista) {
    lista = (await api(`${BANCO}/bff/questions/traditional-subject-filter`, { grades: [], knowledgeAreas: [], status: PUBLICADA }))
      .traditionalSubjects.map(m => ({ nome: m.value, questoes: m.count }));
    gravarCache(nome, lista);
  }
  return lista;
}

async function fontes() {
  const nome = 'questoes-fontes.json';
  let lista = lerCache(nome, DIA);
  if (!lista) {
    lista = (await api(`${BANCO}/bff/questions/source-filter`, vazio())).sources
      .map(f => ({ nome: f.value, questoes: f.count })).sort((a, b) => b.questoes - a.questoes);
    gravarCache(nome, lista);
  }
  return lista;
}

function escolher(lista, pedido, rotulo) {
  if (lista.some(i => i.nome === pedido)) return pedido;
  const exato = lista.filter(i => simplificar(i.nome) === simplificar(pedido) || simplificar(i.nome.split(' - ')[0]) === simplificar(pedido));
  const achados = exato.length ? exato : lista.filter(i => contem(i.nome, pedido.split(/\s+/)));
  if (achados.length === 1) return achados[0].nome;
  throw new Falha(6, achados.length ? `"${pedido}" corresponde a ${achados.length} opções de ${rotulo}` : `${rotulo} "${pedido}" não existe no banco`,
    { opcoes: (achados.length ? achados : lista).slice(0, 40).map(i => i.nome) });
}

const niveis = codigos => codigos.map((code, i) => ({ level: i + 1, code }));

async function subassuntos(materia, caminho) {
  const r = await api(`${BANCO}/bff/questions/filters/traditional/${encodeURIComponent(materia)}/levels`, {
    ...vazio(), level: caminho.length + 1, traditionals: [{ subject: materia, levels: niveis(caminho) }],
  });
  const lista = Array.isArray(r) ? r : Object.values(r).find(Array.isArray) || [];
  return lista.map(n => ({ nome: n.value ?? n.label ?? n.code, questoes: n.count }));
}

async function resolverAssunto(materia, texto) {
  const caminho = [];
  for (const parte of texto.split('>').map(limpo).filter(Boolean)) {
    caminho.push(escolher(await subassuntos(materia, caminho), parte, caminho.length ? `assunto em ${caminho.join(' > ')}` : `assunto de ${materia}`));
  }
  return caminho;
}

// ---------------------------------------------------------------- HTML -> texto

// Marcação do gerador de provas: ^{ }, _{ }, **negrito**, *itálico* e \( LaTeX \).
function converter(htmls) {
  const entrada = htmls.map((h, i) => `<div id="trecho-${i}">${h || ''}</div>`).join('\n');
  const r = spawnSync('pandoc', ['-f', 'html', '-t', 'json'], { input: entrada, maxBuffer: 1 << 28, encoding: 'utf8' });
  if (r.status !== 0) throw new Falha(1, `o pandoc não converteu os enunciados (${r.error?.code || limpo(r.stderr).slice(0, 120)})`);
  const literal = t => t.replace(/[*^_]/g, '\\$&');
  const envolver = (a, t, z) => (t.trim() ? t.replace(/^(\s*)([\s\S]*?)(\s*)$/, `$1${a}$2${z}$3`) : t);
  const linha = nos => (nos || []).map(({ t, c }) => {
    switch (t) {
      case 'Str': return literal(c);
      case 'Space': case 'SoftBreak': return ' ';
      case 'LineBreak': return '\n';
      case 'Strong': return envolver('**', linha(c), '**');
      case 'Emph': return envolver('*', linha(c), '*');
      case 'Superscript': return `^{${linha(c)}}`;
      case 'Subscript': return `_{${linha(c)}}`;
      case 'Math': return `\\(${c[1].trim()}\\)`;
      case 'Image': return '[figura]';
      case 'Quoted': return c[0].t === 'DoubleQuote' ? `“${linha(c[1])}”` : `‘${linha(c[1])}’`;
      case 'Code': return literal(c[1]);
      case 'Span': case 'Link': case 'Cite': return linha(c[1]);
      case 'Underline': case 'Strikeout': case 'SmallCaps': return linha(c);
      default: return '';
    }
  }).join('');
  const linhasDaTabela = c => [...(c[3]?.[1] || []), ...c[4].flatMap(corpo => [...corpo[2], ...corpo[3]]), ...(c[5]?.[1] || [])]
    .map(l => l[1].map(cel => blocos(cel[4]).join(' ')).join(' | '));
  const blocos = bs => (bs || []).flatMap(({ t, c }) => {
    switch (t) {
      case 'Para': case 'Plain': return [linha(c)];
      case 'Header': return [linha(c[2])];
      case 'Div': return blocos(c[1]);
      case 'BlockQuote': return blocos(c);
      case 'BulletList': return c.map(i => `• ${blocos(i).join('\n')}`);
      case 'OrderedList': return c[1].map((i, n) => `${c[0][0] + n}. ${blocos(i).join('\n')}`);
      case 'LineBlock': return [c.map(linha).join('\n')];
      case 'Table': case 'Figure': return t === 'Table' ? [linhasDaTabela(c).join('\n')] : blocos(c[2]);
      case 'CodeBlock': return [literal(c[1])];
      default: return [];
    }
  }).map(x => x.replace(/\u00a0/g, ' ').replace(/[ \t]+/g, ' ').trim()).filter(Boolean);
  const saida = htmls.map(() => '');
  for (const { t, c } of JSON.parse(r.stdout).blocks) {
    const id = t === 'Div' && /^trecho-(\d+)$/.exec(c[0][0]);
    if (id) saida[+id[1]] = blocos(c[1]).join('\n\n');
  }
  return saida;
}

const enderecosDeImagem = html => [...String(html || '').matchAll(/<img\b[^>]*?\ssrc\s*=\s*("([^"]*)"|'([^']*)')/gi)]
  .map(m => (m[2] ?? m[3]).replace(/&amp;/g, '&').trim()).filter(Boolean);

// ---------------------------------------------------------------- questões

function separarFiguras(alternativas) {
  if (alternativas.length < 2 || new Set(alternativas).size !== 1) return null;
  const imagens = alternativas[0].match(/<img\b[^>]*>/gi) || [];
  const soFiguras = !alternativas[0].replace(/<[^>]*>|&nbsp;|\s/gi, '');
  return soFiguras && imagens.length === alternativas.length && new Set(imagens).size === imagens.length ? imagens.map(i => `<p>${i}</p>`) : null;
}

function normalizar(q) {
  const campo = q.conteudo?.campos || [];
  const origem = q.origem?.externos?.find(e => e.fonte && e.fonte !== 'Indefinido');
  const codigos = (origem?.subniveis || []).map(n => n.codigo).filter(Boolean);
  const ano = codigos.find(c => /^(19|20)\d\d$/.test(c));
  const classe = q.classificacao?.tradicionais?.[0];
  const caminho = [...(classe?.niveis || [])].sort((a, b) => a.nivel - b.nivel).map(n => n.codigo);
  const alternativas = campo.flatMap(c => c.alternativas || []).sort((a, b) => a.ordem - b.ordem);
  const formato = campo[0]?.formato || '';
  const certas = alternativas.filter(a => a.correta);
  let gabarito = '';
  if (formato === 'Simples Escolha') gabarito = certas.length === 1 ? certas[0].label || String.fromCharCode(65 + alternativas.indexOf(certas[0])) : '';
  else if (formato === 'Somatório') gabarito = certas.length ? String(certas.reduce((s, a) => s + (a.valorNominal || 0), 0)) : '';
  else if (formato === 'Verdadeiro ou Falso') gabarito = alternativas.map(a => (a.correta ? 'V' : 'F')).join('');
  const html = {
    enunciado: campo.map(c => [c.textoIntrodutorio, c.enunciado?.corpo].filter(Boolean).join('\n')).join('\n'),
    alternativas: alternativas.map(a => a.corpo || ''),
    resolucao: q.conteudo?.resolucao?.corpo || '',
  };
  // Defeito conhecido do banco: cada alternativa traz as figuras de todas. A ordem delas é a das alternativas.
  const separadas = separarFiguras(html.alternativas);
  if (separadas) { html.alternativas_original = html.alternativas[0]; html.alternativas = separadas; }
  const visual = html.enunciado + html.alternativas.join(' ');
  return {
    id: q.aggregatedId, materia: classe?.disciplina || '', assunto: caminho, formato, dificuldade: q.complexidade || '',
    series: q.ano || [], etapa: q.etapa || '',
    banca: origem ? origem.fonte : 'Poliedro', ano: ano ? +ano : null, prova: codigos.filter(c => c !== ano),
    enem: (q.classificacao?.enems || []).map(e => e.codigo), bncc: (q.classificacao?.bnccs || []).map(b => b.codigoHabilidade),
    gabarito, tem_tabela: /<table\b/i.test(visual), figuras: [...new Set(enderecosDeImagem(visual))].map(url => ({ url })),
    alternativas: alternativas.map((a, i) => ({ letra: a.label || String.fromCharCode(65 + i), correta: !!a.correta, ...(formato === 'Somatório' ? { valor: a.valorNominal } : {}) })),
    html,
  };
}

const VESTIBULARES = ['ENEM', 'FUVEST', 'UERJ', 'UNICAMP', 'VUNESP', 'UFPR', 'UFRGS', 'UECE', 'UDESC', 'UNIFESP', 'ITA', 'IME', 'AFA', 'EsPCEx', 'EFOMM', 'EEAR'];
const PAGINAS_SEM_RESULTADO = 20;

// Reparte o limite entre as bancas; o que uma não tiver, as outras completam.
async function coletarPorBanca(filtro, bancas, limite, conhecidos, serve) {
  if (bancas.length < 2) return coletar({ ...filtro, sources: bancas.map(source => ({ source, levels: [] })) }, limite, conhecidos, serve);
  const partes = [];
  await emParalelo(bancas, PARALELO, async (source, i) => {
    partes[i] = await coletar({ ...filtro, sources: [{ source, levels: [] }] }, Math.min(limite, Math.ceil(limite / bancas.length) * 3), conhecidos, serve);
  });
  const questoes = new Map();
  for (let i = 0; questoes.size < limite && partes.some(p => i < p.questoes.length); i++) {
    for (const p of partes) if (i < p.questoes.length && questoes.size < limite) questoes.set(p.questoes[i].id, p.questoes[i]);
  }
  return { total: partes.reduce((n, p) => n + p.total, 0), questoes: [...questoes.values()] };
}

async function coletar(filtro, limite, conhecidos, serve) {
  const achadas = new Map();
  let total = 0, vazias = 0;
  for (let page = 1; achadas.size < limite; page++) {
    const antes = achadas.size;
    const r = await api(`${BANCO}/api/v1/questions`, { ...filtro, aggregatedId: [], createdByMe: null, sort: 1, usageFilter: 1, limit: PAGINA, page });
    total = r.currentAmount;
    for (const q of (r.questions || []).map(normalizar)) {
      if (achadas.size < limite && q.id && q.html.enunciado && !conhecidos.has(q.id) && serve(q)) achadas.set(q.id, q);
    }
    vazias = achadas.size > antes ? 0 : vazias + 1;
    if (!r.questions?.length || page >= r.totalPages || vazias >= PAGINAS_SEM_RESULTADO + conhecidos.size / PAGINA) break;
  }
  return { total, questoes: [...achadas.values()] };
}

// ---------------------------------------------------------------- figuras e cartões

const TIPOS = [['89504e47', 'png'], ['ffd8ff', 'jpg'], ['47494638', 'gif'], ['52494646', 'webp']];
function tipoDaImagem(dados) {
  const hexa = dados.toString('hex', 0, 4);
  return TIPOS.find(([a]) => hexa.startsWith(a))?.[1] || (/^\s*(<\?xml[\s\S]*?)?<svg\b/i.test(dados.toString('utf8', 0, 600)) ? 'svg' : null);
}

async function baixarFigura(url, pasta) {
  let dados;
  if (url.startsWith('data:')) {
    const m = /^data:image\/[\w.+-]+;base64,([\s\S]+)$/.exec(url);
    if (!m) return { erro: 'imagem embutida em formato desconhecido' };
    dados = Buffer.from(m[1], 'base64');
  } else {
    if (!/^https?:\/\//i.test(url)) return { erro: 'endereço inválido' };
    try {
      const r = await pedir(url, { prazo: 20000 }, 2);
      if (!r.ok) return { erro: `HTTP ${r.status}` };
      dados = Buffer.from(await r.arrayBuffer());
    } catch (e) { return { erro: e.message }; }
  }
  const tipo = tipoDaImagem(dados);
  if (!tipo) return { erro: 'não é uma imagem' };
  const sha256 = resumo(dados);
  const arquivo = path.join('figuras', `${sha256.slice(0, 20)}.${tipo}`);
  if (!fs.existsSync(path.join(pasta, arquivo))) gravar(path.join(pasta, arquivo), dados);
  return { arquivo, sha256, bytes: dados.length };
}

const ESTILO = `body{margin:0;background:#fff;color:#000;font:16px/1.45 Arial,"Liberation Sans",sans-serif}
.q{width:720px;padding:20px 24px;box-sizing:border-box;overflow:hidden}.q img{max-width:100%;height:auto}
.q p{margin:0 0 10px}math{font-size:1.18em}.q table{border-collapse:collapse;max-width:100%}.q td,.q th{border:1px solid #444;padding:4px 8px}
.fonte{font-weight:bold;margin-bottom:8px}.alt{display:flex;gap:8px;margin-top:6px}.alt p{margin:0}.alt>div{min-width:0}.alt>span{white-space:nowrap}`;
const MIME = { png: 'image/png', jpg: 'image/jpeg', gif: 'image/gif', webp: 'image/webp', svg: 'image/svg+xml' };
const seguro = t => String(t).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

const semVazios = html => html.replace(/(<p[^>]*>(\s|&nbsp;|<br\s*\/?>)*<\/p>\s*)+$/i, '');

function cartaoHtml(q) {
  const fonte = [q.banca.split(' - ')[0], q.ano].filter(Boolean).join(' ');
  const alternativas = q.alternativas.map((a, i) => {
    const rotulo = q.formato === 'Somatório' ? String(a.valor).padStart(2, '0') : q.formato === 'Verdadeiro ou Falso' ? '(  )' : `${a.letra.toLowerCase()})`;
    return `<div class="alt"><span>${seguro(rotulo)}</span><div>${q.html.alternativas[i]}</div></div>`;
  });
  return `<!doctype html><meta charset="utf-8"><style>${ESTILO}</style><div class="q"><div class="fonte">(${seguro(fonte)})</div>${semVazios(q.html.enunciado)}${alternativas.join('')}</div>`;
}

// O HTML vem de terceiros: roda sem JavaScript e sem rede; só entram as figuras já baixadas.
async function renderizar(questoes, pasta) {
  const { chromium } = require('playwright');
  const navegador = await chromium.launch();
  try {
    const contexto = await navegador.newContext({ viewport: { width: 760, height: 900 }, deviceScaleFactor: 3, javaScriptEnabled: false });
    const local = new Map(questoes.flatMap(q => q.figuras.filter(f => f.arquivo).map(f => [f.url, f])));
    await contexto.route('**/*', rota => {
      const u = rota.request().url();
      const f = local.get(u) || local.get(decodeURI(u)) || [...local.values()].find(x => { try { return new URL(x.url).href === u; } catch { return false; } });
      if (!f) return rota.abort();
      return rota.fulfill({ body: fs.readFileSync(path.join(pasta, f.arquivo)), contentType: MIME[path.extname(f.arquivo).slice(1)] });
    });
    await emParalelo(await Promise.all(Array.from({ length: Math.min(4, questoes.length) }, () => contexto.newPage())), 4, async (pagina, n) => {
      for (let i = n; i < questoes.length; i += 4) {
        const q = questoes[i];
        await pagina.setContent(cartaoHtml(q), { waitUntil: 'load', timeout: 20000 });
        q.cartao = path.join('cartoes', `${q.id}.png`);
        await pagina.locator('.q').screenshot({ path: path.join(pasta, q.cartao) });
      }
    });
  } finally { await navegador.close(); }
}

// ---------------------------------------------------------------- comandos

async function comandoBuscar([pasta], o) {
  if (!pasta || !(o.materia || o.fonte || o.vestibulares)) throw new Falha(1, 'uso: node poliedro_questoes.js buscar <pasta> --materia <matéria> [filtros] (ou --fonte <banca>)');
  const limite = o.limite === undefined ? 20 : Number(o.limite);
  if (!Number.isInteger(limite) || limite < 1 || limite > MAXIMO) throw new Falha(1, `--limite deve ser um número de 1 a ${MAXIMO}`);
  if (o.assunto && !o.materia) throw new Falha(1, '--assunto precisa de --materia');
  const pedidas = o.fonte ? o.fonte.split('|').map(limpo).filter(Boolean) : o.vestibulares ? VESTIBULARES : [];
  const [materia, bancas] = await Promise.all([
    o.materia ? materias().then(l => escolher(l, o.materia, 'matéria')) : null,
    pedidas.length ? fontes().then(l => pedidas.map(p => escolher(l, p, 'banca'))) : [],
  ]);
  const caminho = o.assunto ? await resolverAssunto(materia, o.assunto) : [];
  const lista = v => (v ? v.split('|').map(limpo).filter(Boolean) : []);
  const filtro = {
    ...vazio(), traditionals: materia ? [{ subject: materia, levels: niveis(caminho) }] : [],
    difficulties: lista(o.dificuldade), formats: lista(o.tipo), grades: lista(o.serie),
  };
  const arquivo = path.join(pasta, 'questoes.json');
  const acervo = fs.existsSync(arquivo) ? JSON.parse(fs.readFileSync(arquivo, 'utf8')).questoes : [];
  const conhecidos = new Set(acervo.map(q => q.id));
  if (o['ja-tenho']) for (const id of fs.readFileSync(o['ja-tenho'], 'utf8').match(/\d+/g) || []) conhecidos.add(+id);
  const { total, questoes } = await coletarPorBanca(filtro, bancas, limite, conhecidos, q => !o['com-figura'] || q.figuras.length > 0 || q.tem_tabela);
  if (!questoes.length) throw new Falha(6, 'nenhuma questão nova com esses filtros', { no_banco: total });

  for (const p of ['figuras', 'cartoes']) fs.mkdirSync(path.join(pasta, p), { recursive: true });
  const figuras = questoes.flatMap(q => q.figuras);
  await emParalelo(figuras, PARALELO, async f => Object.assign(f, await baixarFigura(f.url, pasta)));
  const textos = converter(questoes.flatMap(q => [q.html.enunciado, q.html.resolucao, ...q.html.alternativas]));
  let i = 0;
  for (const q of questoes) {
    q.enunciado = textos[i++];
    q.resolucao = textos[i++];
    for (const a of q.alternativas) a.texto = textos[i++];
    q.pendencias = [
      ...(q.figuras.some(f => f.erro) ? ['figura original indisponível'] : []),
      ...(!q.gabarito && q.alternativas.length ? ['sem gabarito'] : []),
      ...(q.html.alternativas_original ? ['figuras das alternativas separadas automaticamente: conferir a ordem'] : []),
      ...(new Set(q.html.alternativas).size < q.alternativas.length ? ['alternativas repetidas na origem'] : []),
      ...(q.alternativas.some(a => !a.texto) ? ['alternativa vazia'] : []),
    ];
  }
  await renderizar(questoes, pasta);
  gravar(arquivo, JSON.stringify({ questoes: [...acervo, ...questoes] }, null, 1));
  const contar = f => questoes.reduce((m, q) => ({ ...m, [f(q)]: (m[f(q)] || 0) + 1 }), {});
  return {
    no_banco: total, novas: questoes.length, na_pasta: acervo.length + questoes.length, arquivo,
    com_figura: questoes.filter(q => q.figuras.length).length, com_pendencia: questoes.filter(q => q.pendencias.length)
      .map(q => `${q.id}: ${q.pendencias.join(', ')}`),
    por_banca: contar(q => q.banca.split(' - ')[0]), por_dificuldade: contar(q => q.dificuldade || 'sem dificuldade'),
  };
}

// Largura impressa: a que a figura tem no site (96 dpi), até 15 cm. Como as originais têm pouca resolução,
// vão para a prova ampliadas com suavização a 300 dpi; o original fica intacto em figuras/.
const AMPLIAR = `
import sys, json
from pathlib import Path
from PIL import Image
saida = {}
for f in sys.argv[2:]:
    im = Image.open(f)
    px = im.width
    cm = min(px / 96 * 2.54, 15)
    alvo = max(round(cm / 2.54 * 300), px)
    im = im.convert("RGBA")
    fundo = Image.new("RGBA", im.size, "white")
    fundo.alpha_composite(im)
    im = fundo.convert("RGB")
    if alvo > px:
        im = im.resize((alvo, round(im.height * alvo / px)), Image.LANCZOS)
    destino = Path(sys.argv[1]) / (Path(f).stem + ".png")
    im.save(destino, optimize=True)
    saida[f] = {"arquivo": str(destino), "largura_cm": int(cm * 10) / 10, "px": px}
print(json.dumps(saida))`;
function prepararParaImpressao(pasta, arquivos) {
  if (!arquivos.length) return {};
  const destino = path.resolve(pasta, 'figuras', 'impressao');
  fs.mkdirSync(destino, { recursive: true });
  const r = spawnSync('python3', ['-c', AMPLIAR, destino, ...arquivos], { encoding: 'utf8', maxBuffer: 1 << 26 });
  if (r.status !== 0) throw new Falha(1, `não foi possível preparar as figuras: ${limpo(r.stderr).slice(-150)}`);
  return JSON.parse(r.stdout);
}

function comandoMontar([pasta, ids], o) {
  if (!pasta || !ids || !o.saida) throw new Falha(1, 'uso: node poliedro_questoes.js montar <pasta> <id,id,...> --saida spec.json');
  const acervo = new Map(JSON.parse(fs.readFileSync(path.join(pasta, 'questoes.json'), 'utf8')).questoes.map(q => [String(q.id), q]));
  const pedidos = ids.split(',').map(limpo).filter(Boolean);
  const faltam = pedidos.filter(id => !acervo.has(id));
  if (faltam.length) throw new Falha(6, `questões que não estão na pasta: ${faltam.join(', ')}`);
  const avisos = [];
  const absoluto = f => path.resolve(pasta, f.arquivo);
  const prontas = prepararParaImpressao(pasta, [...new Set(pedidos.flatMap(id => acervo.get(id).figuras)
    .filter(f => f.arquivo && !f.arquivo.endsWith('.svg')).map(absoluto))]);
  const questoes = pedidos.map(id => {
    const q = acervo.get(id);
    if (q.pendencias.length) avisos.push(`${id}: ${q.pendencias.join('; ')}`);
    if (q.figuras.some(f => f.arquivo?.endsWith('.svg'))) avisos.push(`${id}: figura em SVG não entra no Word; converta com \`mater_provas.py figura\``);
    if (q.figuras.some(f => f.arquivo && prontas[absoluto(f)]?.px < 300)) avisos.push(`${id}: figura de baixa resolução na origem, ampliada; confira a leitura`);
    const porUrl = new Map(q.figuras.map(f => [f.url, f]));
    const imagem = (url, extra = {}) => {
      const f = porUrl.get(url);
      const pronta = f?.arquivo && prontas[absoluto(f)];
      if (!pronta) return null;
      return { arquivo: pronta.arquivo, largura_cm: pronta.largura_cm, origem: 'figura original do Banco de Questões Poliedro', ...extra };
    };
    // cada [figura] do texto corresponde, na ordem, a uma imagem do HTML
    const urls = enderecosDeImagem(q.html.enunciado);
    const paragrafos = [], imagens = [];
    for (const bruto of q.enunciado.split(/\n\n+/)) {
      // figura no começo do parágrafo pertence ao parágrafo anterior
      const noComeco = (/^(\s*\[figura\])+/.exec(bruto)?.[0].match(/\[figura\]/g) || []).length;
      const total = bruto.split('[figura]').length - 1;
      const por = quantas => {
        for (let i = 0; i < quantas; i++) { const img = imagem(urls.shift(), { apos_paragrafo: Math.max(paragrafos.length, 1) }); if (img) imagens.push(img); }
      };
      por(noComeco);
      const texto = limparLinhas(bruto.replaceAll('[figura]', ''));
      if (texto) paragrafos.push(texto);
      por(total - noComeco);
    }
    const objetiva = q.formato === 'Simples Escolha';
    if (/[^\s\[\]][ \t]*\[figura\]|\[figura\][ \t]*[^\s\[\]]/.test(q.enunciado)) avisos.push(`${id}: tem símbolo em figura no meio da frase; digite-o ou use o cartão ${q.cartao}`);
    if (q.tem_tabela) avisos.push(`${id}: tem tabela; no Word ela sai como texto, use o cartão ${q.cartao || ''} como figura`);
    if (!objetiva && q.alternativas.length) avisos.push(`${id}: formato "${q.formato}" entra como discursiva; confira os itens`);
    const alternativas = q.alternativas.map((a, i) => {
      const img = enderecosDeImagem(q.html.alternativas[i])[0];
      const texto = limparLinhas(a.texto.replaceAll('[figura]', ''));
      const figura = img && imagem(img);
      return figura ? { texto, imagem: figura } : texto;
    });
    const itens = objetiva ? [] : q.alternativas.map((a, i) => `${a.valor !== undefined ? String(a.valor).padStart(2, '0') : '(   )'} ${limparLinhas(a.texto)}`);
    return {
      tipo: objetiva ? 'objetiva' : 'discursiva', rotulo: `(${[q.banca.split(' - ')[0], q.ano].filter(Boolean).join(' ')})`,
      fonte: `Banco de Questões Poliedro, ID ${q.id} — ${[q.banca, q.ano, ...q.prova].filter(Boolean).join(', ')}`,
      enunciado: [...paragrafos, ...itens].join('\n\n'), ...(imagens.length ? { imagens } : {}),
      ...(objetiva ? { alternativas, gabarito: q.gabarito.toLowerCase() } : { resposta_esperada: q.gabarito || 'ver resolução' }),
      ...(q.resolucao ? { resolucao: q.resolucao.replaceAll('[figura]', '') } : {}),
    };
  });
  gravar(o.saida, JSON.stringify({ titulo: '', subtitulo: '', tipo: 'LISTA', questoes }, null, 2));
  return { spec: o.saida, questoes: questoes.length, avisos };
}

// ---------------------------------------------------------------- acervo do Jair OS

const SUPABASE = process.env.JAIR_OS_SUPABASE || 'https://zfbcvoaxgswjsgbavobp.supabase.co';
const FONTE = { drive_file_id: 'poliedro:banco-questoes', title: 'Poliedro — Banco de Questões', drive_url: 'https://pmais-questoes.p4ed.com/' };
const DEPOSITO = 'mater-question-crops';  // privado
const DIFICULDADES = ['Muito Fácil', 'Fácil', 'Intermediário', 'Difícil', 'Muito Difícil'];
const TIPO_JOS = { 'Simples Escolha': 'multiple_choice', 'Verdadeiro ou Falso': 'true_false', 'Somatório': 'mixed' };

// A chave do Supabase não passa por aqui: o proxy do ambiente a acrescenta (credencial de rede, cabeçalho apikey).
async function supabase(metodo, caminho, corpo, cabecalhos = {}) {
  const binario = Buffer.isBuffer(corpo);
  const r = await pedir(`${SUPABASE}${caminho}`, {
    method: metodo, prazo: 60000, body: corpo === undefined || binario ? corpo : JSON.stringify(corpo),
    headers: { ...(binario ? {} : { 'content-type': 'application/json', 'accept-profile': 'jair_os', 'content-profile': 'jair_os' }), ...cabecalhos },
  });
  const texto = await r.text();
  if (r.status === 401 || r.status === 403) throw new Falha(2, 'o Supabase recusou o acesso: cadastre a chave secreta (sb_secret_…) do projeto como credencial de rede, cabeçalho apikey');
  if (!r.ok) throw new Falha(1, `o Supabase respondeu HTTP ${r.status}: ${limpo(texto).slice(0, 200)}`);
  return texto ? JSON.parse(texto) : null;
}

const comoPng = arquivo => arquivo.replace(/\.\w+$/, '.png');
const objeto = f => `${DEPOSITO}/poliedro/${path.basename(comoPng(f.arquivo))}`;

const paraJairOS = (q, fonte) => ({
  owner_id: fonte.owner_id, source_id: fonte.id, source_question_ref: `PBQ-${q.id}`,
  exam_board: q.banca.split(' - ')[0], exam_name: q.banca, exam_year: q.ano, exam_phase: q.prova.join(' · ') || null,
  subject: q.materia, topic: q.assunto[0] || '', subtopic: q.assunto.slice(1).join(' > '), series_suggested: q.series,
  difficulty: DIFICULDADES.indexOf(q.dificuldade) + 1 || null, question_type: TIPO_JOS[q.formato] || 'open',
  statement: q.enunciado, options: q.alternativas.map(a => ({ label: a.letra, text: a.texto, ...(a.valor === undefined ? {} : { value: a.valor }) })),
  answer_key: q.gabarito || null, solution: q.resolucao || null, has_image: q.figuras.length > 0, has_table: q.tem_tabela,
  visual_refs: q.figuras.filter(f => f.arquivo).map(f => ({ kind: 'original_figure', ...(f.arquivo.endsWith('.svg') ? {} : { bucket: DEPOSITO, object_path: `poliedro/${path.basename(comoPng(f.arquivo))}` }), sha256: f.sha256, url: f.url })),
  official_status: 'unknown', audit_status: 'pending',
  fidelity_status: q.pendencias.length ? 'needs_visual_check' : 'unverified',
  tags: ['poliedro', 'banco-questoes', ...q.enem],
  // enunciados que só diferem na figura não podem virar duplicata
  fingerprint: resumo(JSON.stringify([q.enunciado, q.alternativas.map(a => a.texto), q.figuras.map(f => f.sha256 || f.url)]).toLowerCase()),
  metadata: { poliedro_id: q.id, formato: q.formato, etapa: q.etapa, bncc: q.bncc, html: q.html, pendencias: q.pendencias, uso: 'aulas do professor; não publicar nem revender' },
});

async function comandoGravar([pasta]) {
  if (!pasta) throw new Falha(1, 'uso: node poliedro_questoes.js gravar <pasta>');
  const { questoes } = JSON.parse(fs.readFileSync(path.join(pasta, 'questoes.json'), 'utf8'));
  const campos = 'select=id,owner_id';
  const busca = `/rest/v1/question_sources?drive_file_id=eq.${FONTE.drive_file_id}&${campos}`;
  let [fonte] = await supabase('GET', busca);
  if (!fonte) {
    const [dono] = await supabase('GET', '/rest/v1/question_sources?select=owner_id&limit=1');
    if (!dono) throw new Falha(1, 'o acervo do Jair OS não tem nenhuma fonte cadastrada para identificar o dono');
    [fonte] = await supabase('POST', `/rest/v1/question_sources?${campos}`, { ...FONTE, ...dono, source_kind: 'collection', ingestion_status: 'partial' }, { prefer: 'return=representation' });
  }
  const jaTem = new Set();
  for (let inicio = 0; ; inicio += 1000) {
    const parte = await supabase('GET', `/rest/v1/questions?source_id=eq.${fonte.id}&select=source_question_ref&order=id&limit=1000&offset=${inicio}`);
    parte.forEach(l => jaTem.add(l.source_question_ref));
    if (parte.length < 1000) break;
  }
  const novas = questoes.filter(q => !jaTem.has(`PBQ-${q.id}`));
  // as figuras vão primeiro: uma questão gravada nunca aponta para uma figura que não subiu
  const figuras = [...new Map(novas.flatMap(q => q.figuras).filter(f => f.arquivo).map(f => [f.arquivo, f])).values()];
  // o depósito só aceita PNG: os outros formatos são convertidos sem perda; SVG fica só com o endereço de origem
  const outros = figuras.filter(f => !/\.(png|svg)$/.test(f.arquivo)).map(f => path.resolve(pasta, f.arquivo));
  if (outros.length) {
    const r = spawnSync('python3', ['-c', 'import sys\nfrom pathlib import Path\nfrom PIL import Image\nfor f in sys.argv[1:]: Image.open(f).convert("RGBA").save(Path(f).with_suffix(".png"))', ...outros], { encoding: 'utf8' });
    if (r.status !== 0) throw new Falha(1, `não foi possível converter as figuras: ${limpo(r.stderr).slice(-150)}`);
  }
  await emParalelo(figuras.filter(f => !f.arquivo.endsWith('.svg')), PARALELO, f => supabase('POST', `/storage/v1/object/${objeto(f)}`,
    fs.readFileSync(path.join(pasta, comoPng(f.arquivo))), { 'content-type': MIME.png, 'x-upsert': 'true' }));
  let gravadas = 0;
  for (let i = 0; i < novas.length; i += 50) {
    const r = await supabase('POST', '/rest/v1/questions?on_conflict=owner_id,fingerprint&select=id', novas.slice(i, i + 50).map(q => paraJairOS(q, fonte)),
      { prefer: 'resolution=ignore-duplicates,return=representation' });
    gravadas += r.length;
  }
  return { gravadas, ja_estavam: questoes.length - novas.length, repetidas: novas.length - gravadas, figuras: figuras.length };
}

const limparLinhas = t => t.split('\n').map(l => l.trim()).filter(Boolean).join('\n');

const COM_VALOR = ['saida', 'materia', 'assunto', 'fonte', 'dificuldade', 'tipo', 'serie', 'limite', 'ja-tenho'];
const SEM_VALOR = ['vestibulares', 'com-figura'];
function lerArgumentos(args) {
  const livres = [], opcoes = {};
  for (let i = 0; i < args.length; i++) {
    const nome = args[i].startsWith('--') ? args[i].slice(2) : null;
    if (!nome) livres.push(args[i]);
    else if (SEM_VALOR.includes(nome)) opcoes[nome] = true;
    else if (COM_VALOR.includes(nome) && args[i + 1] !== undefined) opcoes[nome] = args[++i];
    else throw new Falha(1, `opção desconhecida ou sem valor: ${args[i]}`);
  }
  return [livres, opcoes];
}

(async () => {
  try {
    const [[comando, ...resto], opcoes] = lerArgumentos(process.argv.slice(2));
    let saida;
    if (comando === 'materias') {
      const lista = await materias();
      saida = { total: lista.reduce((s, m) => s + m.questoes, 0), materias: lista };
    } else if (comando === 'fontes') {
      const lista = (await fontes()).filter(f => contem(f.nome, resto.flatMap(p => p.split(/\s+/))));
      saida = { total: lista.length, fontes: lista };
    } else if (comando === 'assuntos' && resto[0]) {
      const materia = escolher(await materias(), resto[0], 'matéria');
      const caminho = resto[1] ? await resolverAssunto(materia, resto[1]) : [];
      saida = { materia, caminho, assuntos: await subassuntos(materia, caminho) };
    } else if (comando === 'gravar') saida = await comandoGravar(resto);
    else if (comando === 'montar') saida = comandoMontar(resto, opcoes);
    else if (comando === 'buscar') saida = await comandoBuscar(resto, opcoes);
    else throw new Falha(1, 'uso: node poliedro_questoes.js materias | fontes [palavras] | assuntos <matéria> | buscar <pasta> --materia <matéria> | montar <pasta> <ids> | gravar <pasta>');
    console.log(JSON.stringify({ ok: true, ...saida }, null, 2));
  } catch (e) {
    console.log(JSON.stringify({ ok: false, codigo: e.codigo || 1, erro: e.message.split('\n')[0], ...(e.extra || {}) }, null, 2));
    process.exitCode = e.codigo || 1;
  }
})();
