/* Treino EsPCEx — site estático. Todo dado vem das funções public.militar_* do Supabase;
   o gabarito só chega depois da resposta. A chave abaixo é a anon, pública por natureza. */
(() => {
'use strict';
const URL_API = 'https://zfbcvoaxgswjsgbavobp.supabase.co';
const CHAVE = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InpmYmN2b2F4Z3N3anNnYmF2b2JwIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NjQ1Njc2MDQsImV4cCI6MjA4MDE0MzYwNH0.LY1G_wIi2xgsyB8D0cyXtjCW3dSm8p0h_x20kiDc5Dc';
const NIVEL = {1: 'muito fácil', 2: 'fácil', 3: 'média', 4: 'difícil', 5: 'muito difícil'};
const MATERIA = {matematica: 'Matemática', fisica: 'Física', quimica: 'Química', portugues: 'Português',
  ingles: 'Inglês', historia: 'História', geografia: 'Geografia', biologia: 'Biologia'};
const $ = id => document.getElementById(id);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
const plural = (n, um, varios) => `${n} ${n === 1 ? um : varios}`;

/* ───────── Banco e login ───────── */
const sb = window.PREVIA?.cliente || supabase.createClient(window.API_LOCAL || URL_API, CHAVE, {auth: {storageKey: 'militar-auth'}});
async function chamar(nome, params = {}) {
  const {data, error} = await sb.rpc('militar_' + nome, params);
  if (error) throw error;
  return data;
}
const ERROS = [
  [/failed to fetch|networkerror|load failed/i, 'Sem conexão com o banco. Verifique a internet e tente de novo.'],
  [/invalid login credentials/i, 'E-mail ou senha incorretos.'],
  [/email not confirmed/i, 'Falta confirmar o e-mail. Abra o link que enviamos e depois entre aqui.'],
  [/already registered|already been registered/i, 'Este e-mail já tem conta. Use “Entrar”.'],
  [/password should|weak_password|password is known/i, 'Senha fraca. Use pelo menos 8 caracteres, com letras e números.'],
  [/should be different/i, 'A nova senha precisa ser diferente da atual.'],
  [/rate limit|security purposes/i, 'Muitos pedidos de e-mail em pouco tempo. Espere alguns minutos e tente de novo.'],
  [/validate email|invalid format|email address .* invalid/i, 'E-mail inválido.'],
  [/jwt|session missing|not authenticated|permission denied/i, 'Sua sessão terminou. Entre de novo na aba Conta.']
];
function mensagem(e) {
  const m = e?.message || String(e);
  const achou = ERROS.find(([r]) => r.test(m));
  if (achou) return achou[1];
  // Mensagens das funções do banco já vêm em português
  if (['P0002', '22023', '42501'].includes(e?.code)) return m[0].toUpperCase() + m.slice(1) + '.';
  return 'Não deu certo agora. Tente de novo. (' + m + ')';
}
const falha = t => { $('falha').textContent = t || ''; };

/* ───────── Texto: Markdown mínimo + LaTeX, sempre escapado ───────── */
function tex(t, display) {
  try { return katex.renderToString(t, {displayMode: display, throwOnError: false}); } catch { return esc(t); }
}
function linha(s) {
  return String(s ?? '').split(/(\$\$[\s\S]+?\$\$|(?<!\\)\$(?:\\.|[^$\\])+\$)/).map((p, i) => {
    if (i % 2) return p.startsWith('$$') ? tex(p.slice(2, -2), true) : tex(p.slice(1, -1), false);
    return esc(p).replace(/\\\$/g, '$');
  }).map((h, i, v) => {   // fórmula curta não se separa da pontuação que vem depois
    if (i % 2 && h.length < 1500 && /^[.,;:]/.test(v[i + 1])) { const c = v[i + 1][0]; v[i + 1] = v[i + 1].slice(1); return `<span class="junto">${h}${c}</span>`; }
    return i % 2 ? h : v[i];
  }).join('').replace(/\*\*([\s\S]+?)\*\*/g, '<strong>$1</strong>');
}
function md(s) {
  return String(s ?? '').trim().split(/\n\s*\n/).map(b => /^- /.test(b)
    ? '<ul>' + b.split(/\n(?=- )/).map(li => '<li>' + linha(li.slice(2)) + '</li>').join('') + '</ul>'
    : b.trim().startsWith('$$') ? '<div>' + linha(b) + '</div>' : '<p>' + linha(b) + '</p>').join('');
}

/* ───────── Estado ───────── */
let cat = null;        // catálogo + perfil
let S = null;          // sessão de questões: {tipo:'treino'|'simulado', id, qs, i, marca, res, prazo, resumo}
let ocupado = false, vista = '', relogio = 0, gravacoes = Promise.resolve(), inicio = Date.now();
let novaSenha = false; // chegou pelo link de recuperar senha
const filtro = {p_disciplina: '', p_assunto: '', p_dificuldade: '', p_situacao: 'todas', p_limite: '10'};
const rev = {status: 'revisao', qs: [], i: 0, editando: false};

const perfil = () => cat?.perfil || {};
const letras = q => q.alternativas.map(a => a.letra);
const opcoes = (lista, atual) => lista.map(([v, t, off]) =>
  `<option value="${esc(v)}" ${String(v) === String(atual) ? 'selected' : ''} ${off ? 'disabled' : ''}>${esc(t)}</option>`).join('');
const data = d => new Date(d).toLocaleDateString('pt-BR', {day: '2-digit', month: '2-digit', year: 'numeric'});

function pintar(html, foco) {
  $('palco').innerHTML = html;
  const f = foco && $(foco);
  if (f) f.focus({preventScroll: foco.startsWith('alt-')});
}
function menu() {
  const itens = [['treino', 'Treino'], ['simulados', 'Simulados'], ['desempenho', 'Desempenho']];
  if (perfil().equipe) itens.push(['revisao', 'Revisão']);
  itens.push(['conta', perfil().logado ? 'Conta' : 'Entrar']);
  const aqui = vista === 'simulado' ? 'simulados' : vista;
  $('menu').innerHTML = itens.map(([v, t]) => `<a href="#${v}" ${v === aqui ? 'aria-current="page"' : ''}>${t}</a>`).join('');
}
const pedeConta = para => `<h2>${para}</h2><p>Para guardar suas respostas, é preciso ter uma conta. É grátis.</p>
  <div class="fila"><a class="acao" href="#conta">Entrar ou criar conta</a></div>`;

/* ───────── Questões (treino e simulado) ───────── */
const corrigida = q => S.res[q.id];
function cartao() {
  if (!S || !['treino', 'simulado'].includes(vista)) { $('cartao').innerHTML = ''; return; }
  const topo = $('cartao').scrollTop;
  $('cartao').className = S.qs.length > 10 ? 'longo' : '';
  $('cartao').innerHTML = S.qs.map((q, i) => {
    const r = corrigida(q), m = S.marca[q.id], t = r ? r.correta ? 'Acertou' : m ? 'Errou' : 'Em branco' : '';
    return `<button type="button" data-ir="${i}" aria-current="${i === S.i}" aria-label="Questão ${i + 1}${m ? ', marcada ' + esc(m) : ''}${t ? ', ' + t.toLowerCase() : ''}"><b>${i + 1}</b>` +
      letras(q).map(l => `<span class="bola${m === l ? ' cheia' : ''}${r && r.gabarito === l ? ' certa' : ''}">${esc(l)}</span>`).join('') +
      `<small>${t}</small></button>`;
  }).join('');
  $('cartao').scrollTop = topo;
}
function questao(q, m, r, soLeitura) {
  return `<div class="enunciado">${md(q.enunciado_md)}</div>
    <div class="alternativas" role="radiogroup" aria-label="Alternativas">` + q.alternativas.map(a =>
      `<button type="button" role="radio" class="alt${r && r.gabarito === a.letra ? ' boa' : ''}" id="alt-${esc(a.letra)}" data-letra="${esc(a.letra)}" aria-checked="${m === a.letra}" ${r || soLeitura ? 'disabled' : ''}>
        <span class="bola${m === a.letra ? ' cheia' : ''}">${esc(a.letra)}</span><span>${linha(a.texto_md)}</span>
        <small>${r ? r.gabarito === a.letra ? 'Correta' : m === a.letra ? 'Sua resposta' : '' : ''}</small></button>`).join('') + '</div>';
}
function correcao(r) {
  const x = r.resolucao || {}, erro = (x.erros_comuns || {})[r.resposta];
  return `<h2 id="veredito" tabindex="-1">${r.anulada ? 'Questão anulada' : r.correta ? 'Você acertou' : 'Resposta certa: ' + esc(r.gabarito)}</h2>` +
    (erro && !r.correta ? `<p>Por que a ${esc(r.resposta)} engana: ${linha(erro)}</p>` : '') +
    (x.conteudo_md ? `<h3>Resolução</h3>${md(x.conteudo_md)}` : '') +
    (x.resumo ? `<div class="gato"><p><strong>Pulo do gato:</strong> ${linha(x.resumo)}</p></div>` : '');
}
const sobre = q => [MATERIA[q.disciplina_id] || q.disciplina_id, q.assunto, NIVEL[q.dificuldade], q.fonte].filter(Boolean).map(esc).join(' · ');

function sessao(foco) {
  cartao();
  const q = S.qs[S.i], r = corrigida(q), m = S.marca[q.id], n = S.qs.length;
  const feitas = Object.values(S.res), aberto = S.tipo === 'simulado' && !S.resumo;
  const topo = `<div class="linha"><p class="sobre">Questão ${S.i + 1} de ${n} · ${sobre(q)}</p>${S.prazo && aberto ? '<p id="relogio" role="timer"></p>' : ''}</div>`;
  let pe = '';
  if (aberto) {
    const brancos = S.qs.filter(x => !S.marca[x.id]).length;
    pe = `<div class="fila">${S.i < n - 1 ? '<button type="button" class="acao" data-faz="seguinte">Próxima questão</button>' : ''}
      <button type="button" class="acao ${S.i < n - 1 ? 'leve' : ''}" data-faz="entregar" ${ocupado ? 'disabled' : ''}>${ocupado ? 'Corrigindo…'
        : !S.confirma ? 'Entregar simulado' : brancos ? `Entregar com ${plural(brancos, 'questão', 'questões')} em branco` : 'Confirmar entrega'}</button>
      ${S.confirma ? '<button type="button" class="texto" data-faz="desistir">Continuar respondendo</button>' : ''}</div>`;
  } else if (S.tipo === 'simulado') {
    pe = `<div class="correcao">${correcao(r)}</div><div class="fila">${S.i < n - 1 ? '<button type="button" class="acao" data-faz="seguinte">Próxima questão</button>' : ''}
      <a class="acao leve" href="#simulados">Voltar aos simulados</a></div>`;
  } else if (!r) {
    pe = `<button type="button" class="acao" data-faz="confirmar" ${m && !ocupado ? '' : 'disabled'}>${ocupado ? 'Corrigindo…' : 'Confirmar resposta'}</button>`;
  } else {
    const fim = feitas.length === n;
    pe = `<div class="correcao">${correcao(r)}</div>` + (fim
      ? `<h3>Você acertou ${feitas.filter(f => f.correta).length} de ${n}</h3>` +
        (perfil().logado ? '' : '<p>Crie uma conta grátis para guardar seus resultados e fazer simulados com tempo.</p>') +
        `<div class="fila"><button type="button" class="acao" data-faz="sair">Novo treino</button>${perfil().logado ? '' : '<a class="acao leve" href="#conta">Criar conta</a>'}</div>`
      : `<div class="fila"><button type="button" class="acao" data-faz="proxima">Próxima questão</button><button type="button" class="texto" data-faz="sair">Encerrar treino</button></div>`);
  }
  const nota = S.resumo ? `<p class="nota" id="nota" tabindex="-1">Você acertou <strong>${S.resumo.acertos}</strong> de ${S.resumo.total}</p>` : '';
  pintar(nota + topo + questao(q, m, r, ocupado) + pe, foco);
  if (S.prazo && aberto) tique();
}
function ir(i) { S.i = i; S.confirma = false; inicio = Date.now(); falha(); sessao(); scrollTo({top: 0}); }
const segundos = () => Math.min(36000, Math.round((Date.now() - inicio) / 1000));

function marcar(l) {
  const q = S.qs[S.i], antes = S.marca[q.id], s = S;
  if (corrigida(q) || antes === l) return;
  S.marca[q.id] = l; S.confirma = false; falha();
  sessao('alt-' + l);
  if (S.tipo !== 'simulado') return;
  // Grava na ordem dos cliques; se falhar, volta ao que está gravado no banco
  const tempo = segundos();
  gravacoes = gravacoes.then(async () => {
    try { await chamar('responder', {p_questao_id: q.id, p_resposta: l, p_tempo_seg: tempo, p_tentativa_id: s.id}); s.salva[q.id] = l; }
    catch (e) {
      if (s.marca[q.id] === l) { if (s.salva[q.id]) s.marca[q.id] = s.salva[q.id]; else delete s.marca[q.id]; }
      if (S === s && vista === 'simulado') { sessao(); falha(`A resposta da questão ${s.qs.indexOf(q) + 1} não foi gravada. ` + mensagem(e)); }
    }
  });
}
async function confirmar() {
  const s = S, q = S.qs[S.i], l = S.marca[q.id];
  if (!l || ocupado || corrigida(q)) return;
  ocupado = true; falha(); sessao();
  let erro;
  try { s.res[q.id] = await chamar('responder', {p_questao_id: q.id, p_resposta: l, p_tempo_seg: segundos()}); } catch (e) { erro = e; }
  ocupado = false;
  if (S !== s || vista !== 'treino') return;
  sessao(erro ? null : 'veredito');
  if (erro) falha(mensagem(erro));
}

/* ───────── Treino ───────── */
function telaTreino() {
  if (S?.tipo === 'treino') return sessao();
  S = null; cartao();
  const p = perfil(), livres = p.assinante ? cat.total : cat.gratuitas;
  const assuntos = cat.assuntos.filter(a => !filtro.p_disciplina || a.disciplina_id === filtro.p_disciplina);
  pintar(`<h2 tabindex="-1" id="titulo">Monte seu treino</h2>
    <p>${p.assinante ? `Você tem acesso às ${plural(cat.total, 'questão publicada', 'questões publicadas')}.`
      : `${plural(livres, 'questão está aberta', 'questões estão abertas')} para treinar${p.logado ? '' : ' sem conta'}. As outras ${cat.total - livres} são para assinantes, e as assinaturas ainda não abriram.`}</p>
    <form id="f-treino"><div class="dupla">
      <label>Matéria<select name="p_disciplina">${opcoes([['', 'Todas'], ...cat.disciplinas.map(d => [d.id, d.nome])], filtro.p_disciplina)}</select></label>
      <label>Assunto<select name="p_assunto">${opcoes([['', 'Todos'], ...assuntos.map(a => {
        const n = p.assinante ? a.total : a.gratuitas; return [a.id, a.nome + (n ? ` (${n})` : ' — assinantes'), !n]; })], filtro.p_assunto)}</select></label>
      <label>Dificuldade<select name="p_dificuldade">${opcoes([['', 'Todas'], [2, 'Fácil'], [3, 'Média'], [4, 'Difícil']], filtro.p_dificuldade)}</select></label>
      ${p.logado ? `<label>Quais questões<select name="p_situacao">${opcoes([['todas', 'Todas'], ['novas', 'Só as que nunca respondi'], ['erradas', 'Só as que errei']], filtro.p_situacao)}</select></label>` : ''}
      <label>Quantidade<select name="p_limite">${opcoes([['5', 'Até 5'], ['10', 'Até 10'], ['20', 'Até 20'], ['30', 'Até 30']], filtro.p_limite)}</select></label>
    </div><div><button class="acao">Começar treino</button></div></form>`);
}
async function comecarTreino(f) {
  const qs = await chamar('treino', {p_disciplina: f.p_disciplina || null, p_assunto: f.p_assunto ? +f.p_assunto : null,
    p_dificuldade: f.p_dificuldade ? +f.p_dificuldade : null, p_situacao: f.p_situacao, p_limite: +f.p_limite});
  if (!qs.length) throw {code: 'P0002', message: f.p_situacao === 'erradas' ? 'nenhum erro pendente com esses filtros' : 'nenhuma questão disponível com esses filtros'};
  S = {tipo: 'treino', qs, i: 0, marca: {}, res: {}};
  if (vista === 'treino') ir(0); else location.hash = 'treino';
}

/* ───────── Simulados ───────── */
async function telaSimulados() {
  S = null; cartao();
  if (!perfil().logado) return pintar(pedeConta('Simulados com tempo e nota'));
  const {simulados} = await chamar('desempenho');
  if (vista !== 'simulados') return;
  const aberto = simulados.find(s => !s.finalizada_em), livres = perfil().assinante ? cat.total : cat.gratuitas;
  pintar(`<h2 tabindex="-1" id="titulo">Simulados</h2>` + (aberto
    ? `<div class="aviso"><p>Você tem um simulado aberto, com ${plural(aberto.total, 'questão', 'questões')}. Se houver tempo marcado, ele continua correndo.</p>
       <a class="acao" href="#simulado-${esc(aberto.id)}">Continuar simulado</a></div>`
    : `<p>A correção só aparece depois de entregar. ${perfil().assinante ? '' : `Seu acesso inclui ${plural(livres, 'questão', 'questões')}.`}</p>
      <form id="f-simulado">
        <fieldset><legend>Matérias</legend>${cat.disciplinas.map(d => `<label class="marcar"><input type="checkbox" name="materia" value="${esc(d.id)}" checked>${esc(d.nome)}</label>`).join('')}</fieldset>
        <div class="dupla"><label>Quantidade de questões<input name="qtd" type="number" inputmode="numeric" min="1" max="${Math.min(60, livres)}" value="${Math.min(10, livres)}" required></label>
        <label>Tempo<select name="tempo">${opcoes([['3', '3 min por questão'], ['4', '4 min por questão'], ['5', '5 min por questão'], ['', 'Sem limite']], '3')}</select></label></div>
        <div><button class="acao">Começar simulado</button></div></form>`) + historico(simulados.filter(s => s.finalizada_em)), null);
}
const historico = l => !l.length ? '' : `<h3>Simulados entregues</h3><div class="rolar"><table><thead><tr><th>Data</th><th class="n">Nota</th><th class="n"><span aria-hidden="true"></span></th></tr></thead><tbody>` +
  l.map(s => `<tr><td>${data(s.iniciada_em)}</td><td class="n">${s.acertos} de ${s.total}</td><td class="n"><a href="#simulado-${esc(s.id)}">Ver correção</a></td></tr>`).join('') + '</tbody></table></div>';

async function abrirSimulado(id, foco) {
  const t = await chamar('tentativa', {p_tentativa_id: id});
  if (vista !== 'simulado') return;
  const marca = Object.fromEntries(t.questoes.filter(q => q.marcada).map(q => [q.id, q.marcada]));
  S = {tipo: 'simulado', id, qs: t.questoes, i: 0, marca, salva: {...marca},
    res: t.finalizada_em ? Object.fromEntries(t.questoes.map(q => [q.id, q.correcao])) : {},
    resumo: t.finalizada_em ? {acertos: t.acertos, total: t.total} : null,
    prazo: t.restante_seg == null ? null : Date.now() + t.restante_seg * 1000};
  inicio = Date.now();
  if (S.prazo) relogio = setInterval(tique, 500);
  sessao(foco);
}
function tique() {
  if (!S?.prazo || S.resumo) return clearInterval(relogio);
  const s = Math.max(0, Math.ceil((S.prazo - Date.now()) / 1000)), h = Math.floor(s / 3600), dois = n => String(n).padStart(2, '0');
  if ($('relogio')) $('relogio').textContent = (h ? h + ':' : '') + dois(Math.floor(s % 3600 / 60)) + ':' + dois(s % 60);
  if (!s && !ocupado && !S.esgotou) { S.esgotou = true; entregar(); }
}
async function entregar() {
  const s = S;
  ocupado = true; falha(); sessao();
  let erro;
  try { await gravacoes; await chamar('finalizar', {p_tentativa_id: s.id}); } catch (e) { erro = e; }
  ocupado = false;
  if (S !== s || vista !== 'simulado') return;
  if (erro) { sessao(); return falha(mensagem(erro)); }
  clearInterval(relogio);
  await tentar(() => abrirSimulado(s.id, 'nota')); scrollTo({top: 0});
}

/* ───────── Desempenho ───────── */
async function telaDesempenho() {
  S = null; cartao();
  if (!perfil().logado) return pintar(pedeConta('Seu desempenho por assunto'));
  const d = await chamar('desempenho');
  if (vista !== 'desempenho') return;
  if (!d.respondidas) return pintar(`<h2>Seu desempenho</h2><p>Responda a primeira questão para ver seus acertos por assunto.</p><div class="fila"><a class="acao" href="#treino">Ir para o treino</a></div>`);
  pintar(`<h2 tabindex="-1" id="titulo">Seu desempenho</h2>
    <p class="nota">Você acertou <strong>${Math.round(100 * d.acertos / d.respondidas)}%</strong>, ${d.acertos} de ${plural(d.respondidas, 'resposta', 'respostas')}</p>
    ${d.a_refazer ? `<p>${d.a_refazer === 1 ? 'Há 1 questão que você errou e ainda não acertou.' : `Há ${d.a_refazer} questões que você errou e ainda não acertou.`}</p>
      <button type="button" class="acao" data-faz="refazer">Refazer ${d.a_refazer === 1 ? 'a questão' : 'essas questões'}</button>` : '<p>Você não tem erros pendentes.</p>'}
    <h3>Por assunto, do mais fraco ao mais forte</h3><div class="rolar"><table><thead><tr><th>Assunto</th><th class="n">Acertos</th><th class="n"></th></tr></thead><tbody>` +
    d.assuntos.map(a => `<tr><td>${esc(a.nome)}</td><td class="n">${a.acertos} de ${a.respondidas}</td><td class="n"><button type="button" class="acao leve" data-assunto="${esc(a.id)}" data-materia="${esc(a.disciplina_id)}" aria-label="Treinar ${esc(a.nome)}">Treinar</button></td></tr>`).join('') +
    '</tbody></table></div>' + historico(d.simulados.filter(s => s.finalizada_em)));
}

/* ───────── Conta ───────── */
let modo = 'entrar';
async function telaConta(aviso) {
  S = null; cartao();
  const ok = aviso ? `<p class="aviso" role="status">${esc(aviso)}</p>` : '';
  if (novaSenha) return pintar(`<h2>Escolha uma nova senha</h2>${ok}<form id="f-senha">
    <label>Nova senha<input name="senha" type="password" autocomplete="new-password" minlength="8" required></label><div><button class="acao">Salvar senha</button></div></form>`);
  if (perfil().logado) {
    const {data: {session}} = await sb.auth.getSession();
    if (vista !== 'conta') return;
    return pintar(`<h2>Sua conta</h2>${ok}<p>${esc(session?.user?.email)}</p>
      <form id="f-perfil"><label>Seu nome<input name="nome" maxlength="80" autocomplete="name" value="${esc(perfil().nome)}"></label>
      <label>Concurso que você vai prestar<select name="concurso">${opcoes([['', 'Ainda não sei'], ...cat.concursos.map(c => [c.id, c.nome])], perfil().concurso_alvo || '')}</select></label>
      <div><button class="acao">Salvar</button></div></form>
      <h3>Plano</h3><p>${perfil().equipe ? 'Equipe: acesso a tudo, inclusive à revisão.' : perfil().assinante ? 'Assinatura ativa.' : `Gratuito, com ${plural(cat.gratuitas, 'questão', 'questões')}. As assinaturas ainda não abriram.`}</p>
      <div class="fila"><button type="button" class="acao leve" data-faz="logout">Sair da conta</button></div>
      <h3>Excluir meus dados</h3><p class="dica">Apaga respostas, simulados e perfil deste site. Não dá para desfazer.</p>
      <button type="button" class="texto" data-faz="excluir">Excluir meus dados</button>`);
  }
  const t = {entrar: ['Entre na sua conta', 'Entrar'], criar: ['Crie sua conta grátis', 'Criar conta'], recuperar: ['Recupere sua senha', 'Enviar link']}[modo];
  pintar(`<h2>${t[0]}</h2>${ok}<form id="f-login">
    ${modo === 'criar' ? '<label>Seu nome<input name="nome" maxlength="80" autocomplete="name" required></label>' : ''}
    <label>E-mail<input name="email" type="email" autocomplete="email" required></label>
    ${modo === 'recuperar' ? '' : `<label>Senha<input name="senha" type="password" minlength="${modo === 'criar' ? 8 : 1}" autocomplete="${modo === 'criar' ? 'new-password' : 'current-password'}" required>${modo === 'criar' ? '<span class="dica">Pelo menos 8 caracteres.</span>' : ''}</label>`}
    <div><button class="acao">${t[1]}</button></div></form>
    <div class="fila">${modo === 'entrar' ? '' : '<button type="button" class="texto" data-modo="entrar">Já tenho conta</button>'}
    ${modo === 'criar' ? '' : '<button type="button" class="texto" data-modo="criar">Criar conta grátis</button>'}
    ${modo === 'recuperar' ? '' : '<button type="button" class="texto" data-modo="recuperar">Esqueci a senha</button>'}</div>`);
}
const volta = () => location.origin + location.pathname;
async function login(f) {
  const email = f.email.trim();
  if (modo === 'recuperar') {
    const {error} = await sb.auth.resetPasswordForEmail(email, {redirectTo: volta()});
    if (error) throw error;
    return telaConta('Se houver uma conta com este e-mail, o link para trocar a senha chega em alguns minutos.');
  }
  if (modo === 'criar') {
    // app:'militar' impede que o aluno seja cadastrado nos outros produtos que usam o mesmo login
    const {data: d, error} = await sb.auth.signUp({email, password: f.senha, options: {data: {app: 'militar', name: f.nome.trim()}, emailRedirectTo: volta()}});
    if (error) throw error;
    if (!d.session) { modo = 'entrar'; return telaConta('Conta criada. Abra o link que enviamos por e-mail e depois entre aqui. Se não chegar, veja no spam.'); }
  } else {
    const {error} = await sb.auth.signInWithPassword({email, password: f.senha});
    if (error) throw error;
  }
  await carregar();
  location.hash = 'treino';
}

/* ───────── Revisão (equipe) ───────── */
async function telaRevisao(manter) {
  S = null; cartao();
  if (!perfil().equipe) return pintar('<h2>Revisão</h2><p>Esta área é só para a equipe.</p>');
  if (!manter) { rev.qs = await chamar('fila_revisao', {p_status: rev.status}); rev.editando = false; if (vista !== 'revisao') return; }
  rev.i = Math.max(0, Math.min(rev.i, rev.qs.length - 1));
  const q = rev.qs[rev.i], x = q?.resolucao || {};
  const cab = `<h2>Revisão de questões</h2><div class="dupla">
    <label>Situação<select id="r-status">${opcoes([['revisao', 'Aguardando revisão'], ['publicada', 'Publicadas'], ['arquivada', 'Arquivadas']], rev.status)}</select></label>
    ${q ? `<label>Questão<select id="r-qual">${opcoes(rev.qs.map((y, i) => [i, y.codigo + ' · ' + (y.assunto || '')]), rev.i)}</select></label>` : ''}</div>`;
  if (!q) return pintar(cab + '<p style="margin-top:20px">Nenhuma questão nesta situação.</p>');
  if (rev.editando) return pintar(cab + `<form id="f-editar" class="editor">
    <p class="dica">Fórmulas entre $ e $. Negrito entre ** e **. Linha em branco separa parágrafos.</p>
    <label>Enunciado<textarea name="enunciado_md" rows="6" required>${esc(q.enunciado_md)}</textarea></label>
    ${q.alternativas.map(a => `<label>Alternativa ${esc(a.letra)}<input name="alt_${esc(a.letra)}" value="${esc(a.texto_md)}" required></label>`).join('')}
    <div class="dupla"><label>Gabarito<select name="gabarito">${opcoes(letras(q).map(l => [l, l]), q.gabarito)}</select></label>
    <label>Dificuldade<select name="dificuldade">${opcoes(Object.entries(NIVEL), q.dificuldade)}</select></label></div>
    <label>Resolução<textarea name="conteudo_md" rows="12" required>${esc(x.conteudo_md)}</textarea></label>
    <label>Pulo do gato<textarea name="resumo" rows="2">${esc(x.resumo)}</textarea></label>
    <div class="fila"><button class="acao">Salvar alterações</button><button type="button" class="texto" data-faz="cancelar">Cancelar</button></div></form>`);
  const st = q.status;
  pintar(cab + `<p class="sobre" style="margin-top:22px">${rev.i + 1} de ${rev.qs.length} · ${esc(q.codigo)} · ${sobre(q)}${q.gratuita ? ' · grátis' : ''}</p>` +
    questao(q, null, {gabarito: q.gabarito}) + `<h3>Resolução</h3>${md(x.conteudo_md)}` +
    (x.resumo ? `<div class="gato"><p><strong>Pulo do gato:</strong> ${linha(x.resumo)}</p></div>` : '') +
    `<h3>O que cada alternativa errada indica</h3><ul>${Object.entries(x.erros_comuns || {}).map(([l, t]) => `<li><strong>${esc(l)}:</strong> ${linha(t)}</li>`).join('')}</ul>
    <div class="fila">${st === 'publicada'
      ? `<button type="button" class="acao" data-rev="gratuita">${q.gratuita ? 'Tornar exclusiva de assinante' : 'Tornar grátis'}</button><button type="button" class="acao leve" data-rev="devolver">Tirar do ar</button>`
      : st === 'revisao' ? '<button type="button" class="acao" data-rev="publicar">Aprovar e publicar</button><button type="button" class="acao leve" data-rev="arquivar">Arquivar</button>'
      : '<button type="button" class="acao" data-rev="devolver">Voltar para revisão</button>'}
      <button type="button" class="acao leve" data-faz="editar">Editar</button></div>
    <div class="fila"><button type="button" class="texto" data-pula="-1" ${rev.i ? '' : 'disabled'}>Questão anterior</button><button type="button" class="texto" data-pula="1" ${rev.i < rev.qs.length - 1 ? '' : 'disabled'}>Próxima questão</button></div>`);
}
async function revisar(acao, dados = {}) {
  const q = rev.qs[rev.i];
  await chamar('revisar', {p_questao_id: q.id, p_acao: acao, p_dados: dados});
  if (acao === 'gratuita') q.gratuita = dados.gratuita;
  else if (acao !== 'salvar') rev.qs.splice(rev.i, 1);   // saiu desta lista; a próxima ocupa o lugar
  cat = await chamar('catalogo');
  if (vista === 'revisao') { await telaRevisao(true); scrollTo({top: 0}); }
}

/* ───────── Eventos ───────── */
async function tentar(f, botao) {
  falha(); if (botao) botao.disabled = true;
  try { await f(); return true; } catch (e) { console.warn(e); falha(mensagem(e)); return false; }
  finally { if (botao?.isConnected) botao.disabled = false; }
}
$('cartao').addEventListener('click', e => { const b = e.target.closest('[data-ir]'); if (b && !ocupado) ir(+b.dataset.ir); });
$('palco').addEventListener('click', e => {
  const b = e.target.closest('button'); if (!b || ocupado) return;
  const d = b.dataset;
  if (d.letra) return marcar(d.letra);
  if (d.modo) { modo = d.modo; falha(); return telaConta(); }
  if (d.assunto) return tentar(() => comecarTreino({...filtro, p_disciplina: d.materia, p_assunto: d.assunto, p_dificuldade: '', p_situacao: 'todas'}), b);
  if (d.pula) { rev.i += +d.pula; falha(); telaRevisao(true); return scrollTo({top: 0}); }
  if (d.rev) return tentar(() => revisar(d.rev, d.rev === 'gratuita' ? {gratuita: !rev.qs[rev.i].gratuita} : {}), b);
  ({
    confirmar, seguinte: () => ir(S.i + 1),
    proxima: () => { let i = S.i; do i = (i + 1) % S.qs.length; while (corrigida(S.qs[i])); ir(i); },
    sair: () => { S = null; falha(); telaTreino(); scrollTo({top: 0}); },
    entregar: () => { if (S.confirma) return entregar(); S.confirma = true; sessao(); },
    desistir: () => { S.confirma = false; sessao(); },
    refazer: () => tentar(() => comecarTreino({...filtro, p_disciplina: '', p_assunto: '', p_dificuldade: '', p_situacao: 'erradas', p_limite: '30'}), b),
    logout: () => tentar(async () => { await sb.auth.signOut({scope: 'local'}); await carregar(); modo = 'entrar'; await telaConta('Você saiu da conta.'); menu(); }, b),
    excluir: () => { if (!d.certeza) { d.certeza = 1; b.textContent = 'Confirmar: excluir tudo'; return; }
      return tentar(async () => { await chamar('excluir_meus_dados'); await carregar(); await telaConta('Seus dados foram excluídos.'); }, b); },
    editar: () => { rev.editando = true; telaRevisao(true); scrollTo({top: 0}); },
    cancelar: () => { rev.editando = false; falha(); telaRevisao(true); },
    denovo: iniciar
  })[d.faz]?.();
});
$('palco').addEventListener('keydown', e => {
  const passo = {ArrowDown: 1, ArrowRight: 1, ArrowUp: -1, ArrowLeft: -1}[e.key], l = e.target.dataset?.letra;
  if (!passo || !l || !S) return;
  e.preventDefault();
  const ls = letras(S.qs[S.i]); marcar(ls[(ls.indexOf(l) + passo + ls.length) % ls.length]);
});
$('palco').addEventListener('change', e => {
  const t = e.target;
  if (t.form?.id === 'f-treino') {
    filtro[t.name] = t.value;
    if (t.name === 'p_disciplina') { filtro.p_assunto = ''; telaTreino(); $('f-treino').elements.p_disciplina.focus(); }
  } else if (t.id === 'r-status') { rev.status = t.value; rev.i = 0; tentar(() => telaRevisao()); }
  else if (t.id === 'r-qual') { rev.i = +t.value; rev.editando = false; telaRevisao(true); }
});
$('palco').addEventListener('submit', e => {
  e.preventDefault();
  const form = e.target, f = Object.fromEntries(new FormData(form)), b = form.querySelector('button.acao');
  ({
    'f-treino': () => tentar(() => comecarTreino({...filtro, ...f}), b),
    'f-simulado': () => {
      const m = new FormData(form).getAll('materia');
      if (!m.length) return falha('Escolha pelo menos uma matéria.');
      return tentar(async () => {
        const id = await chamar('criar_simulado', {p_disciplinas: m, p_quantidade: +f.qtd, p_duracao_min: f.tempo ? Math.min(300, f.qtd * f.tempo) : null});
        location.hash = 'simulado-' + id;
      }, b);
    },
    'f-login': () => tentar(() => login(f), b),
    'f-senha': () => tentar(async () => {
      const {error} = await sb.auth.updateUser({password: f.senha}); if (error) throw error;
      novaSenha = false; await carregar(); await telaConta('Senha alterada.');
    }, b),
    'f-perfil': () => tentar(async () => { await chamar('salvar_perfil', {p_nome: f.nome, p_concurso: f.concurso}); await carregar(); await telaConta('Perfil salvo.'); }, b),
    'f-editar': () => tentar(async () => {
      const q = rev.qs[rev.i], alternativas = q.alternativas.map(a => ({letra: a.letra, texto_md: f['alt_' + a.letra]}));
      const dados = {enunciado_md: f.enunciado_md.replace(/\r/g, ''), alternativas, gabarito: f.gabarito, dificuldade: +f.dificuldade, conteudo_md: f.conteudo_md.replace(/\r/g, ''), resumo: f.resumo};
      await chamar('revisar', {p_questao_id: q.id, p_acao: 'salvar', p_dados: dados});
      Object.assign(q, {enunciado_md: dados.enunciado_md, alternativas, gabarito: dados.gabarito, dificuldade: dados.dificuldade});
      Object.assign(q.resolucao, {conteudo_md: dados.conteudo_md, resumo: dados.resumo});
      rev.editando = false;
      if (vista === 'revisao') { await telaRevisao(true); scrollTo({top: 0}); }
    }, b)
  })[form.id]?.();
});

/* ───────── Rotas ───────── */
async function rota() {
  if (!cat) return;
  const [, v, id] = location.hash.match(/^#([a-z]+)-?(.*)/) || [];
  const antes = vista;
  vista = novaSenha ? 'conta' : ['treino', 'simulados', 'simulado', 'desempenho', 'conta', 'revisao'].includes(v) ? v : 'treino';
  clearInterval(relogio); falha();
  if (S && S.tipo !== vista) S = null;
  menu();
  if (antes !== vista) scrollTo({top: 0});
  if (['simulados', 'simulado', 'desempenho', 'revisao'].includes(vista)) { $('cartao').innerHTML = ''; pintar('<p>Carregando…</p>'); }
  const ok = await tentar({treino: telaTreino, simulados: telaSimulados, simulado: () => abrirSimulado(id), desempenho: telaDesempenho,
    conta: telaConta.bind(null, ''), revisao: () => telaRevisao()}[vista]);
  if (!ok && $('palco').textContent === 'Carregando…') pintar('<button type="button" class="acao" data-faz="denovo">Tentar de novo</button>');
}
async function carregar() { cat = await chamar('catalogo'); menu(); }
async function iniciar() {
  if (window.PREVIA) { $('previa').textContent = window.PREVIA.aviso; $('previa').hidden = false; }
  const erroLink = /error_code=/.test(location.hash);
  await sb.auth.getSession();   // espera a sessão antes da primeira chamada
  if (!await tentar(carregar)) return pintar('<button type="button" class="acao" data-faz="denovo">Tentar de novo</button>');
  if (erroLink) { history.replaceState(null, '', '#conta'); await rota(); return falha('Este link expirou ou já foi usado. Entre com sua senha ou peça um novo link.'); }
  await rota();
}
sb.auth.onAuthStateChange(ev => {
  if (ev === 'PASSWORD_RECOVERY') { novaSenha = true; if (cat) rota(); }
});
window.addEventListener('hashchange', rota);
iniciar();
})();
