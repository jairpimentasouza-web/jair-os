/**
 * CEJA OS — Edge Function "acessos"
 *
 * Único caminho para criar e administrar contas da equipe do CEJA. O navegador NUNCA recebe a
 * chave secreta: ele envia o token da sessão e esta função confere, no servidor, quem é e o que pode fazer.
 *
 *  - Direção (com segundo fator): cria e administra as contas da equipe, inclusive outras contas da direção.
 *    Ninguém administra o próprio acesso por aqui, e o banco não deixa a escola ficar sem direção.
 *  - Qualquer pessoa da equipe: troca a própria senha (confirmando a atual).
 *  - Chave de recuperação (guardada só como hash no banco): devolve o acesso a uma conta da direção,
 *    ou cria a primeira, se não houver nenhuma.
 *
 * Login: usuário + senha. O e-mail de login é sintético, no domínio reservado ".invalid" (RFC 2606):
 * nenhuma mensagem pode chegar a terceiros. Senhas provisórias só aparecem na resposta para quem as criou;
 * nunca são gravadas em log ou auditoria.
 */
import { createClient } from 'npm:@supabase/supabase-js@2.118.0';

const DOMINIO_LOGIN = 'acesso.ceja-os.invalid';
const CODIGO = 'ceja';
const SITE = 'https://jairpimentasouza-web.github.io';
const SEGMENTOS = ['EI', 'EF1', 'EF2', 'EM', 'EJA', 'TEC'];
const RE_USUARIO = /^[a-z0-9]+([._-][a-z0-9]+)*$/;
const RE_EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

function chave(nomeJson: string, legado: string): string {
  try {
    const k = JSON.parse(Deno.env.get(nomeJson) ?? '{}');
    if (typeof k.default === 'string' && k.default) return k.default;
  } catch { /* usa a chave legada */ }
  const v = Deno.env.get(legado);
  if (!v) throw new Error(`chave ${nomeJson} ausente`);
  return v;
}
const URL_PROJETO = Deno.env.get('SUPABASE_URL')!;
const SECRETA = chave('SUPABASE_SECRET_KEYS', 'SUPABASE_SERVICE_ROLE_KEY');
const PUBLICA = chave('SUPABASE_PUBLISHABLE_KEYS', 'SUPABASE_ANON_KEY');
const opcoes = { auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false } };
const admin = createClient(URL_PROJETO, SECRETA, opcoes);
console.log(`acessos: chave de servidor ${SECRETA.startsWith('sb_secret_') ? 'nova (sb_secret)' : 'LEGADA (service_role) — migre antes do fim de 2026'}`);

const ORIGENS = (Deno.env.get('CEJA_ORIGENS_PERMITIDAS') ?? SITE).split(',').map((s) => s.trim()).filter(Boolean);
function cors(req: Request): Record<string, string> {
  const origem = req.headers.get('origin') ?? '';
  const permitida = ORIGENS.includes(origem) ? origem : ORIGENS[0] ?? 'null';
  return {
    'Access-Control-Allow-Origin': permitida,
    'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
    'Access-Control-Allow-Methods': 'POST, OPTIONS',
    'Access-Control-Max-Age': '600',
    Vary: 'Origin',
  };
}

class Falha extends Error {
  constructor(public status: number, public codigo: string, mensagem: string) {
    super(mensagem);
  }
}
const falha = (status: number, codigo: string, mensagem: string) => new Falha(status, codigo, mensagem);

const emailLogin = (usuario: string) => `${CODIGO}.${usuario}@${DOMINIO_LOGIN}`;

// ---------------------------------------------------------------- utilidades
function gerarSenha(): string {
  const alfabeto = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnpqrstuvwxyz23456789';
  const limite = 256 - (256 % alfabeto.length);
  for (;;) {
    const out: string[] = [];
    while (out.length < 12) {
      const b = crypto.getRandomValues(new Uint8Array(24));
      for (const x of b) if (x < limite && out.length < 12) out.push(alfabeto[x % alfabeto.length]);
    }
    const s = `${out.slice(0, 4).join('')}-${out.slice(4, 8).join('')}-${out.slice(8).join('')}`;
    if (/[A-Z]/.test(s) && /[a-z]/.test(s) && /[0-9]/.test(s)) return s;
  }
}

async function sha256Hex(texto: string): Promise<string> {
  const h = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(texto));
  return [...new Uint8Array(h)].map((b) => b.toString(16).padStart(2, '0')).join('');
}
function iguaisTempoConstante(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let d = 0;
  for (let i = 0; i < a.length; i++) d |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return d === 0;
}

function texto(v: unknown, campo: string, min: number, max: number): string {
  const s = typeof v === 'string' ? v.trim().replace(/\s+/g, ' ') : '';
  if (s.length < min || s.length > max) throw falha(400, 'DADOS_INVALIDOS', `${campo}: informe entre ${min} e ${max} caracteres.`);
  return s;
}
function uuid(v: unknown, campo = 'id'): string {
  if (typeof v !== 'string' || !/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(v)) {
    throw falha(400, 'DADOS_INVALIDOS', `${campo} inválido.`);
  }
  return v.toLowerCase();
}
function normalizarUsuario(v: unknown): string {
  const s = typeof v === 'string' ? v.trim().toLowerCase() : '';
  if (s.length < 3 || s.length > 30 || !RE_USUARIO.test(s)) {
    throw falha(400, 'DADOS_INVALIDOS', 'Usuário: de 3 a 30 caracteres, apenas letras minúsculas, números, ponto, hífen ou sublinhado (sem acentos).');
  }
  return s;
}
function emailContato(v: unknown): string | null {
  if (v === undefined || v === null || v === '') return null;
  const s = String(v).trim().toLowerCase();
  if (s.length > 120 || !RE_EMAIL.test(s)) throw falha(400, 'DADOS_INVALIDOS', 'E-mail de contato inválido.');
  return s;
}
function slug(nome: string): string {
  const partes = nome.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().replace(/[^a-z0-9 ]/g, ' ')
    .split(' ').filter((p) => p && !['da', 'de', 'do', 'das', 'dos', 'e'].includes(p));
  const base = partes.length > 1 ? `${partes[0]}.${partes[partes.length - 1]}` : (partes[0] ?? 'usuario');
  return base.slice(0, 26).replace(/[._-]+$/, '') || 'usuario';
}
function validarNovaSenha(nova: unknown, usuario: string): string {
  const s = typeof nova === 'string' ? nova : '';
  if (s.length < 10 || s.length > 72) throw falha(400, 'SENHA_FRACA', 'A senha deve ter de 10 a 72 caracteres.');
  if (!/[A-Za-zÀ-ÿ]/.test(s) || !/[0-9]/.test(s)) throw falha(400, 'SENHA_FRACA', 'Use letras e números na senha.');
  if (usuario && s.toLowerCase().includes(usuario.toLowerCase())) throw falha(400, 'SENHA_FRACA', 'A senha não pode conter o seu usuário.');
  if (/^(.)\1+$/.test(s) || /^(?:0123456789|1234567890|12345678910)/.test(s)) throw falha(400, 'SENHA_FRACA', 'Senha muito previsível.');
  return s;
}

/** Senha que já apareceu em vazamentos públicos? Só os 5 primeiros caracteres do hash saem daqui; se o serviço não responder, segue. */
async function senhaVazada(senha: string): Promise<boolean> {
  try {
    const h = await crypto.subtle.digest('SHA-1', new TextEncoder().encode(senha));
    const hex = [...new Uint8Array(h)].map((b) => b.toString(16).padStart(2, '0')).join('').toUpperCase();
    const r = await fetch(`https://api.pwnedpasswords.com/range/${hex.slice(0, 5)}`, { headers: { 'Add-Padding': 'true' }, signal: AbortSignal.timeout(3000) });
    if (!r.ok) return false;
    return (await r.text()).split('\n').some((l) => { const [fim, n] = l.trim().split(':'); return fim === hex.slice(5) && Number(n) > 0; });
  } catch {
    return false;
  }
}

async function rpc<T = unknown>(fn: string, args: Record<string, unknown>): Promise<T> {
  const { data, error } = await admin.rpc(fn, args);
  if (error) {
    const msg = error.message ?? '';
    if (/ULTIMA_DIRECAO/.test(msg)) throw falha(409, 'ULTIMA_DIRECAO', 'A escola precisa ter ao menos uma conta da direção ativa.');
    if (/perfis_escola_id_usuario_key/.test(msg)) throw falha(409, 'USUARIO_EM_USO', 'Este usuário já existe.');
    if (/check constraint/.test(msg)) throw falha(400, 'DADOS_INVALIDOS', 'Dados fora do formato permitido.');
    console.error(`rpc ${fn}:`, msg);
    throw falha(500, 'ERRO_BANCO', 'Não foi possível concluir a operação no banco de dados.');
  }
  return data as T;
}
const registrar = (escola: string, usuario: string | null, acao: string, dados: Record<string, unknown>) =>
  rpc('acesso_registrar', { p_escola: escola, p_usuario: usuario, p_acao: acao, p_dados: dados });

// ---------------------------------------------------------------- identidade
type Perfil = { id: string; escola_id: string; nome: string; usuario: string; papeis: string[]; escopos: string[]; ativo: boolean; deve_trocar_senha: boolean };
type Escola = { id: string; codigo: string; nome: string; status: string };
type Ator = { id: string; email: string; aal: string; perfil: Perfil; escola: Escola };
type Contexto = { perfil: Perfil | null; escola: Escola; sessao_ok: boolean };

function claims(token: string): Record<string, unknown> {
  try {
    const p = token.split('.')[1].replace(/-/g, '+').replace(/_/g, '/');
    return JSON.parse(atob(p + '='.repeat((4 - (p.length % 4)) % 4)));
  } catch {
    return {};
  }
}

async function autenticar(req: Request): Promise<Ator> {
  const token = (req.headers.get('authorization') ?? '').replace(/^Bearer\s+/i, '');
  if (!token || token.split('.').length !== 3) throw falha(401, 'SESSAO_INVALIDA', 'Entre novamente no sistema.');
  // Valida assinatura, expiração e existência da sessão no servidor de autenticação
  const { data, error } = await admin.auth.getUser(token);
  if (error || !data?.user) throw falha(401, 'SESSAO_INVALIDA', 'Sua sessão terminou. Entre novamente.');
  const c = claims(token); // só depois de validado acima
  const ctx = await rpc<Contexto>('acesso_perfil', { p_user: data.user.id, p_sessao: c.session_id ?? null });
  if (!ctx.sessao_ok) throw falha(401, 'SESSAO_INVALIDA', 'Sua sessão terminou. Entre novamente.');
  if (!ctx.perfil) throw falha(403, 'SEM_PERMISSAO', 'Conta sem perfil de acesso.');
  if (!ctx.perfil.ativo) throw falha(403, 'CONTA_INATIVA', 'Conta desativada.');
  return { id: data.user.id, email: data.user.email ?? '', aal: String(c.aal ?? 'aal1'), perfil: ctx.perfil, escola: ctx.escola };
}

function exigirDiretor(a: Ator) {
  if (!a.perfil.papeis.includes('diretor')) throw falha(403, 'SEM_PERMISSAO', 'Somente a direção gerencia acessos.');
  if (a.escola.status !== 'ativa') throw falha(403, 'SISTEMA_BLOQUEADO', 'O acesso ao sistema está bloqueado.');
  if (a.perfil.deve_trocar_senha) throw falha(403, 'TROCAR_SENHA', 'Defina sua senha definitiva antes de continuar.');
  if (a.aal !== 'aal2') throw falha(403, 'MFA_OBRIGATORIO', 'Confirme o segundo fator (aplicativo autenticador) para continuar.');
}

// ---------------------------------------------------------------- contas
async function criarContaAuth(email: string, senha: string): Promise<string> {
  await rpc('acesso_autorizar', { p_email: email }); // sem isto o banco recusa a conta (o cadastro público fica sem efeito)
  const { data, error } = await admin.auth.admin.createUser({ email, password: senha, email_confirm: true, app_metadata: { escola: CODIGO } });
  if (error || !data?.user) {
    if (/already|registered|exists/i.test(error?.message ?? '')) throw falha(409, 'USUARIO_EM_USO', 'Este usuário já existe.');
    console.error('createUser:', error?.message);
    throw falha(500, 'ERRO_AUTH', 'Não foi possível criar a conta de acesso.');
  }
  return data.user.id;
}
async function removerContaAuth(id: string) {
  const { error } = await admin.auth.admin.deleteUser(id);
  if (error) console.error('deleteUser:', error.message);
}

async function usuarioDisponivel(escolaId: string, base: string): Promise<string> {
  const { data, error } = await admin.from('perfis').select('usuario').eq('escola_id', escolaId).like('usuario', `${base}%`);
  if (error) throw falha(500, 'ERRO_BANCO', 'Falha ao consultar usuários.');
  const usados = new Set((data ?? []).map((r) => r.usuario));
  if (!usados.has(base)) return base;
  for (let i = 2; i < 1000; i++) if (!usados.has(`${base}${i}`)) return `${base}${i}`;
  throw falha(409, 'USUARIO_EM_USO', 'Escolha outro usuário.');
}

type DadosMembro = { nome: unknown; usuario?: unknown; email?: unknown; papeis: string[]; escopos?: unknown };
const PAPEIS = ['professor', 'coordenador', 'diretor'];
function validarPapeis(papeis: unknown): string[] {
  const lista = Array.isArray(papeis) ? [...new Set(papeis.map(String))] : [];
  if (!lista.length || lista.some((p) => !PAPEIS.includes(p))) throw falha(400, 'DADOS_INVALIDOS', 'Perfil de acesso inválido.');
  return lista;
}
function validarEscopos(escopos: unknown, papeis: string[]): string[] {
  if (!papeis.includes('coordenador')) return [];
  const lista = Array.isArray(escopos) ? [...new Set(escopos.map(String))] : [];
  if (!lista.length || lista.some((s) => !SEGMENTOS.includes(s))) throw falha(400, 'DADOS_INVALIDOS', 'Informe os segmentos que a coordenação acompanha.');
  return lista;
}

async function criarMembro(escola: Escola, d: DadosMembro, criadoPor: string | null) {
  const nome = texto(d.nome, 'Nome', 3, 120);
  const papeis = d.papeis;
  const escopos = validarEscopos(d.escopos, papeis);
  const email = emailContato(d.email);
  const usuario = d.usuario ? normalizarUsuario(d.usuario) : await usuarioDisponivel(escola.id, slug(nome));
  const senha = gerarSenha();
  const id = await criarContaAuth(emailLogin(usuario), senha);
  try {
    await rpc('acesso_perfil_criar', {
      p_user: id, p_escola: escola.id, p_nome: nome, p_usuario: usuario, p_papeis: papeis, p_escopos: escopos, p_email: email, p_criado_por: criadoPor,
    });
  } catch (e) {
    await removerContaAuth(id);
    throw e;
  }
  await registrar(escola.id, criadoPor, 'conta_criada', { alvo: id, usuario, papeis, escopos });
  return { id, nome, usuario, papeis, escopos, senha_provisoria: senha };
}

/** Nova senha. Depois de uma restauração de backup, o cadastro volta sem o login: aqui ele é recriado com o mesmo id. */
async function definirSenha(id: string, usuario: string, senha: string, meta: Record<string, unknown>, extra: Record<string, unknown> = {}) {
  const r = await admin.auth.admin.updateUserById(id, { password: senha, ...extra });
  if (!r.error) return;
  if (r.error.status !== 404) throw falha(500, 'ERRO_AUTH', 'Não foi possível redefinir a senha.');
  const email = emailLogin(usuario);
  await rpc('acesso_autorizar', { p_email: email });
  const n = await admin.auth.admin.createUser({ id, email, password: senha, email_confirm: true, app_metadata: meta });
  if (n.error) throw falha(500, 'ERRO_AUTH', 'Não foi possível recriar o login desta conta.');
}
async function encerrarSessoes(id: string) {
  await rpc('acesso_encerrar_sessoes', { p_user: id });
}
async function removerFatores(id: string): Promise<number> {
  const { data, error } = await admin.auth.admin.mfa.listFactors({ userId: id });
  if (error) throw falha(500, 'ERRO_AUTH', 'Não foi possível consultar o segundo fator.');
  let n = 0;
  for (const f of data?.factors ?? []) {
    const r = await admin.auth.admin.mfa.deleteFactor({ id: f.id, userId: id });
    if (r.error) throw falha(500, 'ERRO_AUTH', 'Não foi possível remover o segundo fator.');
    n++;
  }
  return n;
}

/** Só a direção administra contas, e nunca a própria. */
async function alvoPermitido(a: Ator, alvoId: string): Promise<Perfil> {
  exigirDiretor(a);
  const { perfil } = await rpc<Contexto>('acesso_perfil', { p_user: alvoId });
  if (!perfil) throw falha(404, 'NAO_ENCONTRADO', 'Conta não encontrada.');
  if (alvoId === a.id) throw falha(403, 'SEM_PERMISSAO', 'Use "Minha conta" para alterar o seu próprio acesso.');
  return perfil;
}

/** Confere a senha de quem pede sem afetar a sessão aberta (sessão temporária, encerrada em seguida). */
async function conferirSenha(a: Ator, senha: unknown) {
  if (typeof senha !== 'string' || !senha) throw falha(400, 'DADOS_INVALIDOS', 'Informe a senha atual.');
  const tmp = createClient(URL_PROJETO, PUBLICA, opcoes);
  const login = await tmp.auth.signInWithPassword({ email: a.email, password: senha });
  if (login.error || !login.data.session) throw falha(400, 'SENHA_ATUAL_INCORRETA', 'Senha atual incorreta.');
  await admin.auth.admin.signOut(login.data.session.access_token, 'local');
}

// ---------------------------------------------------------------- chave de recuperação
async function conferirChave(v: unknown, escola: string) {
  const { data, error } = await admin.from('plataforma_config').select('valor').eq('chave', 'chave_mestra_sha256').maybeSingle();
  if (error) throw falha(500, 'ERRO_BANCO', 'Falha ao ler a configuração.');
  if (!data?.valor) throw falha(403, 'NAO_CONFIGURADO', 'A chave de recuperação ainda não foi criada.');
  const ok = typeof v === 'string' && v.length >= 32 && iguaisTempoConstante(await sha256Hex(v), data.valor);
  if (!ok) {
    // registra até 20 recusas por hora: tentativas em massa não podem encher o banco
    const { count } = await admin.from('auditoria').select('id', { count: 'exact', head: true }).eq('acao', 'chave_recuperacao_recusada').gte('criado_em', new Date(Date.now() - 3600000).toISOString());
    if ((count ?? 0) < 20) await registrar(escola, null, 'chave_recuperacao_recusada', {});
    await new Promise((r) => setTimeout(r, 1500));
    throw falha(403, 'CHAVE_INVALIDA', 'Chave de recuperação incorreta.');
  }
}

// ---------------------------------------------------------------- ações
type Corpo = Record<string, unknown>;
type Acao = (c: Corpo, a: Ator) => Promise<unknown>;

const publicas: Record<string, (c: Corpo) => Promise<unknown>> = {
  /** Devolve o acesso a uma conta da direção. Se a escola não tiver nenhuma, cria a primeira com o usuário informado. */
  async recuperar(c) {
    const { data: escola } = await admin.from('escolas').select('id, codigo, nome, status').single<Escola>();
    if (!escola) throw falha(500, 'ERRO_BANCO', 'Cadastro da escola não encontrado.');
    await conferirChave(c.chave, escola.id);
    const usuario = normalizarUsuario(c.usuario);
    const { data: direcao, error } = await admin.from('perfis').select('id, nome, usuario').contains('papeis', ['diretor']);
    if (error) throw falha(500, 'ERRO_BANCO', 'Falha ao consultar a direção.');
    if (!direcao.length) return await criarMembro(escola, { nome: 'Direção (conta principal)', usuario, papeis: ['diretor'] }, null);
    const alvo = direcao.find((p) => p.usuario === usuario);
    if (!alvo) throw falha(404, 'NAO_ENCONTRADO', 'Não há conta da direção com este usuário.');
    const senha = gerarSenha();
    await definirSenha(alvo.id, usuario, senha, { escola: CODIGO }, { ban_duration: 'none' });
    const fatores = await removerFatores(alvo.id);
    await rpc('acesso_perfil_atualizar', { p_user: alvo.id, p: { deve_trocar_senha: true, ativo: true } });
    await encerrarSessoes(alvo.id);
    await registrar(escola.id, alvo.id, 'direcao_acesso_recuperado', { usuario, fatores_removidos: fatores });
    return { usuario, nome: alvo.nome, senha_provisoria: senha };
  },
};

const autenticadas: Record<string, Acao> = {
  // ----- qualquer usuário
  async minha_senha(c, a) {
    const nova = validarNovaSenha(c.nova, a.perfil.usuario);
    if (c.atual === nova) throw falha(400, 'SENHA_FRACA', 'A nova senha deve ser diferente da atual.');
    await conferirSenha(a, c.atual);
    if (await senhaVazada(nova)) throw falha(400, 'SENHA_VAZADA', 'Esta senha já apareceu em vazamentos na internet. Escolha outra.');
    const r = await admin.auth.admin.updateUserById(a.id, { password: nova });
    if (r.error) throw falha(400, 'SENHA_RECUSADA', 'A senha foi recusada pela política de senhas. Use uma senha mais forte.');
    await rpc('acesso_perfil_atualizar', { p_user: a.id, p: { deve_trocar_senha: false } });
    await encerrarSessoes(a.id); // quem estiver usando a senha antiga em outro aparelho cai na hora
    await registrar(a.escola.id, a.id, 'senha_alterada', {});
    return { alterada: true };
  },

  // ----- direção da escola
  async equipe_listar(_c, a) {
    exigirDiretor(a);
    return { equipe: await rpc('acesso_equipe', { p_escola: a.escola.id }) };
  },

  async usuario_sugerir(c, a) {
    exigirDiretor(a);
    return { usuario: await usuarioDisponivel(a.escola.id, slug(texto(c.nome, 'Nome', 3, 120))) };
  },

  async membro_criar(c, a) {
    exigirDiretor(a);
    const papeis = validarPapeis(c.papeis);
    return { conta: await criarMembro(a.escola, { nome: c.nome, usuario: c.usuario, email: c.email, papeis, escopos: c.escopos }, a.id) };
  },

  async membro_atualizar(c, a) {
    exigirDiretor(a);
    const id = uuid(c.usuario_id, 'usuario_id');
    const eu = id === a.id;
    if (eu && (c.papeis !== undefined || c.escopos !== undefined)) throw falha(403, 'SEM_PERMISSAO', 'Outra pessoa da direção precisa alterar o seu perfil.');
    const alvo = eu ? a.perfil : await alvoPermitido(a, id);
    const p: Record<string, unknown> = {};
    if (c.nome !== undefined) p.nome = texto(c.nome, 'Nome', 3, 120);
    if (c.papeis !== undefined) {
      p.papeis = validarPapeis(c.papeis);
      p.escopos = validarEscopos(c.escopos ?? alvo.escopos, p.papeis as string[]);
    } else if (c.escopos !== undefined) {
      p.escopos = validarEscopos(c.escopos, alvo.papeis);
    }
    if (!Object.keys(p).length) throw falha(400, 'DADOS_INVALIDOS', 'Nada a alterar.');
    await rpc('acesso_perfil_atualizar', { p_user: alvo.id, p });
    if (c.email !== undefined) {
      const u = await admin.from('perfis').update({ email_contato: emailContato(c.email) }).eq('id', alvo.id);
      if (u.error) throw falha(500, 'ERRO_BANCO', 'Falha ao atualizar o e-mail de contato.');
    }
    if (!eu) await encerrarSessoes(alvo.id); // novas permissões valem a partir do próximo login
    await registrar(a.escola.id, a.id, 'conta_alterada', { alvo: alvo.id, ...p });
    return { alterada: true };
  },

  async conta_redefinir_senha(c, a) {
    const alvo = await alvoPermitido(a, uuid(c.usuario_id, 'usuario_id'));
    const senha = gerarSenha();
    await definirSenha(alvo.id, alvo.usuario, senha, { escola: CODIGO });
    await rpc('acesso_perfil_atualizar', { p_user: alvo.id, p: { deve_trocar_senha: true } });
    await encerrarSessoes(alvo.id);
    await registrar(a.escola.id, a.id, 'senha_redefinida', { alvo: alvo.id });
    return { usuario: alvo.usuario, senha_provisoria: senha };
  },

  async conta_redefinir_mfa(c, a) {
    const alvo = await alvoPermitido(a, uuid(c.usuario_id, 'usuario_id'));
    const n = await removerFatores(alvo.id);
    await encerrarSessoes(alvo.id);
    await registrar(a.escola.id, a.id, 'mfa_redefinido', { alvo: alvo.id, fatores_removidos: n });
    return { fatores_removidos: n };
  },

  async conta_ativar(c, a) {
    const alvo = await alvoPermitido(a, uuid(c.usuario_id, 'usuario_id'));
    const ativo = Boolean(c.ativo);
    await rpc('acesso_perfil_atualizar', { p_user: alvo.id, p: { ativo } }); // primeiro o banco: ele recusa tirar a última direção
    const r = await admin.auth.admin.updateUserById(alvo.id, { ban_duration: ativo ? 'none' : '876000h' });
    if (r.error) throw falha(500, 'ERRO_AUTH', 'Não foi possível concluir a alteração do acesso. Tente de novo.');
    if (!ativo) await encerrarSessoes(alvo.id);
    await registrar(a.escola.id, a.id, ativo ? 'conta_reativada' : 'conta_desativada', { alvo: alvo.id });
    return { ativo };
  },

  /** Troca a chave de recuperação: a anterior deixa de valer e a nova aparece uma única vez. */
  async chave_nova(c, a) {
    exigirDiretor(a);
    await conferirSenha(a, c.senha);
    const chaveNova = [...crypto.getRandomValues(new Uint8Array(32))].map((b) => b.toString(16).padStart(2, '0')).join('').match(/.{8}/g)!.join('-');
    const { error } = await admin.from('plataforma_config').upsert({ chave: 'chave_mestra_sha256', valor: await sha256Hex(chaveNova), atualizado_em: new Date().toISOString() });
    if (error) throw falha(500, 'ERRO_BANCO', 'Não foi possível gravar a nova chave.');
    await registrar(a.escola.id, a.id, 'chave_recuperacao_trocada', {});
    return { chave: chaveNova };
  },
};

// ---------------------------------------------------------------- servidor
Deno.serve(async (req) => {
  const h = { ...cors(req), 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' };
  const responder = (status: number, corpo: unknown) => new Response(JSON.stringify(corpo), { status, headers: h });
  if (req.method === 'OPTIONS') return new Response(null, { status: 204, headers: h });
  if (req.method !== 'POST') return responder(405, { ok: false, codigo: 'METODO', mensagem: 'Use POST.' });
  try {
    const bruto = await req.text();
    if (bruto.length > 20000) throw falha(413, 'GRANDE_DEMAIS', 'Requisição grande demais.');
    let corpo: Corpo;
    try {
      corpo = JSON.parse(bruto || '{}');
    } catch {
      throw falha(400, 'DADOS_INVALIDOS', 'JSON inválido.');
    }
    const acao = String(corpo.acao ?? '');
    if (Object.hasOwn(publicas, acao)) return responder(200, { ok: true, ...(await publicas[acao](corpo)) as object });
    if (!Object.hasOwn(autenticadas, acao)) throw falha(400, 'ACAO_DESCONHECIDA', 'Ação desconhecida.');
    const ator = await autenticar(req);
    return responder(200, { ok: true, ...(await autenticadas[acao](corpo, ator)) as object });
  } catch (e) {
    if (e instanceof Falha) return responder(e.status, { ok: false, codigo: e.codigo, mensagem: e.message });
    console.error('erro interno:', e instanceof Error ? e.message : e);
    return responder(500, { ok: false, codigo: 'ERRO_INTERNO', mensagem: 'Erro interno. Tente novamente em instantes.' });
  }
});
