/**
 * CEJA OS — Edge Function "familias" (acessos do portal da família)
 *
 * A escola (coordenação do segmento ou direção) cria as contas de acesso dos responsáveis e dos
 * próprios estudantes — uma a uma ou para a turma inteira —, redefine senhas e desativa contas.
 * A família troca a própria senha no primeiro acesso.
 *
 * Toda permissão é conferida NO BANCO, com o token de quem pede (funções familia_pode_gerir_*,
 * familia_acessos_turma): a função só usa a chave de serviço para criar a conta no Auth.
 * Login da família: usuário (resp.<matrícula> / est.<matrícula>) + senha.
 */
import { createClient, type SupabaseClient } from 'npm:@supabase/supabase-js@2.118.0';

const CODIGO = 'ceja';
const DOMINIO_LOGIN = 'acesso.ceja-os.invalid';
const SITE = 'https://jairpimentasouza-web.github.io';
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
const comoUsuario = (token: string) => createClient(URL_PROJETO, PUBLICA, { ...opcoes, global: { headers: { Authorization: `Bearer ${token}` } } });

const ORIGENS = (Deno.env.get('CEJA_ORIGENS_PERMITIDAS') ?? SITE).split(',').map((s) => s.trim()).filter(Boolean);
function cors(req: Request): Record<string, string> {
  const origem = req.headers.get('origin') ?? '';
  const permitida = ORIGENS.includes(origem) ? origem : ORIGENS[0] ?? 'null';
  return { 'Access-Control-Allow-Origin': permitida, 'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
    'Access-Control-Allow-Methods': 'POST, OPTIONS', 'Access-Control-Max-Age': '600', Vary: 'Origin' };
}
class Falha extends Error {
  constructor(public status: number, public codigo: string, mensagem: string) { super(mensagem); }
}
const falha = (s: number, c: string, m: string) => new Falha(s, c, m);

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
const RE_UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
function uuid(v: unknown, campo: string): string {
  if (typeof v !== 'string' || !RE_UUID.test(v)) throw falha(400, 'DADOS_INVALIDOS', `${campo} inválido.`);
  return v.toLowerCase();
}
function texto(v: unknown, min: number, max: number): string | null {
  const s = typeof v === 'string' ? v.trim().replace(/\s+/g, ' ') : '';
  if (!s) return null;
  if (s.length < min || s.length > max) throw falha(400, 'DADOS_INVALIDOS', `Use de ${min} a ${max} caracteres.`);
  return s;
}
const semAcento = (s: string) => s.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();
function baseUsuario(tipo: string, matricula: string | null, nome: string): string {
  const m = semAcento(matricula ?? '').replace(/[^a-z0-9]/g, '');
  const n = semAcento(nome).replace(/[^a-z ]/g, ' ').trim().split(/\s+/).filter(Boolean);
  const id = m || (n.length > 1 ? `${n[0]}.${n[n.length - 1]}` : n[0] || 'familia');
  return `${tipo === 'estudante' ? 'est' : 'resp'}.${id}`.slice(0, 28).replace(/[._-]+$/, '');
}

// Erros do banco (consultas feitas com o token de quem pede) viram mensagens claras
async function rpcUsuario<T = unknown>(cli: SupabaseClient, fn: string, args: Record<string, unknown>): Promise<T> {
  const { data, error } = await cli.rpc(fn, args);
  if (error) {
    const m = (error.message ?? '').match(/^([A-Z_]{4,}):\s*(.*)$/s);
    if (m) throw falha(m[1] === 'SEM_PERMISSAO' ? 403 : 400, m[1], m[2]);
    console.error(`rpc ${fn}:`, error.message);
    throw falha(500, 'ERRO_BANCO', 'Não foi possível consultar o banco de dados.');
  }
  return data as T;
}
async function rpcServico(fn: string, args: Record<string, unknown>) {
  const { data, error } = await admin.rpc(fn, args);
  if (error) {
    if (/USUARIO_EM_USO|duplicate key/.test(error.message ?? '')) throw falha(409, 'USUARIO_EM_USO', 'Este usuário já existe.');
    console.error(`rpc ${fn}:`, error.message);
    throw falha(500, 'ERRO_BANCO', 'Não foi possível gravar no banco de dados.');
  }
  return data;
}
const registrar = (escola: string | null, usuario: string | null, acao: string, dados: Record<string, unknown>) =>
  admin.rpc('acesso_registrar', { p_escola: escola, p_usuario: usuario, p_acao: acao, p_dados: dados });

async function usuarioLivre(escola: string, base: string): Promise<string> {
  const [a, b] = await Promise.all([
    admin.from('familia_contas').select('usuario').eq('escola_id', escola).like('usuario', `${base}%`),
    admin.from('perfis').select('usuario').eq('escola_id', escola).like('usuario', `${base}%`),
  ]);
  const usados = new Set([...(a.data ?? []), ...(b.data ?? [])].map((r) => r.usuario));
  if (!usados.has(base)) return base;
  for (let i = 2; i < 100; i++) if (!usados.has(`${base}-${i}`)) return `${base}-${i}`;
  throw falha(409, 'USUARIO_EM_USO', 'Não foi possível gerar um usuário livre.');
}

type Gerir = { escola_id: string; codigo: string; aluno_id: string; nome: string; matricula: string | null; maior: boolean | null; tem_estudante: boolean; responsaveis: number };
async function criarConta(g: Gerir, tipo: 'responsavel' | 'estudante', nome: string, parentesco: string | null, autorizado: boolean, criadoPor: string) {
  const usuario = await usuarioLivre(g.escola_id, baseUsuario(tipo, g.matricula, g.nome));
  const senha = gerarSenha();
  const email = `${CODIGO}.${usuario}@${DOMINIO_LOGIN}`;
  await rpcServico('acesso_autorizar', { p_email: email }); // sem isto o banco recusa a conta
  const { data, error } = await admin.auth.admin.createUser({ email, password: senha, email_confirm: true,
    app_metadata: { escola: CODIGO, familia: tipo } });
  if (error || !data?.user) {
    if (/already|registered|exists/i.test(error?.message ?? '')) throw falha(409, 'USUARIO_EM_USO', 'Este usuário já existe.');
    console.error('createUser:', error?.message);
    throw falha(500, 'ERRO_AUTH', 'Não foi possível criar a conta de acesso.');
  }
  try {
    await rpcServico('familia_conta_criar', { p_user: data.user.id, p_escola: g.escola_id, p_tipo: tipo, p_nome: nome, p_usuario: usuario,
      p_aluno: g.aluno_id, p_parentesco: parentesco, p_autorizado: autorizado, p_criado_por: criadoPor });
  } catch (e) {
    await admin.auth.admin.deleteUser(data.user.id);
    throw e;
  }
  await registrar(g.escola_id, criadoPor, 'familia_conta_criada', { alvo: data.user.id, usuario, tipo, aluno: g.aluno_id });
  const aviso = tipo === 'responsavel' && !autorizado && g.maior !== false
    ? (g.maior === null ? 'Informe a data de nascimento do estudante: sem ela o responsável não vê os dados.'
      : 'Estudante maior de idade: o responsável só verá os dados depois que a escola registrar a autorização do estudante.')
    : null;
  return { user_id: data.user.id, nome, tipo, usuario, senha_provisoria: senha, aluno: g.nome, aviso };
}

/** Nova senha. Depois de uma restauração de backup, o cadastro volta sem o login: aqui ele é recriado com o mesmo id. */
async function definirSenha(id: string, usuario: string, senha: string, meta: Record<string, unknown>, extra: Record<string, unknown> = {}) {
  const r = await admin.auth.admin.updateUserById(id, { password: senha, ...extra });
  if (!r.error) return;
  if (r.error.status !== 404) throw falha(500, 'ERRO_AUTH', 'Não foi possível redefinir a senha.');
  const email = `${CODIGO}.${usuario}@${DOMINIO_LOGIN}`;
  await rpcServico('acesso_autorizar', { p_email: email });
  const n = await admin.auth.admin.createUser({ id, email, password: senha, email_confirm: true, app_metadata: meta });
  if (n.error) throw falha(500, 'ERRO_AUTH', 'Não foi possível recriar o login desta conta.');
}

type Ator = { id: string; email: string; cli: SupabaseClient };
type Corpo = Record<string, unknown>;
const acoes: Record<string, (c: Corpo, a: Ator) => Promise<unknown>> = {
  // ----- escola (coordenação do segmento ou direção)
  async criar(c, a) {
    const tipo = c.tipo === 'estudante' ? 'estudante' : c.tipo === 'responsavel' ? 'responsavel' : null;
    if (!tipo) throw falha(400, 'DADOS_INVALIDOS', 'Tipo de conta inválido.');
    const g = await rpcUsuario<Gerir>(a.cli, 'familia_pode_gerir_aluno', { p_aluno: uuid(c.aluno_id, 'Estudante') });
    if (tipo === 'estudante' && g.tem_estudante) throw falha(409, 'JA_EXISTE', 'Este estudante já tem acesso. Use “Nova senha” se ele esqueceu.');
    const nome = tipo === 'estudante' ? g.nome : (texto(c.nome, 3, 120) ?? `Responsável por ${g.nome.split(' ')[0]}`);
    return { conta: await criarConta(g, tipo, nome, texto(c.parentesco, 2, 40), Boolean(c.autorizado_maior), a.id) };
  },

  async turma(c, a) {
    const tipo = c.tipo === 'estudante' ? 'estudante' : 'responsavel';
    const lista = await rpcUsuario<{ aluno: { id: string; nome: string; maior: boolean | null }; estudante: unknown; responsaveis: unknown[] }[]>(
      a.cli, 'familia_acessos_turma', { p_turma: uuid(c.turma_id, 'Turma') });
    const criadas = [], ignoradas = [];
    for (const x of lista) {
      if (tipo === 'estudante' ? x.estudante : x.responsaveis.length) continue;
      if (tipo === 'responsavel' && x.aluno.maior !== false) {
        ignoradas.push({ aluno: x.aluno.nome, motivo: x.aluno.maior === null ? 'sem data de nascimento' : 'maior de idade (cadastre individualmente, com autorização)' });
        continue;
      }
      const g = await rpcUsuario<Gerir>(a.cli, 'familia_pode_gerir_aluno', { p_aluno: x.aluno.id });
      try {
        criadas.push(await criarConta(g, tipo, tipo === 'estudante' ? g.nome : `Responsável por ${g.nome.split(' ')[0]}`, null, false, a.id));
      } catch (e) {
        ignoradas.push({ aluno: x.aluno.nome, motivo: e instanceof Falha ? e.message : 'erro ao criar' });
      }
    }
    return { criadas, ignoradas };
  },

  async senha(c, a) {
    const conta = await rpcUsuario<{ user_id: string; escola_id: string; usuario: string; nome: string; tipo: string; codigo: string }>(
      a.cli, 'familia_pode_gerir_conta', { p_user: uuid(c.user_id, 'Conta') });
    const senha = gerarSenha();
    await definirSenha(conta.user_id, conta.usuario, senha, { escola: CODIGO, familia: conta.tipo });
    await rpcServico('familia_conta_atualizar', { p_user: conta.user_id, p: { deve_trocar_senha: true } });
    await admin.rpc('acesso_encerrar_sessoes', { p_user: conta.user_id });
    await registrar(conta.escola_id, a.id, 'familia_senha_redefinida', { alvo: conta.user_id });
    return { conta: { nome: conta.nome, tipo: conta.tipo, usuario: conta.usuario, senha_provisoria: senha } };
  },

  async ativar(c, a) {
    const conta = await rpcUsuario<{ user_id: string; escola_id: string }>(a.cli, 'familia_pode_gerir_conta', { p_user: uuid(c.user_id, 'Conta') });
    const ativo = Boolean(c.ativo);
    const r = await admin.auth.admin.updateUserById(conta.user_id, { ban_duration: ativo ? 'none' : '876000h' });
    if (r.error) throw falha(500, 'ERRO_AUTH', 'Não foi possível alterar o acesso.');
    await rpcServico('familia_conta_atualizar', { p_user: conta.user_id, p: { ativo } });
    if (!ativo) await admin.rpc('acesso_encerrar_sessoes', { p_user: conta.user_id });
    await registrar(conta.escola_id, a.id, ativo ? 'familia_conta_reativada' : 'familia_conta_desativada', { alvo: conta.user_id });
    return { ativo };
  },

  // ----- a própria família: troca de senha (no primeiro acesso ou quando quiser)
  async minha_senha(c, a) {
    const { data: conta } = await admin.rpc('familia_conta_dados', { p_user: a.id });
    if (!conta) throw falha(403, 'SEM_PERMISSAO', 'Conta da família não encontrada.');
    if (!conta.ativo) throw falha(403, 'CONTA_INATIVA', 'Conta desativada.');
    const nova = validarNovaSenha(c.nova, conta.usuario);
    if (typeof c.atual !== 'string' || !c.atual) throw falha(400, 'DADOS_INVALIDOS', 'Informe a senha atual.');
    if (c.atual === nova) throw falha(400, 'SENHA_FRACA', 'A nova senha deve ser diferente da atual.');
    const tmp = createClient(URL_PROJETO, PUBLICA, opcoes);
    const login = await tmp.auth.signInWithPassword({ email: a.email, password: c.atual });
    if (login.error || !login.data.session) throw falha(400, 'SENHA_ATUAL_INCORRETA', 'Senha atual incorreta.');
    await admin.auth.admin.signOut(login.data.session.access_token, 'local');
    if (await senhaVazada(nova)) throw falha(400, 'SENHA_VAZADA', 'Esta senha já apareceu em vazamentos na internet. Escolha outra.');
    const r = await admin.auth.admin.updateUserById(a.id, { password: nova });
    if (r.error) throw falha(400, 'SENHA_RECUSADA', 'A senha foi recusada pela política de senhas. Use uma senha mais forte.');
    await rpcServico('familia_conta_atualizar', { p_user: a.id, p: { deve_trocar_senha: false } });
    await admin.rpc('acesso_encerrar_sessoes', { p_user: a.id });
    await registrar(conta.escola_id, null, 'familia_senha_alterada', { alvo: a.id });
    return { alterada: true };
  },
};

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
    if (!Object.hasOwn(acoes, acao)) throw falha(400, 'ACAO_DESCONHECIDA', 'Ação desconhecida.');
    const token = (req.headers.get('authorization') ?? '').replace(/^Bearer\s+/i, '');
    if (!token || token.split('.').length !== 3) throw falha(401, 'SESSAO_INVALIDA', 'Entre novamente no sistema.');
    const { data, error } = await admin.auth.getUser(token);
    if (error || !data?.user) throw falha(401, 'SESSAO_INVALIDA', 'Sua sessão terminou. Entre novamente.');
    return responder(200, { ok: true, ...(await acoes[acao](corpo, { id: data.user.id, email: data.user.email ?? '', cli: comoUsuario(token) })) as object });
  } catch (e) {
    if (e instanceof Falha) return responder(e.status, { ok: false, codigo: e.codigo, mensagem: e.message });
    console.error('erro interno:', e instanceof Error ? e.message : e);
    return responder(500, { ok: false, codigo: 'ERRO_INTERNO', mensagem: 'Erro interno. Tente novamente em instantes.' });
  }
});
