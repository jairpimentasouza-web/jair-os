// Jair OS Escola — API do Mini App do Telegram (slug reaproveitado: jair-os-telegram-v2, antes aposentado).
// Autenticação: initData assinado pelo Telegram (HMAC-SHA256 com o token do bot) + identidade pareada.
import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import postgres from "postgres";
import { parseGrades } from "./parser.ts";
import { hubOp, HubError, parseMoney, parseTasks } from "./hub.ts";
import { classify, makeChat } from "./chat.ts";

const VERSION = "1.6.0";
const BOT = Deno.env.get("TELEGRAM_BOT_TOKEN") || "";
const BASE = Deno.env.get("SUPABASE_URL") || "";
const INTERNAL = Deno.env.get("JAIR_OS_INTERNAL_CHANNEL_SECRET") || "";
const WH = Deno.env.get("TELEGRAM_WEBHOOK_SECRET") || "";
const ASSIST = `${BASE}/functions/v1/jair-os-v7-e2e-smoketest`;
const APP_URL = "https://jairpimentasouza-web.github.io/jair-os/telegram/";
const ORIGINS = new Set(["https://jairpimentasouza-web.github.io"]);
const sql = postgres(Deno.env.get("SUPABASE_DB_URL")!, { prepare: false, max: 2, idle_timeout: 20, connect_timeout: 10 });

function cors(req: Request): Record<string, string> {
  const o = req.headers.get("origin") || "";
  return {
    "Access-Control-Allow-Origin": ORIGINS.has(o) ? o : APP_URL.replace(/\/jair-os\/telegram\/$/, ""),
    "Access-Control-Allow-Headers": "content-type",
    "Access-Control-Allow-Methods": "POST,GET,OPTIONS",
    "Vary": "Origin",
  };
}
const out = (req: Request, body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { ...cors(req), "content-type": "application/json; charset=utf-8", "cache-control": "no-store" } });

const enc = new TextEncoder();
async function hmac(key: Uint8Array, msg: string) {
  const k = await crypto.subtle.importKey("raw", key as BufferSource, { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  return new Uint8Array(await crypto.subtle.sign("HMAC", k, enc.encode(msg)));
}
const hex = (b: Uint8Array) => [...b].map((x) => x.toString(16).padStart(2, "0")).join("");
function safeEqual(a: string, b: string) {
  if (a.length !== b.length) return false;
  let r = 0;
  for (let i = 0; i < a.length; i++) r |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return r === 0;
}

type Who = { owner: string; tgUser: number; firstName: string };
async function authenticate(initData: unknown): Promise<Who> {
  if (!BOT) throw new HttpError(500, "bot_token_ausente");
  const p = new URLSearchParams(String(initData || ""));
  const hash = p.get("hash") || "";
  if (!hash) throw new HttpError(401, "abra_pelo_telegram");
  const pairs: string[] = [];
  for (const [k, v] of p.entries()) if (k !== "hash") pairs.push(`${k}=${v}`);
  pairs.sort();
  const secret = await hmac(enc.encode("WebAppData"), BOT);
  const calc = hex(await hmac(secret, pairs.join("\n")));
  if (!safeEqual(calc, hash)) throw new HttpError(401, "assinatura_invalida");
  const authDate = Number(p.get("auth_date") || 0);
  if (!authDate || Date.now() / 1000 - authDate > 86_400) throw new HttpError(401, "sessao_expirada_reabra_o_app");
  const user = JSON.parse(p.get("user") || "{}");
  const tgUser = Number(user.id);
  const rows = await sql`select owner_id from jair_os.telegram_identities where telegram_user_id=${tgUser} and active=true limit 1`;
  if (!rows.length) throw new HttpError(403, "usuario_telegram_nao_pareado");
  return { owner: String(rows[0].owner_id), tgUser, firstName: String(user.first_name || "") };
}
class HttpError extends Error { constructor(public status: number, msg: string) { super(msg); } }
// registro de uso do app (o que foi tocado, se deu certo, quanto demorou) — para diagnosticar sem depender de print do celular
function appLog(tgUser: number | null, op: string, ok: boolean, ms: number, error: string | null, detail: unknown = null) {
  sql`insert into jair_os.miniapp_events(tg_user, op, ok, ms, error, detail) values(${tgUser}, ${op.slice(0, 40)}, ${ok}, ${ms}, ${error ? error.slice(0, 400) : null}, ${detail ? sql.json(detail as any) : null})`.catch(() => {});
}

async function tg(method: string, payload: unknown) {
  const r = await fetch(`https://api.telegram.org/bot${BOT}/${method}`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(payload), signal: AbortSignal.timeout(15_000) });
  const x = await r.json().catch(() => ({}));
  if (!r.ok || x?.ok === false) throw new Error(x?.description || `telegram_${r.status}`);
  return x.result;
}
async function notify(chat: number, text: string) { await tg("sendMessage", { chat_id: chat, text, disable_web_page_preview: true }).catch((e) => console.error("notify", e)); }

async function klass(owner: string, classId: string) {
  const r = await sql`select * from jair_os.school_classes where owner_id=${owner}::uuid and id=${classId}::uuid and active limit 1`;
  if (!r.length) throw new HttpError(404, "turma_nao_encontrada");
  return r[0];
}
async function roster(classId: string) {
  return await sql`select number, official_name from jair_os.school_roster where class_id=${classId}::uuid and active order by number nulls last, official_name`;
}
const kindLabel = (k: string) => (k === "grade" ? "Notas" : k === "attendance" ? "Chamada" : "Diário");
const wfFor = (school: string, k: string) => (school === "mater" ? (k === "grade" ? "MAT-WF-007" : k === "attendance" ? "MAT-WF-005" : "MAT-WF-006") : null);
const DEST: Record<string, string> = { unimestre: "Unimestre (iMac)", activesoft: "ActiveSoft (iMac)", planilha: "planilha" };
// Regras de lançamento por escola, anexadas à tarefa do executor.
function procedureFor(c: any, kind: string) {
  const m = c.metadata || {};
  if (c.school === "legacy" && kind === "grade") {
    return `Legacy/ActiveSoft: Física (disciplina ${m.activesoft_disciplina_id ?? 11}), turma ${c.class_key}` +
      `${m.activesoft_turma_id ? ` (turma_id ${m.activesoft_turma_id})` : ""}. Campos: AV1=NC01 (máx 8), AV2=NC02 (máx 10), EO=NC03 (máx 2); média=(AV1+AV2+EO)/2. ` +
      `Aluno marcado "ausente" vai como -2 (segunda chamada, regra oficial do ActiveSoft). Use a grade do navegador no iMac (a nuvem recebe 502/403), ` +
      `preserve as outras colunas e confira linha a linha depois de salvar.`;
  }
  if (c.school === "legacy") return `Legacy/ActiveSoft: turma ${c.class_key}. Registre no portal do professor pelo navegador do iMac e confira depois de salvar.`;
  return "";
}
// o driver devolve colunas date como Date (meia-noite UTC); normaliza para AAAA-MM-DD
const isoDay = (d: unknown) => (d instanceof Date ? d.toISOString().slice(0, 10) : String(d ?? "").slice(0, 10));
const fmtDate = (d: unknown) => { const [y, m, dd] = isoDay(d).split("-"); return `${dd}/${m}/${y}`; };

// ---------------- operações ----------------
async function bootstrap(w: Who) {
  const classes = await sql`select c.id, c.school, c.class_key, c.label, c.subject, c.system, c.periods_per_lesson, c.assessments, c.metadata,
      (select count(*)::int from jair_os.school_roster r where r.class_id=c.id and r.active) roster_count
    from jair_os.school_classes c where c.owner_id=${w.owner}::uuid and c.active order by c.school, c.class_key`;
  const batches = await listBatches(w, 20);
  // último áudio do Telegram transcrito localmente no iMac (fluxo telegram-frontdoor), para virar ditado de notas
  const [audio] = await sql`select t.id, t.result->>'text' as texto, t.finished_at
    from public.jairo_desktop_tasks t
    where t.action='local_audio_transcribe' and t.status='succeeded' and t.created_by='telegram-frontdoor'
      and t.metadata->>'owner_id'=${w.owner} and t.finished_at > now() - interval '6 hours'
      and coalesce(t.result->>'text','') <> ''
    order by t.finished_at desc limit 1`;
  return { ok: true, version: VERSION, nome: w.firstName, turmas: classes, fila: batches,
    ultimo_audio: audio ? { id: audio.id, texto: String(audio.texto), em: audio.finished_at } : null };
}

async function listBatches(w: Who, limit = 40) {
  return await sql`select b.id, b.kind, b.label, b.status, b.occurred_on, b.max_value, b.periods, b.verified_count, b.created_at, b.confirmed_at,
      c.label turma, c.school, (select count(*)::int from jair_os.school_entries e where e.batch_id=b.id) total,
      (select count(*)::int from jair_os.school_entries e where e.batch_id=b.id and e.present is false) faltas
    from jair_os.school_entry_batches b join jair_os.school_classes c on c.id=b.class_id
    where b.owner_id=${w.owner}::uuid and b.status<>'cancelled' order by b.created_at desc limit ${limit}`;
}

async function rosterImport(w: Who, a: any) {
  const c = await klass(w.owner, String(a.class_id));
  const lines = String(a.names || "").split(/\r?\n/).map((s) => s.trim()).filter(Boolean);
  if (!lines.length) throw new HttpError(400, "cole_um_nome_por_linha");
  if (lines.length > 80) throw new HttpError(400, "lista_grande_demais");
  const parsed = lines.map((l, i) => {
    const m = l.match(/^(\d{1,3})\s*[-–.)\s]\s*(.+)$/);
    return { number: m ? Number(m[1]) : i + 1, name: (m ? m[2] : l).replace(/\s+/g, " ").trim().toUpperCase() };
  });
  const names = parsed.map((p) => p.name);
  if (a.replace !== false) await sql`update jair_os.school_roster set active=false where class_id=${c.id}::uuid and not (official_name = any(${names}::text[]))`;
  for (const p of parsed) {
    await sql`insert into jair_os.school_roster(owner_id,class_id,number,official_name,active,source,synced_at)
      values(${w.owner}::uuid,${c.id}::uuid,${p.number},${p.name},true,'telegram_import',now())
      on conflict(class_id,official_name) do update set number=excluded.number,active=true,source=excluded.source,synced_at=now()`;
  }
  return { ok: true, turma: c.label, alunos: parsed.length };
}

async function parseOp(w: Who, a: any) {
  const c = await klass(w.owner, String(a.class_id));
  const r = await roster(c.id);
  if (!r.length) throw new HttpError(409, "importe_a_lista_da_turma_primeiro");
  const items = parseGrades(String(a.text || ""));
  if (!items.length) throw new HttpError(400, "nao_entendi_nenhuma_nota");
  const officials = r.map((x: any) => String(x.official_name));
  const byNum = new Map(r.filter((x: any) => x.number != null).map((x: any) => [Number(x.number), String(x.official_name)]));
  const spoken = items.map((it) => it.number != null ? (byNum.get(it.number) || `#${it.number}`) : it.spoken);
  const [m] = await sql`select jair_os.jos_match_roster(${w.owner}::uuid, ${c.school}, ${c.class_key}, ${sql.json(spoken)}, ${sql.json(officials)}) r`;
  const match = m.r;
  const max = a.max_value == null ? null : Number(a.max_value);
  const linhas = (match.itens || []).map((it: any, i: number) => {
    const src = items[i];
    const v = src?.value;
    const problema = src?.absent ? null : v == null ? "sem_nota" : max != null && v > max ? `acima_do_maximo_${max}` : v < 0 ? "negativa" : null;
    return { ...it, valor: v, ausente: Boolean(src?.absent), texto: src?.raw, por_numero: src?.number ?? null, problema };
  });
  return { ok: true, turma: c.label, resumo: match.resumo, roster_sem_nota: match.roster_sem_nota, linhas, roster: officials };
}

async function saveBatch(w: Who, a: any) {
  const c = await klass(w.owner, String(a.class_id));
  const kind = String(a.kind);
  if (!["grade", "attendance", "content"].includes(kind)) throw new HttpError(400, "tipo_invalido");
  const r = await roster(c.id);
  const valid = new Set(r.map((x: any) => String(x.official_name)));
  const entries: any[] = Array.isArray(a.entries) ? a.entries : [];
  const max = a.max_value == null ? null : Number(a.max_value);
  if (kind === "grade") {
    if (!entries.length) throw new HttpError(400, "nenhuma_nota");
    if (!a.label) throw new HttpError(400, "escolha_a_avaliacao");
    const seen = new Set<string>();
    for (const e of entries) {
      if (!valid.has(String(e.official_name))) throw new HttpError(400, `aluno_fora_da_lista: ${e.official_name}`);
      if (seen.has(e.official_name)) throw new HttpError(400, `aluno_repetido: ${e.official_name}`);
      seen.add(e.official_name);
      if (e.value != null && (!Number.isFinite(Number(e.value)) || Number(e.value) < 0 || (max != null && Number(e.value) > max))) throw new HttpError(400, `nota_invalida: ${e.official_name}`);
    }
  } else if (kind === "attendance") {
    if (!r.length) throw new HttpError(409, "importe_a_lista_da_turma_primeiro");
    for (const e of entries) if (!valid.has(String(e.official_name))) throw new HttpError(400, `aluno_fora_da_lista: ${e.official_name}`);
  } else if (!String(a.content_text || "").trim()) throw new HttpError(400, "escreva_o_conteudo");

  const confirm = a.confirm === true;
  const day = /^\d{4}-\d{2}-\d{2}$/.test(String(a.occurred_on || "")) ? String(a.occurred_on) : null;
  const periods = kind === "attendance" ? Math.max(1, Math.min(6, Number(a.periods || c.periods_per_lesson || 1))) : null;
  const [b] = await sql`insert into jair_os.school_entry_batches(owner_id,class_id,kind,label,max_value,occurred_on,periods,content_text,status,source,confirmed_at,confirmed_via,telegram_user_id,metadata)
    values(${w.owner}::uuid,${c.id}::uuid,${kind},${a.label ? String(a.label).slice(0, 80) : null},${max},coalesce(${day}::date,(now() at time zone 'America/Sao_Paulo')::date),${periods},
      ${kind === "content" ? String(a.content_text).slice(0, 4000) : null},${confirm ? "confirmed" : "draft"},'telegram_miniapp',
      ${confirm ? new Date().toISOString() : null}::timestamptz,${confirm ? "telegram_miniapp_tap" : null},${w.tgUser},${sql.json({ app_version: VERSION })})
    returning id, occurred_on`;
  const list = kind === "attendance" ? r.map((x: any) => {
    const e = entries.find((y) => y.official_name === x.official_name);
    return { official_name: String(x.official_name), present: e ? e.present !== false : true };
  }) : entries;
  for (const e of list) {
    await sql`insert into jair_os.school_entries(batch_id,owner_id,official_name,spoken_name,value,present,match_status,note)
      values(${b.id}::uuid,${w.owner}::uuid,${String(e.official_name)},${e.spoken_name ? String(e.spoken_name).slice(0, 120) : null},
        ${kind === "grade" && e.value != null ? Number(e.value) : null},${kind === "attendance" ? e.present !== false : null},
        ${e.match_status ? String(e.match_status) : null},${e.absent ? (c.school === "legacy" ? "ausente (-2 segunda chamada)" : "ausente") : e.note ? String(e.note).slice(0, 200) : null})`;
    // nome confirmado manualmente pelo Jair vira apelido salvo
    if (kind === "grade" && e.match_status === "confirmado" && e.spoken_name) {
      await sql`select jair_os.jos_confirm_roster_alias(${w.owner}::uuid, ${c.school}, ${c.class_key}, ${String(e.spoken_name)}, ${String(e.official_name)}, 'jair_telegram')`.catch((x) => console.error("alias", x));
    }
  }
  let taskId: string | null = null;
  if (confirm) taskId = await onConfirm(w, c, b.id, kind, a, list);
  return { ok: true, batch_id: b.id, status: confirm ? "confirmed" : "draft", task_id: taskId };
}

async function onConfirm(w: Who, c: any, batchId: string, kind: string, a: any, list: any[]) {
  const [b] = await sql`select * from jair_os.school_entry_batches where id=${batchId}::uuid`;
  const faltas = kind === "attendance" ? list.filter((e) => e.present === false).length : 0;
  const head = `${kindLabel(kind)} — ${c.label}${b.label ? " — " + b.label : ""} (${fmtDate(b.occurred_on)})`;
  const resumo = kind === "grade" ? `${list.length} notas` : kind === "attendance" ? `${list.length} alunos, ${faltas} falta(s), ${b.periods} tempo(s)` : "conteúdo da aula";
  const dest = DEST[c.system] || c.system;
  const wf = wfFor(c.school, kind);
  const proc = procedureFor(c, kind);
  const desc = `Confirmado pelo Jair no Telegram (toque no Mini App) em ${new Date().toISOString()}.\n` +
    `Lote: ${batchId}\nResumo: ${resumo}\nDestino: ${dest}${wf ? `\nWorkflow: ${wf}` : ""}\n\n` +
    `Para lançar: leia os itens em jair_os.school_entries (batch_id acima), siga o procedimento da escola com releitura linha a linha ` +
    `e ao final chame jair_os.jos_school_batch_report('${batchId}', 'verified'|'partial'|'failed', <conferidos>, '<evidência jsonb>'). O Jair recebe o resultado no Telegram.` +
    (proc ? `\n\nRegras da escola: ${proc}` : "");
  const [t] = await sql`insert into jair_os.tasks(owner_id,title,description,status,priority,source_type,source_ref,metadata)
    values(${w.owner}::uuid,${`Lançar no destino: ${head}`.slice(0, 300)},${desc},'planned',${kind === "grade" ? 4 : 3},'telegram_escola',${batchId},
      ${sql.json({ batch_id: batchId, kind, school: c.school, workflow_key: wf, created_via: "telegram_miniapp" })}) returning id`;
  await sql`update jair_os.school_entry_batches set task_id=${t.id}::uuid, updated_at=now() where id=${batchId}::uuid`;
  await sql`insert into jair_os.audit_events(owner_id,event_type,severity,message,payload) values(${w.owner}::uuid,'school_batch_confirmed','info','Lote escolar confirmado no Telegram',
    ${sql.json({ batch_id: batchId, kind, school: c.school, class_key: c.class_key, count: list.length, approval: "telegram_miniapp_tap", telegram_user_id: w.tgUser })})`;
  // o app acompanha o lançamento ao vivo; o Telegram recebe só o resultado conferido (jos_school_batch_report)
  return String(t.id);
}

// Progresso ao vivo do lançamento (o app consulta a cada ~1,5 s depois do Confirmar)
async function batchLive(w: Who, a: any) {
  const [b] = await sql`select b.id, b.kind, b.label, b.status, b.verified_count, b.last_launch_note, b.readback, b.confirmed_at, b.updated_at, c.label turma, c.system,
      (select count(*)::int from jair_os.school_entries e where e.batch_id=b.id) total
    from jair_os.school_entry_batches b join jair_os.school_classes c on c.id=b.class_id where b.owner_id=${w.owner}::uuid and b.id=${String(a.batch_id)}::uuid`;
  if (!b) throw new HttpError(404, "lote_nao_encontrado");
  const [t] = await sql`select status, created_at, claimed_at, finished_at, result->>'status' rstatus from public.jairo_desktop_tasks
    where action='school_batch_launch' and payload->>'batch_id'=${b.id}::text order by created_at desc limit 1`;
  const rb = b.readback || {};
  const ev = rb.evidence || {};
  const fase = ["verified", "partial", "failed"].includes(b.status) ? b.status
    : !t ? "preparando" : t.status === "pending" ? "conectando" : t.status === "claimed" ? "lancando"
    : rb.status === "blocked" ? "bloqueado" : rb.status === "retry" ? "tentando_de_novo" : "processando";
  const conferidos = (ev.conferidos || ev.aplicado || []).slice(0, 80).map((x: any) => ({ aluno: x.aluno, valor: x.lido ?? x.valor ?? x.depois ?? null, antes: x.antes ?? null }));
  return { ok: true, fase, status: b.status, total: b.total, conferidos_n: b.verified_count, nota: rb.note || b.last_launch_note || null, sistema: b.system, turma: b.turma,
    conferidos, divergentes: (ev.divergentes || []).slice(0, 30), problemas: (ev.problemas || []).slice(0, 30), em_branco: (ev.em_branco || []).slice(0, 30),
    segundos: Math.round((Date.now() - new Date(b.confirmed_at || b.updated_at).getTime()) / 1000),
    tarefa: t ? { status: t.status, espera_s: t.claimed_at ? Math.round((new Date(t.claimed_at).getTime() - new Date(t.created_at).getTime()) / 100) / 10 : null } : null };
}

async function batchDetail(w: Who, a: any) {
  const [b] = await sql`select b.*, c.label turma, c.school, c.class_key from jair_os.school_entry_batches b join jair_os.school_classes c on c.id=b.class_id
    where b.owner_id=${w.owner}::uuid and b.id=${String(a.batch_id)}::uuid`;
  if (!b) throw new HttpError(404, "lote_nao_encontrado");
  const entries = await sql`select official_name, spoken_name, value, present, match_status, note, status from jair_os.school_entries where batch_id=${b.id}::uuid order by official_name`;
  return { ok: true, lote: b, itens: entries };
}

async function confirmDraft(w: Who, a: any) {
  const [b] = await sql`update jair_os.school_entry_batches set status='confirmed', confirmed_at=now(), confirmed_via='telegram_miniapp_tap', telegram_user_id=${w.tgUser}, updated_at=now()
    where owner_id=${w.owner}::uuid and id=${String(a.batch_id)}::uuid and status='draft' returning *`;
  if (!b) throw new HttpError(409, "so_rascunhos_podem_ser_confirmados");
  const c = await klass(w.owner, b.class_id);
  const list = await sql`select official_name, present from jair_os.school_entries where batch_id=${b.id}::uuid`;
  const taskId = await onConfirm(w, c, b.id, b.kind, {}, list as any[]);
  return { ok: true, status: "confirmed", task_id: taskId };
}

// Alterar notas: lote ainda não lançado é editado no lugar (e relançado se já estava confirmado);
// lote já lançado gera um lote de correção só com o que mudou (o robô sobrescreve e confere relendo).
async function editGrades(w: Who, a: any) {
  const [b] = await sql`select b.*, c.school, c.label turma from jair_os.school_entry_batches b join jair_os.school_classes c on c.id=b.class_id
    where b.owner_id=${w.owner}::uuid and b.id=${String(a.batch_id)}::uuid`;
  if (!b) throw new HttpError(404, "lote_nao_encontrado");
  if (b.kind !== "grade") throw new HttpError(400, "so_lotes_de_notas");
  if (b.status === "cancelled") throw new HttpError(409, "lote_cancelado");
  const r = await roster(b.class_id);
  const valid = new Set(r.map((x: any) => String(x.official_name)));
  const max = b.max_value == null ? null : Number(b.max_value);
  const cur = await sql`select official_name, value, note from jair_os.school_entries where batch_id=${b.id}::uuid`;
  const byName = new Map(cur.map((e: any) => [String(e.official_name), e]));
  const absentNote = b.school === "legacy" ? "ausente (-2 segunda chamada)" : "ausente";
  const seen = new Set<string>(); const changed: any[] = [];
  for (const e of Array.isArray(a.entries) ? a.entries : []) {
    const name = String(e.official_name || "");
    if (!valid.has(name)) throw new HttpError(400, `aluno_fora_da_lista: ${name}`);
    if (seen.has(name)) throw new HttpError(400, `aluno_repetido: ${name}`);
    seen.add(name);
    const absent = e.absent === true, v = absent || e.value == null || e.value === "" ? null : Number(e.value);
    if (v != null && (!Number.isFinite(v) || v < 0 || (max != null && v > max))) throw new HttpError(400, `nota_invalida: ${name}`);
    if (!absent && v == null) throw new HttpError(400, `nota_vazia: ${name}`);
    const old: any = byName.get(name);
    const same = old && (absent ? old.value == null && /ausente/.test(String(old.note || "")) : old.value != null && Math.abs(Number(old.value) - v!) < 0.0001);
    if (!same) changed.push({ official_name: name, value: v, absent, note: absent ? absentNote : null });
  }
  if (!changed.length) throw new HttpError(400, "nada_mudou");

  if (["draft", "confirmed", "dispatched"].includes(b.status)) {
    const active = await sql`select id, status from public.jairo_desktop_tasks where action='school_batch_launch' and payload->>'batch_id'=${b.id}::text
      and status in ('pending','claimed','running','leased')`;
    if (active.some((t: any) => t.status !== "pending")) throw new HttpError(409, "lancando_agora_espere_terminar_e_corrija");
    if (active.length) await sql`update public.jairo_desktop_tasks set status='cancelled', finished_at=now(), error='substituida_por_edicao_de_notas' where id = any(${active.map((t: any) => t.id)}::uuid[]) and status='pending'`;
    for (const e of changed) {
      if (byName.has(e.official_name)) await sql`update jair_os.school_entries set value=${e.value}, note=${e.note}, match_status=coalesce(match_status,'confirmado') where batch_id=${b.id}::uuid and official_name=${e.official_name}`;
      else await sql`insert into jair_os.school_entries(batch_id,owner_id,official_name,value,present,match_status,note) values(${b.id}::uuid,${w.owner}::uuid,${e.official_name},${e.value},null,'confirmado',${e.note})`;
    }
    await sql`update jair_os.school_entry_batches set metadata = coalesce(metadata,'{}'::jsonb) || ${sql.json({ edited_at: new Date().toISOString(), edited_count: changed.length })}, updated_at=now() where id=${b.id}::uuid`;
    let relaunched = false;
    if (b.status !== "draft") {
      await sql`update jair_os.school_entry_batches set status='confirmed', next_launch_at=now(), updated_at=now() where id=${b.id}::uuid`;
      const [q] = await sql`select jair_os.jos_school_enqueue_launch(${b.id}::uuid) t`;
      relaunched = Boolean(q?.t);
    }
    await sql`insert into jair_os.audit_events(owner_id,event_type,severity,message,payload) values(${w.owner}::uuid,'school_batch_edited','info','Notas alteradas no Telegram antes do lançamento',
      ${sql.json({ batch_id: b.id, alteradas: changed.map((e) => e.official_name), telegram_user_id: w.tgUser })})`;
    return { ok: true, mode: "editado", batch_id: b.id, status: b.status === "draft" ? "draft" : "confirmed", alteradas: changed.length, relancado: relaunched };
  }
  // já lançado (conferido/parcial/falhou): correção vai como novo lote, só com as notas alteradas
  const res = await saveBatch(w, { kind: "grade", class_id: b.class_id, label: b.label, max_value: b.max_value, occurred_on: isoDay(b.occurred_on),
    entries: changed.map((e) => ({ official_name: e.official_name, value: e.value, absent: e.absent, match_status: "confirmado" })), confirm: a.confirm !== false });
  await sql`update jair_os.school_entry_batches set metadata = coalesce(metadata,'{}'::jsonb) || ${sql.json({ correction_of: b.id })} where id=${res.batch_id}::uuid`;
  return { ok: true, mode: "correcao", batch_id: res.batch_id, status: res.status, alteradas: changed.length, original: b.id };
}

async function cancelBatch(w: Who, a: any) {
  const [b] = await sql`update jair_os.school_entry_batches set status='cancelled', updated_at=now()
    where owner_id=${w.owner}::uuid and id=${String(a.batch_id)}::uuid and status in ('draft','confirmed') returning id, task_id`;
  if (!b) throw new HttpError(409, "lote_ja_enviado_nao_pode_cancelar");
  if (b.task_id) await sql`update jair_os.tasks set status='cancelled', updated_at=now() where id=${b.task_id}::uuid and status<>'done'`;
  return { ok: true };
}

async function sendCsv(w: Who, a: any) {
  const d = await batchDetail(w, a);
  const b: any = d.lote;
  const esc = (v: unknown) => { const s = v == null ? "" : String(v); return /[";\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s; };
  const rows = b.kind === "attendance"
    ? [["Aluno", "Presença", "Tempos"], ...d.itens.map((e: any) => [e.official_name, e.present === false ? "FALTA" : "presente", b.periods ?? ""])]
    : b.kind === "grade"
      ? [["Aluno", `${b.label || "Nota"}${b.max_value != null ? ` (máx. ${String(b.max_value).replace(".", ",")})` : ""}`, "Observação"], ...d.itens.map((e: any) => [e.official_name, e.value == null ? "" : String(e.value).replace(".", ","), e.note || ""])]
      : [["Data", "Turma", "Conteúdo"], [fmtDate(b.occurred_on), b.turma, b.content_text || ""]];
  const csv = "\uFEFF" + rows.map((r) => r.map(esc).join(";")).join("\r\n");
  const fname = `${kindLabel(b.kind)}_${b.school}_${b.class_key}_${isoDay(b.occurred_on)}${b.label ? "_" + String(b.label).replace(/\W+/g, "-") : ""}.csv`;
  const fd = new FormData();
  fd.append("chat_id", String(w.tgUser));
  fd.append("caption", `📄 ${kindLabel(b.kind)} — ${b.turma}${b.label ? " — " + b.label : ""} (${fmtDate(b.occurred_on)})`);
  fd.append("document", new Blob([csv], { type: "text/csv" }), fname);
  const r = await fetch(`https://api.telegram.org/bot${BOT}/sendDocument`, { method: "POST", body: fd, signal: AbortSignal.timeout(20_000) });
  const x = await r.json().catch(() => ({}));
  if (!r.ok || x?.ok === false) throw new Error(x?.description || "telegram_send_document_falhou");
  return { ok: true, enviado: fname };
}

// Autoteste ponta a ponta (só com a chave interna). Usa rascunhos marcados e apaga tudo no fim; não manda mensagem ao Jair.
async function selftest(req: Request) {
  const [k] = await sql`select decrypted_secret from vault.decrypted_secrets where name='jair_os_assessor_cron_key' limit 1`;
  if (!k?.decrypted_secret || (req.headers.get("x-assessor-cron-key") || "") !== String(k.decrypted_secret)) throw new HttpError(401, "nao_autorizado");
  const checks: { teste: string; ok: boolean; detalhe?: unknown }[] = [];
  const check = (teste: string, ok: boolean, detalhe?: unknown) => { checks.push({ teste, ok, ...(detalhe === undefined ? {} : { detalhe }) }); };
  const expectFail = async (teste: string, fn: () => Promise<unknown>, code: string) => {
    try { await fn(); check(teste, false, "não falhou"); } catch (e) { const m = e instanceof Error ? e.message : String(e); check(teste, m.startsWith(code), m); }
  };
  const [idn] = await sql`select telegram_user_id, owner_id from jair_os.telegram_identities where active=true order by telegram_user_id limit 1`;
  if (!idn) throw new HttpError(500, "sem_identidade_pareada");
  // 1) assinatura do Telegram: initData assinado aqui com o token do bot precisa passar; adulterado precisa falhar
  const user = JSON.stringify({ id: Number(idn.telegram_user_id), first_name: "Autoteste" });
  const fields: Record<string, string> = { auth_date: String(Math.floor(Date.now() / 1000)), query_id: "selftest", user };
  const dcs = Object.keys(fields).sort().map((x) => `${x}=${fields[x]}`).join("\n");
  const hash = hex(await hmac(await hmac(enc.encode("WebAppData"), BOT), dcs));
  const good = new URLSearchParams({ ...fields, hash }).toString();
  const w = await authenticate(good);
  check("login Telegram com assinatura válida", w.owner === String(idn.owner_id));
  await expectFail("login com assinatura adulterada é recusado", () => authenticate(good.replace(/hash=[0-9a-f]/, "hash=z")), "assinatura_invalida");
  await expectFail("login sem initData é recusado", () => authenticate(""), "abra_pelo_telegram");
  const old = { ...fields, auth_date: String(Math.floor(Date.now() / 1000) - 90_000) };
  const oldDcs = Object.keys(old).sort().map((x) => `${x}=${(old as any)[x]}`).join("\n");
  const oldHash = hex(await hmac(await hmac(enc.encode("WebAppData"), BOT), oldDcs));
  await expectFail("sessão com mais de 24 h é recusada", () => authenticate(new URLSearchParams({ ...old, hash: oldHash }).toString()), "sessao_expirada");
  // 2) bootstrap
  const boot = await bootstrap(w);
  const turmas = boot.turmas as any[];
  const porEscola: Record<string, number> = {};
  for (const t of turmas) porEscola[t.school] = (porEscola[t.school] || 0) + 1;
  check("bootstrap traz turmas das duas escolas", Boolean(porEscola.mater && porEscola.legacy), porEscola);
  check("todas as turmas têm lista", turmas.every((t) => t.roster_count > 0), turmas.map((t) => `${t.school}/${t.class_key}:${t.roster_count}`));
  check("todas as turmas têm avaliações", turmas.every((t) => Array.isArray(t.assessments) && t.assessments.length > 0));
  check("datas da fila em formato ISO", (boot.fila as any[]).every((b) => /^\d{4}-\d{2}-\d{2}/.test(isoDay(b.occurred_on))));
  // 3) por turma: ditado -> conferência -> rascunho de notas, chamada e diário -> detalhe -> planilha (sem enviar) -> cancelamento
  const created: string[] = [];
  try {
    for (const t of turmas) {
      const tag = `${t.school}/${t.class_key}`;
      const alunos = await roster(t.id);
      const a0 = (t.assessments as any[])[0];
      const first = (n: string) => n.split(" ")[0].toLowerCase();
      const dictation = `${first(alunos[0].official_name)} ${String(Math.min(2, a0.max)).replace(".", ",")}; ${alunos[1] ? first(alunos[1].official_name) + " um e meio" : ""}; ${alunos.length > 2 ? first(alunos[2].official_name) + " faltou" : ""}`;
      const parsed: any = await parseOp(w, { class_id: t.id, text: dictation, max_value: a0.max });
      const linhas = parsed.linhas as any[];
      check(`${tag}: ditado interpretado`, linhas.length >= 2 && linhas.every((l) => l.ausente || l.valor != null), linhas.map((l) => `${l.ditado}=${l.ausente ? "falta" : l.valor}→${l.oficial || l.candidatos?.[0]?.oficial}`));
      const entries = linhas.map((l) => ({ official_name: l.oficial || l.candidatos[0].oficial, spoken_name: null, value: l.ausente ? null : l.valor, absent: l.ausente, match_status: l.status }))
        .filter((e, i, arr) => arr.findIndex((x) => x.official_name === e.official_name) === i);
      const g: any = await saveBatch(w, { kind: "grade", class_id: t.id, label: a0.key, max_value: a0.max, occurred_on: "2026-11-24", entries, confirm: false });
      created.push(g.batch_id);
      const det: any = await batchDetail(w, { batch_id: g.batch_id });
      check(`${tag}: rascunho de notas gravado e relido`, det.itens.length === entries.length && det.lote.status === "draft");
      if (t.school === "legacy" && entries.some((e) => e.absent)) check(`${tag}: falta vira -2 (segunda chamada)`, det.itens.some((e: any) => String(e.note || "").includes("-2")));
      // alterar nota do rascunho (no lugar) + recusas
      const e0 = entries.find((e) => !e.absent) || entries[0];
      const nv = Number(e0.value) === 1 ? 0.5 : 1;
      const ed: any = await editGrades(w, { batch_id: g.batch_id, entries: [{ official_name: e0.official_name, value: nv }] });
      const [rv] = await sql`select value from jair_os.school_entries where batch_id=${g.batch_id}::uuid and official_name=${e0.official_name}`;
      check(`${tag}: alterar nota no rascunho`, ed.mode === "editado" && Math.abs(Number(rv?.value) - nv) < 0.001 && ed.status === "draft");
      await expectFail(`${tag}: alteração sem mudança é recusada`, () => editGrades(w, { batch_id: g.batch_id, entries: [{ official_name: e0.official_name, value: nv }] }), "nada_mudou");
      // corrigir nota de lote já lançado: vira lote de correção só com a nota mudada (sem lançar no teste)
      await sql`update jair_os.school_entry_batches set status='verified' where id=${g.batch_id}::uuid`;
      const nv2 = nv === 1 ? 0.5 : 1;
      const cr: any = await editGrades(w, { batch_id: g.batch_id, entries: [{ official_name: e0.official_name, value: nv2 }], confirm: false });
      if (cr.batch_id) created.push(cr.batch_id);
      const crItems = await sql`select official_name, value from jair_os.school_entries where batch_id=${cr.batch_id}::uuid`;
      check(`${tag}: corrigir nota já lançada cria lote de correção`, cr.mode === "correcao" && crItems.length === 1 && Math.abs(Number(crItems[0].value) - nv2) < 0.001, { mode: cr.mode, itens: crItems.length });
      await sql`update jair_os.school_entry_batches set status='draft' where id=${g.batch_id}::uuid`;
      await expectFail(`${tag}: alteração acima do máximo é recusada`, () => editGrades(w, { batch_id: g.batch_id, entries: [{ official_name: e0.official_name, value: a0.max + 1 }] }), "nota_invalida");
      await expectFail(`${tag}: nota acima do máximo é recusada`, () => saveBatch(w, { kind: "grade", class_id: t.id, label: a0.key, max_value: a0.max, entries: [{ official_name: alunos[0].official_name, value: a0.max + 1 }] }), "nota_invalida");
      await expectFail(`${tag}: aluno fora da lista é recusado`, () => saveBatch(w, { kind: "grade", class_id: t.id, label: a0.key, max_value: a0.max, entries: [{ official_name: "ALUNO INEXISTENTE", value: 1 }] }), "aluno_fora_da_lista");
      const att: any = await saveBatch(w, { kind: "attendance", class_id: t.id, occurred_on: "2026-11-24", periods: t.periods_per_lesson, entries: [{ official_name: alunos[0].official_name, present: false }], confirm: false });
      created.push(att.batch_id);
      const attDet: any = await batchDetail(w, { batch_id: att.batch_id });
      check(`${tag}: chamada cobre a turma inteira`, attDet.itens.length === alunos.length && attDet.itens.filter((e: any) => e.present === false).length === 1);
      const ct: any = await saveBatch(w, { kind: "content", class_id: t.id, occurred_on: "2026-11-24", content_text: "Autoteste do diário", confirm: false });
      created.push(ct.batch_id);
      const csvName = `${kindLabel("grade")}_${t.school}_${t.class_key}_${isoDay(det.lote.occurred_on)}_${a0.key}`;
      check(`${tag}: nome da planilha com data correta`, csvName.includes("2026-11-24"), csvName);
      await cancelBatch(w, { batch_id: att.batch_id });
      const [cx] = await sql`select status from jair_os.school_entry_batches where id=${att.batch_id}::uuid`;
      check(`${tag}: cancelamento de lote`, cx.status === "cancelled");
    }
  } finally {
    if (created.length) {
      await sql`delete from jair_os.school_entries where batch_id = any(${created}::uuid[])`;
      await sql`delete from jair_os.audit_events where event_type in ('school_batch_edited','school_batch_confirmed') and payload->>'batch_id' = any(${created}::text[])`;
      await sql`delete from jair_os.school_entry_batches where id = any(${created}::uuid[])`;
    }
  }
  const [left] = await sql`select count(*)::int n from jair_os.school_entry_batches where id = any(${created}::uuid[])`;
  check("limpeza dos rascunhos de teste", left.n === 0, `${created.length} lotes de teste apagados`);
  check("formato de data das mensagens", fmtDate(new Date("2026-11-24T00:00:00Z")) === "24/11/2026" && fmtDate("2026-11-24") === "24/11/2026");
  const fm = parseMoney("mercado 45,90 no pix; recebi 300 de aula particular", new Date("2026-11-24T15:00:00Z"));
  check("finanças: interpreta gasto e entrada", fm.length === 2 && fm[0].amount === 45.9 && fm[0].category === "alimentacao" && fm[0].method === "pix" && fm[1].type === "income" && fm[1].category === "aulas_particulares");
  const ft = parseTasks("ligar para a coordenação amanhã às 15h urgente", new Date("2026-11-24T15:00:00Z"));
  check("tarefas: interpreta prazo e prioridade", ft[0]?.due === "2026-11-25T15:00:00-03:00" && ft[0]?.priority === 4);
  const sm: any = await hubOp(sql, w, "fin_summary", {});
  check("finanças: resumo do mês responde", typeof sm?.saldo === "number");
  const tl: any = await hubOp(sql, w, "task_list", {});
  check("tarefas: lista responde", Array.isArray(tl?.tarefas));
  const ls: any = await hubOp(sql, w, "lists", {});
  check("listas: responde", Array.isArray(ls?.listas) && ls.listas.length > 0);
  // porteiro do chat: frases reais precisam ir para o lugar certo (sem IA)
  const GATE: [string, string | null][] = [["mercado 45,90 no pix", "fin"], ["uber 18", "fin"], ["recebi 300 de aula particular", "fin"], ["/g 30 padaria", "fin"],
    ["lembrar de ligar pro banco amanhã às 10h", "task"], ["/t corrigir provas sexta", "task"], ["comprar leite e café", "list"], ["Mercado: ovos", "list"],
    ["saldo", "q_fin"], ["/hoje", "q_task"], ["lista do mercado", "q_list"], ["2301 AV1: Amir 6,5", "grades"], ["corrigir 2301 AV1: Amir para 7", "grades"], ["alterar nota 2201 AV2 Sara 8", "grades"],
    ["quanto custa uma passagem para SP?", null], ["bom dia", null], ["me explica a lei de Ohm", null], ["reunião às 14h com a coordenação", null],
    ["gastos com educação cresceram 10% em 2025", null], ["a turma 2201 vai ter prova dia 3", null]];
  const gateBad = GATE.filter(([t, k]) => (classify(t, ["Mercado"])?.kind ?? null) !== k).map(([t]) => t);
  check(`porteiro classifica ${GATE.length} frases corretamente`, gateBad.length === 0, gateBad.length ? gateBad : undefined);
  check("porteiro: segredo interno configurado", INTERNAL.length > 10 && WH.length > 10);
  const [cron] = await sql`select count(*)::int n from cron.job where jobname='jair_os_voice_gate_sweep' and active`;
  check("rede de segurança da voz ativa (45 s)", cron.n === 1);
  // porteiro ponta a ponta: grava de verdade numa transação desfeita no fim; o Telegram é simulado (nada chega ao Jair)
  const sent: any[] = [];
  const fakeTg = async (method: string, p: any) => { sent.push({ method, p }); return { message_id: 900000 + sent.length }; };
  const probe: Record<string, any> = {};
  try {
    await sql.begin(async (tx: any) => {
      const pc = makeChat({ sql: tx, tg: fakeTg, appUrl: APP_URL, saveBatch: async () => ({ batch_id: null }), forwardToAssistant: async () => {} });
      const base = { owner: w.owner, user: w.tgUser, chat: w.tgUser, message_id: 0, update_id: null, source: "text" as const };
      const cases: [string, string][] = [["fin", "mercado 45,90 no pix"], ["task", "lembrar de ligar pro banco amanhã às 10h"], ["list", "comprar leite e café"],
        ["q_fin", "saldo"], ["q_task", "/hoje"], ["q_list", "lista do mercado"], ["none", "me explica a lei de Ohm"]];
      for (const [k, t] of cases) {
        const before = sent.length;
        const r = await pc.capture({ ...base, text: t });
        probe[k] = { handled: r.handled, kind: r.kind ?? null, reply: String(sent.slice(before).find((x) => x.method === "sendMessage")?.p?.text || "").split("\n")[0] || null };
      }
      const caps = await tx`select id, kind, payload from jair_os.chat_captures where owner_id=${w.owner}::uuid and kind in ('fin','task','list') and created_at >= now()`;
      const cq = (data: string) => ({ id: "selftest", data, from: { id: w.tgUser }, message: { chat: { id: w.tgUser }, message_id: 1, text: "teste\n   x · hoje", reply_markup: { inline_keyboard: [] } } });
      const fin = caps.find((x: any) => x.kind === "fin"), task = caps.find((x: any) => x.kind === "task"), list = caps.find((x: any) => x.kind === "list");
      if (fin) { await pc.callback(cq(`jc:undo:${fin.id}`), w.owner); const [t] = await tx`select status from jair_os.finance_transactions where id=${fin.payload.ids[0]}::uuid`; probe.undo_fin = t?.status; }
      if (task) { await pc.callback(cq(`jc:done:${task.id}`), w.owner); const [t] = await tx`select status from jair_os.tasks where id=${task.payload.ids[0]}::uuid`; probe.done_task = t?.status; }
      if (list) { await pc.callback(cq(`jc:li:${list.payload.ids[0]}`), w.owner); const [t] = await tx`select done from jair_os.user_list_items where id=${list.payload.ids[0]}::uuid`; probe.toggle_item = t?.done; probe.list_items = list.payload.ids.length; }
      throw new Error("rollback_probe");
    });
  } catch (e) { if (!(e instanceof Error && e.message === "rollback_probe")) probe.error = e instanceof Error ? e.message : String(e); }
  check("porteiro: gasto salvo e respondido", probe.fin?.handled === true && /Gasto salvo/.test(probe.fin?.reply || ""), probe.fin);
  check("porteiro: tarefa criada e respondida", probe.task?.handled === true && /Tarefa criada/.test(probe.task?.reply || ""), probe.task);
  check("porteiro: itens na lista do mercado", probe.list?.handled === true && probe.list_items === 2 && /Mercado/.test(probe.list?.reply || ""), { ...probe.list, itens: probe.list_items });
  check("porteiro: consultas (saldo, hoje, lista) respondem", ["q_fin", "q_task", "q_list"].every((k) => probe[k]?.handled === true && probe[k]?.reply), [probe.q_fin, probe.q_task, probe.q_list]);
  check("porteiro: conversa segue para o assistente", probe.none?.handled === false);
  check("porteiro: botões desfazer/concluir/marcar funcionam", probe.undo_fin === "cancelled" && probe.done_task === "done" && probe.toggle_item === true, { undo: probe.undo_fin, concluir: probe.done_task, marcar: probe.toggle_item, erro: probe.error });
  const [leak] = await sql`select count(*)::int n from jair_os.chat_captures where owner_id=${w.owner}::uuid and text in ('mercado 45,90 no pix','comprar leite e café') and created_at > now() - interval '5 minutes'`;
  check("porteiro: simulação não deixou rastros", leak.n === 0 && !probe.error, probe.error || `${leak.n} restos`);
  const falhas = checks.filter((c) => !c.ok);
  return { ok: falhas.length === 0, version: VERSION, total: checks.length, falhas: falhas.length, checks };
}

// Configuração do bot (botão de menu + comandos). Só com a chave interna do Jair OS.
async function setup(req: Request) {
  const [k] = await sql`select decrypted_secret from vault.decrypted_secrets where name='jair_os_assessor_cron_key' limit 1`;
  if (!k?.decrypted_secret || (req.headers.get("x-assessor-cron-key") || "") !== String(k.decrypted_secret)) throw new HttpError(401, "nao_autorizado");
  const ids = await sql`select telegram_chat_id from jair_os.telegram_identities where active=true`;
  for (const r of ids) {
    await tg("setChatMenuButton", { chat_id: Number(r.telegram_chat_id), menu_button: { type: "web_app", text: "⚡ Jair OS", web_app: { url: APP_URL } } });
  }
  await tg("setMyCommands", { commands: [
    { command: "hoje", description: "Tarefas de hoje (toque para concluir)" },
    { command: "saldo", description: "Resumo financeiro do mês" },
    { command: "lista", description: "Lista do mercado (toque para marcar)" },
    { command: "tarefas", description: "Todas as tarefas abertas" },
    { command: "g", description: "Gasto: /g 45,90 mercado pix" },
    { command: "t", description: "Tarefa: /t ligar banco amanhã 10h" },
    { command: "escola", description: "Notas, chamada e diário (Mini App)" },
    { command: "ajuda", description: "Como escrever direto no chat" },
    { command: "modos", description: "Modos do Jair OS" },
    { command: "status", description: "Saúde do Jair OS" },
    { command: "aulas", description: "Aulas particulares de hoje" },
    { command: "semana", description: "Aulas dos próximos 7 dias + conferência da agenda" },
    { command: "receber", description: "Quem me deve (aulas dadas não pagas)" },
    { command: "conferir", description: "Google Agenda × ProfGestor (14 dias)" },
  ] });
  return { ok: true, menu_configurado_para: ids.length, url: APP_URL };
}

// ---------------- porteiro do chat (chamado pelo webhook v8 e pelo gatilho de voz) ----------------
async function forwardToAssistant(update: any) {
  const prev = Array.isArray(update?._iros_route) ? update._iros_route : [];
  const body = { ...update, _iros_route: [...prev.filter((x: string) => x !== "jair-os-telegram-v8"), "jair-os-chat-gate"] };
  const r = await fetch(ASSIST, { method: "POST", headers: { "content-type": "application/json", "x-telegram-bot-api-secret-token": WH }, body: JSON.stringify(body), signal: AbortSignal.timeout(20_000) });
  if (!r.ok) throw new Error(`assistant_forward_${r.status}`);
}
const chat = makeChat({ sql, tg, appUrl: APP_URL, saveBatch: (w: any, a: any) => saveBatch(w, a), forwardToAssistant });
function internalAuth(req: Request) {
  if (!INTERNAL || !safeEqual(req.headers.get("x-jair-os-internal-secret") || "", INTERNAL)) throw new HttpError(401, "nao_autorizado");
}
async function cronAuth(req: Request) {
  const [k] = await sql`select decrypted_secret from vault.decrypted_secrets where name='jair_os_assessor_cron_key' limit 1`;
  if (!k?.decrypted_secret || !safeEqual(req.headers.get("x-assessor-cron-key") || "", String(k.decrypted_secret))) throw new HttpError(401, "nao_autorizado");
}
async function ownerOf(tgUser: number) {
  const r = await sql`select owner_id from jair_os.telegram_identities where telegram_user_id=${tgUser} and active=true limit 1`;
  return r[0]?.owner_id ? String(r[0].owner_id) : null;
}
async function chatCapture(req: Request, a: any) {
  internalAuth(req);
  const user = Number(a.user), owner = await ownerOf(user);
  if (!owner || owner !== String(a.owner)) throw new HttpError(403, "usuario_nao_pareado");
  const t0 = Date.now();
  const r = await chat.capture({ owner, user, chat: Number(a.chat), message_id: Number(a.message_id) || 0, text: String(a.text || ""), update_id: Number(a.update?.update_id) || null, update: a.update || null, source: "text" });
  return { ok: true, ...r, ms: Date.now() - t0 };
}
async function chatCallback(req: Request, a: any) {
  internalAuth(req);
  const cq = a.callback_query || {};
  const owner = await ownerOf(Number(cq.from?.id));
  if (!owner) { await tg("answerCallbackQuery", { callback_query_id: cq.id, text: "Não autorizado" }).catch(() => {}); throw new HttpError(403, "usuario_nao_pareado"); }
  await chat.callback(cq, owner);
  return { ok: true };
}
async function voiceCapture(req: Request, a: any) {
  await cronAuth(req);
  const [v] = await sql`update jair_os.chat_captures set status='processing', updated_at=now() where id=${String(a.capture_id)}::uuid and kind='voice_pending' and status='pending' returning *`;
  if (!v) return { ok: true, skipped: true };
  const P = v.payload || {};
  let handled = false, kind: string | undefined;
  try {
    const r = await chat.capture({ owner: String(v.owner_id), user: Number(P.user), chat: Number(v.chat_id), message_id: Number(v.user_message_id) || 0, text: String(v.text || ""), update_id: Number(v.update_id) || null, source: "voice" });
    handled = r.handled; kind = r.kind;
  } catch (e) { console.error("voice_capture", e); }
  if (!handled) await sql`select jair_os.enqueue_telegram_local_direct(${v.owner_id}::uuid, ${v.update_id}, ${P.user}, ${v.chat_id}, ${v.user_message_id}, ${String(v.text)})`;
  await sql`update jair_os.chat_captures set status=${handled ? "done" : "to_assistant"}, payload = payload || ${sql.json({ result_kind: kind || null })}, updated_at=now() where id=${v.id}::uuid`;
  return { ok: true, handled, kind };
}

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") return new Response(null, { status: 204, headers: cors(req) });
  if (req.method === "GET") return out(req, { ok: true, service: "jair-os-escola-telegram", version: VERSION, app: APP_URL });
  if (req.method !== "POST") return out(req, { error: "method_not_allowed" }, 405);
  const a = await req.json().catch(() => ({}));
  try {
    if (a.op === "setup") return out(req, await setup(req));
    if (a.op === "selftest") return out(req, await selftest(req));
    if (a.op === "chat_capture") return out(req, await chatCapture(req, a));
    if (a.op === "chat_callback") return out(req, await chatCallback(req, a));
    if (a.op === "voice_capture") return out(req, await voiceCapture(req, a));
    const t0 = Date.now(), op = String(a.op || "bootstrap");
    let w: Who;
    try { w = await authenticate(a.initData); }
    catch (e) { appLog(null, op, false, Date.now() - t0, e instanceof Error ? e.message : String(e)); throw e; }
    if (op === "client_log") {
      appLog(w.tgUser, "client_log", false, 0, String(a.message || "").slice(0, 400), { where: String(a.where || "").slice(0, 80), tab: a.tab, module: a.module, v: a.v, ua: String(a.ua || "").slice(0, 160) });
      return out(req, { ok: true });
    }
    try {
      const res = await route(w, op, a, req);
      if (op !== "batch_live") appLog(w.tgUser, op, true, Date.now() - t0, null, op === "edit_grades" || op === "save_batch" ? { batch_id: a.batch_id || null, n: Array.isArray(a.entries) ? a.entries.length : null } : null);
      return res;
    } catch (e) { appLog(w.tgUser, op, false, Date.now() - t0, e instanceof Error ? e.message : String(e)); throw e; }
  } catch (e) {
    const status = e instanceof HttpError || e instanceof HubError ? (e as any).status : 500;
    if (status === 500) console.error("jair-os-escola", e);
    return out(req, { ok: false, error: e instanceof Error ? e.message : String(e) }, status);
  }
});

async function route(w: Who, op: string, a: any, req: Request): Promise<Response> {
  {
    switch (op) {
      case "bootstrap": return out(req, await bootstrap(w));
      case "roster": { const c = await klass(w.owner, String(a.class_id)); return out(req, { ok: true, turma: c.label, alunos: await roster(c.id) }); }
      case "roster_import": return out(req, await rosterImport(w, a));
      case "parse_grades": return out(req, await parseOp(w, a));
      case "save_batch": return out(req, await saveBatch(w, a));
      case "batches": return out(req, { ok: true, fila: await listBatches(w) });
      case "batch": return out(req, await batchDetail(w, a));
      case "confirm_batch": return out(req, await confirmDraft(w, a));
      case "cancel_batch": return out(req, await cancelBatch(w, a));
      case "edit_grades": return out(req, await editGrades(w, a));
      case "send_csv": return out(req, await sendCsv(w, a));
      case "batch_live": return out(req, await batchLive(w, a));
      default: {
        const r = await hubOp(sql, w, op, a);
        if (r === undefined) throw new HttpError(400, "operacao_desconhecida");
        return out(req, r);
      }
    }
  }
}
