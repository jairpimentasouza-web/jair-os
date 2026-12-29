/**
 * CEJA OS — Edge Function "backup" (backup automático, formato 2)
 *
 * Quem chama: o agendador do banco (pg_cron + pg_net), com o cabeçalho x-ceja-backup. O token fica
 * no cofre do Supabase (Vault); no banco existe só o hash SHA-256 dele. Não é chamada pelo navegador.
 *
 * Como funciona (cabe nos limites do plano gratuito):
 *  - o banco planeja a cópia de cada escola (sec.backup_planejar): COMPLETA aos domingos (ou quando
 *    não há uma completa concluída nos últimos 7 dias) e, nos outros dias, só as ALTERAÇÕES desde a
 *    última completa; as tabelas são divididas em partes pequenas;
 *  - cada chamada desta função grava UMA parte (corpo: { execucao, parte }) em
 *    backups/<escola>/<dia>-<tipo>-<id>/parte-NN-de-MM.json.gz e pede a próxima ao banco — uma parte
 *    por vez, para respeitar os 2 s de CPU por chamada e não sobrecarregar o banco;
 *  - ao concluir a última parte, apaga o que passou da retenção (o necessário para restaurar
 *    qualquer um dos últimos 7 dias) e registra na auditoria (feito pelo banco).
 *
 * Arquivo de cada parte (texto compactado com gzip): linha 1 = cabeçalho JSON; linha 2 = dados.
 * Partes concatenadas formam um arquivo válido; scripts/backup-montar.mjs monta o retrato completo.
 */
import { createClient } from 'npm:@supabase/supabase-js@2.118.0';

function chave(nomeJson: string, legado: string): string {
  try {
    const k = JSON.parse(Deno.env.get(nomeJson) ?? '{}');
    if (typeof k.default === 'string' && k.default) return k.default;
  } catch { /* usa a chave legada */ }
  const v = Deno.env.get(legado);
  if (!v) throw new Error(`chave ${nomeJson} ausente`);
  return v;
}
const admin = createClient(Deno.env.get('SUPABASE_URL')!, chave('SUPABASE_SECRET_KEYS', 'SUPABASE_SERVICE_ROLE_KEY'), {
  auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
});
const RETENCAO_DIAS = 7;
const RE_UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;
const enc = new TextEncoder();

async function sha256Hex(t: string) {
  const h = await crypto.subtle.digest('SHA-256', enc.encode(t));
  return [...new Uint8Array(h)].map((b) => b.toString(16).padStart(2, '0')).join('');
}
function iguais(a: string, b: string) {
  if (a.length !== b.length) return false;
  let d = 0;
  for (let i = 0; i < a.length; i++) d |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return d === 0;
}
async function autorizado(req: Request) {
  const token = req.headers.get('x-ceja-backup') ?? '';
  if (token.length < 32) return false;
  const { data } = await admin.from('plataforma_config').select('valor').eq('chave', 'backup_token_sha256').maybeSingle();
  return !!data?.valor && iguais(await sha256Hex(token), data.valor);
}
const diaBR = (deslocamentoDias = 0) =>
  new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Sao_Paulo' }).format(new Date(Date.now() + deslocamentoDias * 86400000));
const dois = (n: number) => String(n).padStart(2, '0');
async function gzip(bytes: Uint8Array) {
  return new Uint8Array(await new Response(new Blob([bytes]).stream().pipeThrough(new CompressionStream('gzip'))).arrayBuffer());
}

type Execucao = { id: string; escola_id: string; dia: string; tipo: string; base_id: string | null; desde: string | null; pasta: string;
  total_partes: number; partes_ok: number[]; status: string };

async function gravarParte(execucao: string, parte: number) {
  const { data: e, error } = await admin.from('backup_execucoes')
    .select('id, escola_id, dia, tipo, base_id, desde, pasta, total_partes, partes_ok, status').eq('id', execucao).maybeSingle<Execucao>();
  if (error || !e) throw new Error('execução não encontrada');
  if (parte < 1 || parte > e.total_partes) throw new Error('parte inválida');
  if (e.partes_ok.includes(parte)) return { execucao, parte, repetida: true };
  const { data: escola } = await admin.from('escolas').select('id, codigo, nome').eq('id', e.escola_id).single();

  const r = await admin.rpc('backup_dados', { p_exec: execucao, p_parte: parte });
  if (r.error) throw new Error(`leitura: ${r.error.message}`);
  const dados = r.data as { contagens: Record<string, number>; segmentos: unknown[]; incrementais: string[] | null };
  const cab = { formato: 'ceja-os-backup', versao: 2, escola, execucao: e.id, tipo: e.tipo, dia: e.dia, desde: e.desde, base: e.base_id,
    parte, de: e.total_partes, gerado_em: new Date().toISOString(), incrementais: dados.incrementais, contagens: dados.contagens };
  const texto = enc.encode(`${JSON.stringify(cab)}\n${JSON.stringify(dados.segmentos)}\n`);
  const gz = await gzip(texto);
  const caminho = `${e.pasta}/parte-${dois(parte)}-de-${dois(e.total_partes)}.json.gz`;
  const up = await admin.storage.from('backups').upload(caminho, gz, { contentType: 'application/gzip', upsert: true });
  if (up.error) throw new Error(`gravação: ${up.error.message}`);

  const linhas = Object.values(dados.contagens).reduce((s, n) => s + n, 0);
  const ok = await admin.rpc('backup_parte_ok', { p_exec: execucao, p_parte: parte, p_linhas: linhas, p_bytes: gz.length, p_lidos: texto.length });
  if (ok.error) throw new Error(`registro: ${ok.error.message}`);
  const res = ok.data as { concluido: boolean };
  let retencao = null;
  if (res.concluido) {
    retencao = await aplicarRetencao(e.escola_id).catch((x) => ({ erro: x instanceof Error ? x.message : String(x) }));
  } else if (parte < e.total_partes) {
    const c = await admin.rpc('backup_continuar', { p_exec: execucao, p_parte: parte + 1 });
    if (c.error) throw new Error(`próxima parte: ${c.error.message}`);
  }
  return { execucao, parte, de: e.total_partes, arquivo: caminho, bytes: gz.length, linhas, concluido: res.concluido, retencao };
}

async function aplicarRetencao(escolaId: string) {
  const { data, error } = await admin.rpc('backup_retencao', { p_escola: escolaId });
  if (error) throw new Error(error.message);
  const removidas: string[] = [];
  let arquivos = 0;
  for (const x of (data ?? []) as { id: string; pasta: string }[]) {
    const { data: lista } = await admin.storage.from('backups').list(x.pasta, { limit: 1000 });
    const nomes = (lista ?? []).filter((f) => f.id).map((f) => `${x.pasta}/${f.name}`);
    if (nomes.length) {
      const d = await admin.storage.from('backups').remove(nomes);
      if (d.error) continue;  // tenta de novo amanhã
      arquivos += nomes.length;
    }
    removidas.push(x.id);
  }
  if (removidas.length) await admin.rpc('backup_remover', { p_escola: escolaId, p_ids: removidas });
  // formato 1 (um arquivo completo por dia, na raiz da pasta da escola): também 7 dias
  const { data: raiz } = await admin.storage.from('backups').list(escolaId, { limit: 1000 });
  const corte = diaBR(-RETENCAO_DIAS);
  const antigos = (raiz ?? []).filter((f) => /^\d{4}-\d{2}-\d{2}\.json\.gz$/.test(f.name) && f.name.slice(0, 10) < corte).map((f) => `${escolaId}/${f.name}`);
  if (antigos.length && !(await admin.storage.from('backups').remove(antigos)).error) arquivos += antigos.length;
  return { execucoes_removidas: removidas.length, arquivos_removidos: arquivos };
}

Deno.serve(async (req) => {
  const json = (s: number, c: unknown) => new Response(JSON.stringify(c), { status: s, headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' } });
  if (req.method !== 'POST') return json(405, { ok: false });
  if (!(await autorizado(req))) {
    await new Promise((r) => setTimeout(r, 1000));
    return json(403, { ok: false, codigo: 'NAO_AUTORIZADO' });
  }
  const corpo = await req.json().catch(() => ({}));
  const execucao = typeof corpo.execucao === 'string' && RE_UUID.test(corpo.execucao) ? corpo.execucao : null;
  const parte = Number.isInteger(corpo.parte) ? corpo.parte : null;
  if (!execucao || !parte) return json(400, { ok: false, codigo: 'DADOS_INVALIDOS' });
  try {
    return json(200, { ok: true, ...(await gravarParte(execucao, parte)) });
  } catch (e) {
    const msg = e instanceof Error ? e.message : String(e);
    console.error('backup', execucao, parte, msg);
    await admin.rpc('backup_parte_falhou', { p_exec: execucao, p_parte: parte, p_erro: msg });
    return json(500, { ok: false, codigo: 'ERRO_INTERNO' });
  }
});
