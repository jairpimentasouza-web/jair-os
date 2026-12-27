#!/usr/bin/env node
// Livros digitais da Poliedro (livro-digital.p4ed.com) com a conta do professor, de qualquer disciplina.
//
// Uso:
//   node poliedro_livro.js estante [palavras ...]          lista os livros da conta (ex.: estante matemática 1ª série)
//   node poliedro_livro.js assunto "<assunto>" [palavras]  em quais livros/capítulos está o assunto
//   node poliedro_livro.js <livro> <pasta> [filtro ...] [--tudo]   baixa capítulos e materiais em PDF
//     livro: o id (parâmetro b= do link do visualizador) ou palavras do nome ("lumen matemática livro 3")
//     filtro: trecho do título ("Magnetismo", "Gabarito", "Manual"). Sem filtro só lista, em <pasta>/livro.json
//   --atualizar  ignora a lista de livros e o índice de capítulos guardados
//
// Busca sem diferenciar acentos nem maiúsculas. Fala direto com a API do leitor (login Keycloak por
// HTTP), sem abrir navegador. Só lê: lista livros, lê a descrição e baixa os PDFs que a conta acessa.
//
// Credenciais: variável de ambiente POLIEDRO_ACESSO="usuário:senha" (ou POLIEDRO_LOGIN e POLIEDRO_SENHA).
// Nunca são impressas nem gravadas. A sessão temporária e os índices ficam em ~/.cache/jair-poliedro
// (só o usuário lê), fora do repositório.
//
// Saída (stdout, JSON): {ok:true, ...} ou {ok:false, codigo, erro}.
// Códigos de saída: 0 ok · 2 credenciais ausentes · 3 login recusado · 4 verificação extra
// (código/captcha) · 5 a Poliedro não entregou o livro ou o arquivo · 6 nada corresponde à busca,
// ou mais de um livro corresponde · 1 outro erro.
const crypto = require('crypto');
const fs = require('fs');
const path = require('path');
const { PARALELO, DIA, Falha, limpo, slug, contem, emParalelo, lerCache, gravarCache, gravar, pedir, sessao,
  api: apiPoliedro } = require('./poliedro_sessao.js');

const ARQUIVOS = 'https://pmaislivrodigitalfiles.p4ed.com/livros/';
// sem estes cabeçalhos o servidor de arquivos responde 403
const ORIGEM = { origin: 'https://livro-digital.p4ed.com', referer: 'https://livro-digital.p4ed.com/' };
const PERFIL = { Professor: 't', Aluno: 'st', Coordenador: 'c', Poliedro: 'p' };
const api = (caminho, corpo) => apiPoliedro(`/livro-digital${caminho}`, corpo);

// ---------------------------------------------------------------- livros

async function estante(atualizar) {
  const { escolas, perfil, conta } = await sessao();
  const nome = `estante-${conta}.json`;
  const guardada = !atualizar && lerCache(nome, DIA);
  if (guardada) return guardada;
  const porEscola = await Promise.all(escolas.map(async escola => {
    const salas = (await api(`/api/v1/usuario/grades/${encodeURIComponent(perfil)}?idEscola=${escola.id}`)).data || {};
    const pares = Object.entries(salas).flatMap(([segmento, series]) => series.map(serie => [segmento, serie]));
    return (await Promise.all(pares.map(async ([segmento, serie]) => {
      const livros = [];
      for (let inicio = 0; ; inicio += 10) {  // a API entrega no máximo 10 por página
        const { data } = await api('/api/v2/livro/grades', {
          limit: 10, offset: inicio, profile: perfil, segments: [segmento], grades: [serie],
          classesIds: escola.turmas, sapIds: escola.livros, subjects: [],
        });
        const pagina = (data || []).flatMap(g => g.livros || []);
        livros.push(...pagina);
        if (!pagina.length || !data.some(g => g.existemMaisLivros)) return livros;
      }
    }))).flat().map(l => ({
      id: l._id, nome: l.nomeLivroAlterado || l.nomeLivroPadrao, disciplina: l.disciplinaLivro,
      serie: l.serieLivro, segmento: l.segmentoLivro, pdf: l.conteudo?.pdf !== false, escola: escola.id,
    }));
  }));
  const livros = [...new Map(porEscola.flat().map(l => [l.id, l])).values()]
    .sort((a, b) => `${a.serie}${a.disciplina}${a.nome}`.localeCompare(`${b.serie}${b.disciplina}${b.nome}`, 'pt-BR', { numeric: true }));
  gravarCache(nome, livros);
  return livros;
}

const textoDoLivro = l => `${l.nome} ${l.disciplina} ${l.serie} ${l.segmento}`;

async function descricao(id, escola) {
  const { escolas, perfil } = await sessao();
  return api(`/leitor/bff/book/pdf/${encodeURIComponent(id)}?profile=${PERFIL[perfil] || 't'}&schoolId=${escola || escolas[0].id}`);
}

function itensDoLivro(livro) {
  const capitulos = (livro.pdfChapters || []).map(c => ({
    tipo: 'capitulo', ordem: c.order, rotulo: `${c.front} – ${c.label}`, titulo: limpo(c.chapterTitle),
    paginas: c.numberOfPages, oculto: !!c.invisible, arquivo: c.blobs?.[0]?.link,
  }));
  const materiais = [...(livro.extraMaterials || []), ...(livro.teacherExtraMaterials || [])].map(m => ({
    tipo: 'material', ordem: m.order, rotulo: 'Material', titulo: limpo(m.materialTitle),
    paginas: m.numberOfPages, arquivo: m.blobs?.[0]?.teacherLink || m.blobs?.[0]?.link,
  }));
  const todos = [...new Map([...capitulos, ...materiais].filter(i => i.arquivo).map(i => [i.arquivo, i])).values()];
  // alguns materiais vêm repetidos em EPUB: fica só o PDF
  const pdf = i => /\.pdf$/i.test(i.arquivo);
  const itens = todos.filter(i => pdf(i) || !todos.some(o => pdf(o) && o.titulo === i.titulo && o.ordem === i.ordem));
  const usados = new Set();
  for (const item of itens) {
    const base = `${String(item.ordem).padStart(2, '0')}_${slug(item.titulo)}`;
    let nome = base;
    for (let n = 2; usados.has(nome); n++) nome = `${base}_${n}`;
    usados.add(nome);
    item.nome = `${nome}${path.extname(item.arquivo).toLowerCase() || '.pdf'}`;
  }
  return itens;
}

// ---------------------------------------------------------------- comandos

async function comandoEstante(palavras, { atualizar }) {
  const livros = (await estante(atualizar)).filter(l => contem(textoDoLivro(l), palavras));
  if (!livros.length) throw new Falha(6, `nenhum livro da conta corresponde a: ${palavras.join(' ')}`);
  return { total: livros.length, livros: livros.map(({ escola, ...l }) => l) };
}

async function comandoAssunto([assunto, ...palavras], { atualizar }) {
  if (!assunto) throw new Falha(1, 'uso: node poliedro_livro.js assunto "<assunto>" [palavras do livro]');
  const livros = (await estante(atualizar)).filter(l => l.pdf && contem(textoDoLivro(l), palavras));
  if (!livros.length) throw new Falha(6, `nenhum livro da conta corresponde a: ${palavras.join(' ')}`);
  const nome = `capitulos-${(await sessao()).conta}.json`;
  const indice = (!atualizar && lerCache(nome, 7 * DIA)) || {};
  const semLeitura = [];
  const faltam = livros.filter(l => !indice[l.id]);
  await emParalelo(faltam, PARALELO, async l => {
    try {
      indice[l.id] = itensDoLivro(await descricao(l.id, l.escola)).map(({ rotulo, titulo, paginas }) => ({ rotulo, titulo, paginas }));
    } catch (e) {
      if (e.codigo !== 5) throw e;
      semLeitura.push(l.nome);
    }
  });
  if (faltam.length) gravarCache(nome, indice);
  const termos = assunto.split(/\s+/).filter(Boolean);
  const achados = livros.flatMap(l => (indice[l.id] || []).filter(i => contem(i.titulo, termos))
    .map(i => ({ livro: l.nome, id: l.id, disciplina: l.disciplina, serie: l.serie, ...i })));
  const extra = { livros_pesquisados: livros.length - semLeitura.length, ...(semLeitura.length ? { sem_leitura: semLeitura } : {}) };
  if (!achados.length) throw new Falha(6, `nenhum título de capítulo contém "${assunto}"`, extra);
  return { ...extra, achados };
}

async function escolherLivro(ref, atualizar) {
  if (/^[0-9a-f]{24}$/i.test(ref)) return { id: ref };
  const palavras = ref.split(/\s+/).filter(Boolean);
  const achados = (await estante(atualizar)).filter(l => contem(textoDoLivro(l), palavras));
  if (achados.length === 1) return achados[0];
  throw new Falha(6, achados.length ? `"${ref}" corresponde a ${achados.length} livros; seja mais específico ou use o id`
    : `nenhum livro da conta corresponde a "${ref}"`,
  { livros: achados.slice(0, 30).map(l => `${l.id} · ${l.nome} · ${l.disciplina} · ${l.serie}`) });
}

async function comandoBaixar([ref, pasta, ...filtros], { tudo, atualizar }) {
  if (!ref || !pasta) throw new Falha(1, 'uso: node poliedro_livro.js <livro> <pasta-de-saída> [filtro ...] [--tudo]');
  const escolhido = await escolherLivro(ref, atualizar);
  // a autorização temporária dos arquivos só é usada para leitura e nunca é impressa nem gravada
  const [livro, sas] = await Promise.all([
    descricao(escolhido.id, escolhido.escola),
    tudo || filtros.length ? api('/api/v1/blob/generateToken/', null).then(r => r.data?.token) : null,
  ]);
  const itens = itensDoLivro(livro);
  const nome = livro.changedBookName || livro.defaultBookName;
  if (!itens.length) throw new Falha(5, `"${nome}" não tem versão em PDF no livro digital`);
  fs.mkdirSync(pasta, { recursive: true });
  gravar(path.join(pasta, 'livro.json'), JSON.stringify({
    id: escolhido.id, nome, serie: livro.bookGrade, segmento: livro.bookSegment, edicao: livro.edition?.label, itens,
  }, null, 2));

  const escolhidos = tudo ? itens : itens.filter(i => filtros.some(f => contem(i.titulo, [f])));
  const semItem = tudo ? [] : filtros.filter(f => !itens.some(i => contem(i.titulo, [f])));
  if (semItem.length) throw new Falha(6, `nenhum capítulo ou material contém: ${semItem.join(', ')}`, { itens: itens.map(i => i.titulo) });
  if (escolhidos.length && !sas) throw new Falha(5, 'a Poliedro não liberou a autorização de download');

  // Reaproveita o PDF já baixado quando o servidor confirma que ele não mudou (ETag).
  const registro = path.join(pasta, '.baixados.json');
  let conhecidos = {};
  try { conhecidos = JSON.parse(fs.readFileSync(registro, 'utf8')); } catch {}
  const resumir = dados => crypto.createHash('sha256').update(dados).digest('hex');
  const falhas = [];  // um arquivo com problema não perde os demais
  const baixar = async item => {
    const destino = path.join(pasta, item.nome);
    const anterior = conhecidos[item.nome];
    const local = anterior?.arquivo === item.arquivo && fs.existsSync(destino) ? fs.readFileSync(destino) : null;
    const intacto = local && resumir(local) === anterior.sha256;
    const r = await pedir(`${ARQUIVOS}${encodeURIComponent(item.arquivo)}?${sas}`, {
      prazo: 180000, headers: { ...ORIGEM, ...(intacto && anterior.etag ? { 'if-none-match': anterior.etag } : {}) },
    });
    let dados = local;
    const reaproveitado = r.status === 304;
    if (!reaproveitado) {
      if (!r.ok) throw new Falha(5, `download de "${item.titulo}" respondeu HTTP ${r.status}`);
      dados = Buffer.from(await r.arrayBuffer());
      if (!dados.length || (/\.pdf$/.test(item.nome) && dados.toString('latin1', 0, 5) !== '%PDF-')) {
        throw new Falha(5, `o arquivo de "${item.titulo}" veio vazio ou não é um PDF`);
      }
      gravar(destino, dados);
      conhecidos[item.nome] = { arquivo: item.arquivo, etag: r.headers.get('etag'), sha256: resumir(dados) };
    }
    return { titulo: item.titulo, rotulo: item.rotulo, paginas: item.paginas, arquivo: destino, bytes: dados.length,
             sha256: conhecidos[item.nome].sha256, reaproveitado };
  };
  const baixados = (await emParalelo(escolhidos, PARALELO, item => baixar(item).catch(e => {
    if (!(e instanceof Falha)) throw e;
    falhas.push(e.message);
  }))).filter(Boolean);
  if (baixados.length) gravar(registro, JSON.stringify(conhecidos, null, 2));
  if (falhas.length) throw new Falha(5, `${falhas.length} arquivo(s) não baixaram`, { falhas, baixados });
  return {
    livro: nome, id: escolhido.id, serie: livro.bookGrade,
    itens: itens.map(i => `${i.ordem}. ${i.rotulo} · ${i.titulo} (${i.paginas} p.)`), baixados,
  };
}

(async () => {
  const args = process.argv.slice(2);
  const opcoes = { tudo: args.includes('--tudo'), atualizar: args.includes('--atualizar') };
  const [primeiro, ...resto] = args.filter(a => !a.startsWith('--'));
  try {
    const saida = primeiro === 'estante' ? await comandoEstante(resto.flatMap(p => p.split(/\s+/)), opcoes)
      : primeiro === 'assunto' ? await comandoAssunto([resto[0], ...resto.slice(1).flatMap(p => p.split(/\s+/))], opcoes)
        : await comandoBaixar([primeiro, ...resto], opcoes);
    console.log(JSON.stringify({ ok: true, ...saida }, null, 2));
  } catch (e) {
    console.log(JSON.stringify({ ok: false, codigo: e.codigo || 1, erro: e.message.split('\n')[0], ...(e.extra || {}) }, null, 2));
    process.exitCode = e.codigo || 1;
  }
})();
