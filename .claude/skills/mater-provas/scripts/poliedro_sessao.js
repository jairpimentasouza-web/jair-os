// Sessão da Poliedro e utilidades comuns aos robôs poliedro_livro.js e poliedro_questoes.js.
// Login Keycloak por HTTP, sem navegador. Credenciais em POLIEDRO_ACESSO="usuário:senha" (ou
// POLIEDRO_LOGIN e POLIEDRO_SENHA): nunca são impressas nem gravadas. A sessão temporária e os índices
// ficam em ~/.cache/jair-poliedro (só o usuário lê), fora do repositório.
const crypto = require('crypto');
const fs = require('fs');
const os = require('os');
const path = require('path');

const API = 'https://poliedro-api.p4ed.com';
const OIDC = `${API}/sso/auth/realms/poliedro/protocol/openid-connect`;
const RETORNO = 'https://livro-digital.p4ed.com/keycloak';
const CACHE = process.env.POLIEDRO_CACHE || path.join(os.homedir(), '.cache', 'jair-poliedro');
const PARALELO = 6;
const DIA = 24 * 3600 * 1000;

class Falha extends Error {
  constructor(codigo, erro, extra = {}) { super(erro); this.codigo = codigo; this.extra = extra; }
}

// ---------------------------------------------------------------- utilidades

const simplificar = t => String(t || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
const limpo = t => String(t || '').replace(/\s+/g, ' ').trim();
const slug = t => simplificar(t).replace(/[^\w]+/g, '_').replace(/^_|_$/g, '');
const espera = ms => new Promise(r => setTimeout(r, ms));

// "1ª" e "1a" são a mesma coisa; números só casam inteiros ("livro 1" não casa com "livro 10").
function contem(texto, palavras) {
  const alvo = simplificar(texto).replace(/[ªº]/g, 'a');
  return palavras.every(p => {
    const termo = simplificar(p).replace(/[ªº]/g, 'a');
    return /^\d+a?$/.test(termo) ? new RegExp(`(^|\\D)${termo}(?![\\da-z])`).test(alvo) : alvo.includes(termo);
  });
}

async function emParalelo(lista, limite, tarefa) {
  const saida = new Array(lista.length);
  let proximo = 0;
  await Promise.all(Array.from({ length: Math.min(limite, lista.length) }, async () => {
    while (proximo < lista.length) { const i = proximo++; saida[i] = await tarefa(lista[i], i); }
  }));
  return saida;
}

function lerCache(nome, validade) {
  try {
    const { em, dados } = JSON.parse(fs.readFileSync(path.join(CACHE, nome), 'utf8'));
    return Date.now() - em < validade ? dados : null;
  } catch { return null; }
}

function gravar(destino, dados, modo = 0o644) {
  const temporario = `${destino}.${process.pid}.${crypto.randomUUID().slice(0, 8)}.tmp`;
  fs.writeFileSync(temporario, dados, { mode: modo });
  fs.renameSync(temporario, destino);
}

function gravarCache(nome, dados) {
  fs.mkdirSync(CACHE, { recursive: true, mode: 0o700 });
  gravar(path.join(CACHE, nome), JSON.stringify({ em: Date.now(), dados }), 0o600);
}

// Repete só o que costuma ser passageiro: queda de rede, limite de pedidos e erro do servidor.
async function pedir(url, opcoes = {}, tentativas = 3) {
  for (let n = 1; ; n++) {
    try {
      const r = await fetch(url, { ...opcoes, signal: AbortSignal.timeout(opcoes.prazo || 30000) });
      if (n >= tentativas || (r.status !== 429 && r.status < 500)) return r;
      await r.body?.cancel();
    } catch (e) {
      if (n >= tentativas) throw new Falha(5, `sem resposta de ${new URL(url).host} (${e.cause?.code || e.name})`);
    }
    await espera(500 * 2 ** n);
  }
}

// ---------------------------------------------------------------- login

function credenciais() {
  const acesso = process.env.POLIEDRO_ACESSO || '';
  const corte = acesso.indexOf(':');
  const [login, senha] = corte > 0 ? [acesso.slice(0, corte).trim(), acesso.slice(corte + 1)]
    : [process.env.POLIEDRO_LOGIN, process.env.POLIEDRO_SENHA];
  if (!login || !senha) throw new Falha(2, 'defina POLIEDRO_ACESSO="usuário:senha" nas variáveis do ambiente cloud');
  return [login, senha];
}

async function entrar() {
  const [login, senha] = credenciais();
  const cookies = {};
  const guardar = r => r.headers.getSetCookie().forEach(c => {
    const par = c.split(';')[0]; const i = par.indexOf('=');
    cookies[par.slice(0, i)] = par.slice(i + 1);
  });
  const estado = crypto.randomUUID();
  let r = await pedir(`${OIDC}/auth?` + new URLSearchParams({
    client_id: 'livro-digital', redirect_uri: RETORNO, response_mode: 'fragment', response_type: 'code',
    scope: 'openid', state: estado, nonce: crypto.randomUUID(), login_hint: login,
  }));
  guardar(r);
  const acao = (await r.text()).match(/"loginAction":\s*("[^"]+")/);
  if (!acao) throw new Falha(5, 'a página de login da Poliedro mudou de formato');
  const destino = JSON.parse(acao[1]).replace(/&amp;/g, '&');
  if (new URL(destino).origin !== API) throw new Falha(5, 'a página de login aponta para um endereço inesperado');
  // Uma tentativa só: repetir uma senha recusada pode bloquear a conta.
  r = await pedir(destino, {
    method: 'POST', redirect: 'manual',
    headers: { cookie: Object.entries(cookies).map(([k, v]) => `${k}=${v}`).join('; ') },
    body: new URLSearchParams({ username: login, password: senha, login: '' }),
  }, 1);
  const volta = new URLSearchParams((r.headers.get('location') || '').split('#')[1] || '');
  if (!volta.get('code')) {
    const pagina = r.status === 200 ? await r.text() : '';
    if (/name="(otp|totp)"|login-otp|captcha/i.test(pagina)) throw new Falha(4, 'a Poliedro pediu verificação extra (código ou captcha)');
    if (r.status >= 500) throw new Falha(5, `o login da Poliedro respondeu HTTP ${r.status}`);
    throw new Falha(3, 'a Poliedro recusou o login (usuário, senha ou ação pendente na conta)');
  }
  if (volta.get('state') !== estado) throw new Falha(5, 'resposta de login não corresponde ao pedido');
  r = await pedir(`${OIDC}/token`, {
    method: 'POST',
    body: new URLSearchParams({ grant_type: 'authorization_code', client_id: 'livro-digital', redirect_uri: RETORNO, code: volta.get('code') }),
  }, 1);
  const { access_token: chave } = await r.json().catch(() => ({}));
  if (!chave) throw new Falha(3, `a Poliedro não liberou a sessão (HTTP ${r.status})`);
  r = await pedir(`${API}/livro-digital/api/v2/auth/signon`, {
    method: 'POST', headers: { authorization: `Bearer ${chave}`, 'content-type': 'application/json' },
    body: JSON.stringify({ token: chave }),
  });
  const { data } = await r.json().catch(() => ({}));
  if (!data?.user) throw new Falha(3, `o livro digital não reconheceu a conta (HTTP ${r.status})`);
  const perfil = [].concat(data.user.perfil)[0];
  const sessao = {
    conta: contaAtual(), token: data.token || chave, perfil,
    escolas: (data.user.escolas || []).map(e => ({
      id: e.idEscola, turmas: (e.cursos || []).map(c => c.idTurma),
      livros: [...new Set([...(e.livros || []), ...(e.livrosProfessor || [])])],
    })),
  };
  if (!sessao.escolas.length) throw new Falha(5, 'a conta não tem escola vinculada no livro digital');
  gravarCache('sessao.json', sessao);
  return sessao;
}

const contaAtual = () => crypto.createHash('sha256').update(credenciais()[0]).digest('hex').slice(0, 16);

let sessaoAtual = null;
let login = null;  // pedidos simultâneos com sessão vencida fazem um login só
async function sessao(renovar = false) {
  if (!renovar && !sessaoAtual) {
    const guardada = lerCache('sessao.json', 7 * DIA);  // o token da Poliedro vale 8 dias
    if (guardada?.conta === contaAtual()) sessaoAtual = guardada;
  }
  if (renovar || !sessaoAtual) {
    login ||= entrar().finally(() => { login = null; });
    sessaoAtual = await login;
  }
  return sessaoAtual;
}

async function api(caminho, corpo) {
  const usada = await sessao();
  const chamar = s => pedir(`${API}${caminho}`, {
    method: corpo === undefined ? 'GET' : 'POST',
    headers: { authorization: `Bearer ${s.token}`, 'content-type': 'application/json' },
    ...(corpo ? { body: JSON.stringify(corpo) } : {}),
  });
  let r = await chamar(usada);
  if (r.status === 401 || r.status === 403) {
    // outro pedido pode já ter renovado a sessão
    r = await chamar(sessaoAtual === usada ? await sessao(true) : sessaoAtual);
  }
  if (!r.ok) throw new Falha(5, `a Poliedro respondeu HTTP ${r.status} em ${caminho.split('?')[0]}`);
  return r.json();
}

module.exports = { API, PARALELO, DIA, Falha, simplificar, limpo, slug, contem, emParalelo, lerCache, gravarCache,
  gravar, pedir, sessao, api };
