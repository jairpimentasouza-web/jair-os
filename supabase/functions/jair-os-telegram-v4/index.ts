// Jair OS — Aulas particulares no Telegram, ligadas ao ProfGestor (Firebase) via espelho jair_os.pg_*.
// Entende: /aulas, "aulas amanhã", "aulas da semana", /receber, "Luisinho pagou 360 pix", "recebi 90 da Larissa",
// "aula com Daniel sexta 17h", "Mariah faltou". Pergunta "como foi?" ao fim de cada aula. Grava no ProfGestor.
// slug reaproveitado: jair-os-telegram-v4 (aposentado) — limite de funções do plano.
import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import postgres from "npm:postgres@3.4.5";
import { makeCentral, type Ctx } from "./central.ts";
import { runSelftest } from "./selftest.ts";

const VERSION = "2.1.0";
const GCID = Deno.env.get("GOOGLE_CLIENT_ID") || "", GCSEC = Deno.env.get("GOOGLE_CLIENT_SECRET") || "";
const BOT = Deno.env.get("TELEGRAM_BOT_TOKEN") || "";
const INTERNAL = Deno.env.get("JAIR_OS_INTERNAL_CHANNEL_SECRET") || "";
const BASE = Deno.env.get("SUPABASE_URL") || "";
const PGSYNC = `${BASE}/functions/v1/jair-os-telegram-v3`;
const OWNER = "3a5c613e-1627-45f4-93c7-bc9a626c870c";
const PANEL = "https://gestao-aulas-jair.web.app/";
const sql = postgres(Deno.env.get("SUPABASE_DB_URL")!, { prepare: false, max: 2, idle_timeout: 20, connect_timeout: 10 });
const out = (b: unknown, s = 200) => new Response(JSON.stringify(b), { status: s, headers: { "content-type": "application/json; charset=utf-8" } });
class HttpError extends Error { constructor(public status: number, msg: string) { super(msg); } }
const plain = (s: string) => String(s || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/\s+/g, " ").trim();
const brl = (n: number) => Number(n || 0).toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
const hm = (d: any) => new Date(d).toLocaleTimeString("pt-BR", { timeZone: "America/Sao_Paulo", hour: "2-digit", minute: "2-digit" });
const dmw = (d: any) => new Date(d).toLocaleDateString("pt-BR", { timeZone: "America/Sao_Paulo", weekday: "short", day: "2-digit", month: "2-digit" });
const localIso = (d: Date) => new Date(d.getTime() - 3 * 3600_000).toISOString().slice(0, 19);
const title = (s: string) => String(s || "").toLowerCase().replace(/(^|\s)\S/g, (c) => c.toUpperCase());

async function vault(name: string) { const [r] = await sql`select decrypted_secret v from vault.decrypted_secrets where name=${name} limit 1`; return r?.v ? String(r.v) : null; }
function eq(a: string, b: string) { if (a.length !== b.length) return false; let r = 0; for (let i = 0; i < a.length; i++) r |= a.charCodeAt(i) ^ b.charCodeAt(i); return r === 0; }
async function auth(req: Request) {
  const internal = req.headers.get("x-jair-os-internal-secret") || "", cron = req.headers.get("x-jair-os-cron-key") || "";
  if (internal && INTERNAL && eq(internal, INTERNAL)) return;
  const k = await vault("jair_os_assessor_cron_key"); if (cron && k && eq(cron, k)) return;
  throw new HttpError(401, "nao_autorizado");
}
async function tg(method: string, payload: unknown) {
  const r = await fetch(`https://api.telegram.org/bot${BOT}/${method}`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(payload), signal: AbortSignal.timeout(15_000) });
  const x = await r.json().catch(() => ({})); if (!r.ok || x?.ok === false) throw new Error(x?.description || `telegram_${r.status}`); return x.result;
}
let cronKey: string | null = null;
async function pg(op: string, body: any) {
  cronKey = cronKey || await vault("jair_os_assessor_cron_key");
  const r = await fetch(PGSYNC, { method: "POST", headers: { "content-type": "application/json", "x-jair-os-cron-key": cronKey! }, body: JSON.stringify({ op, ...body }), signal: AbortSignal.timeout(30_000) });
  const j: any = await r.json().catch(() => ({})); if (!r.ok || !j.ok) throw new Error(j.error || `profgestor_${r.status}`); return j;
}
type B = { t: string; d?: string; u?: string };
const kb = (rows: B[][]) => ({ inline_keyboard: rows.map((r) => r.map((b) => b.u ? { text: b.t, url: b.u } : { text: b.t, callback_data: b.d })) });

// ---------- alunos ----------
type Aluno = { id: string; nome: string; key: string };
async function alunos(): Promise<Aluno[]> {
  const r = await sql`select id, nome from jair_os.pg_alunos where not deleted`;
  return r.map((x: any) => ({ id: x.id, nome: x.nome, key: plain(x.nome).replace(/z/g, "s") }));
}
function findAluno(list: Aluno[], name: string): Aluno | null {
  const k = plain(name).replace(/[^a-z ]/g, "").replace(/z/g, "s").trim();
  if (k.length < 3) return null;
  let hit = list.filter((a) => a.key === k); if (hit.length === 1) return hit[0];
  hit = list.filter((a) => a.key.split(" ")[0] === k.split(" ")[0]); if (hit.length === 1) return hit[0];
  hit = list.filter((a) => a.key.startsWith(k) || (k.length >= 4 && k.startsWith(a.key.split(" ")[0]))); if (hit.length === 1) return hit[0];
  return null;
}
// procura um aluno citado em qualquer lugar do texto (para "dei aula pro Daniel", "aula do Fred foi dada")
function alunoIn(list: Aluno[], p: string): Aluno | null {
  const words = plain(p).replace(/z/g, "s").split(" ");
  for (let n = 3; n >= 1; n--) for (let i = 0; i + n <= words.length; i++) { const a = findAluno(list, words.slice(i, i + n).join(" ")); if (a) return a; }
  return null;
}

// ---------- datas ----------
const WEEK: Record<string, number> = { domingo: 0, segunda: 1, terca: 2, quarta: 3, quinta: 4, sexta: 5, sabado: 6 };
function brToday() { const d = new Date(Date.now() - 3 * 3600_000); return new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate())); }
function parseWhen(p: string): Date | null {
  const base = brToday(); let day: Date | null = null;
  if (/\bdepois de amanha\b/.test(p)) day = new Date(base.getTime() + 2 * 86400_000);
  else if (/\bamanha\b/.test(p)) day = new Date(base.getTime() + 86400_000);
  else if (/\bhoje\b/.test(p)) day = base;
  const dm = p.match(/\b(\d{1,2})\/(\d{1,2})\b/); if (!day && dm) day = new Date(Date.UTC(base.getUTCFullYear(), Number(dm[2]) - 1, Number(dm[1])));
  const dia = p.match(/\bdia (\d{1,2})\b/); if (!day && dia) { day = new Date(Date.UTC(base.getUTCFullYear(), base.getUTCMonth(), Number(dia[1]))); if (day < base) day = new Date(Date.UTC(base.getUTCFullYear(), base.getUTCMonth() + 1, Number(dia[1]))); }
  if (!day) for (const [w, n] of Object.entries(WEEK)) if (new RegExp(`\\b${w}(-feira)?\\b`).test(p)) { day = new Date(base.getTime() + (((n - base.getUTCDay() + 7) % 7) || 7) * 86400_000); break; }
  const t = p.match(/\b(?:as|a partir das)?\s*(\d{1,2})(?:[:h](\d{2}))?\s*(?:h|horas)\b|\bas (\d{1,2})(?::(\d{2}))?\b/);
  if (!day || !t) return null;
  const H = Number(t[1] ?? t[3]), M = Number(t[2] ?? t[4] ?? 0);
  if (H > 23 || M > 59) return null;
  return new Date(day.getTime() + (H + 3) * 3600_000 + M * 60_000);
}

// ---------- consultas ----------
async function lessonsBetween(a: Date, b: Date) {
  return await sql`select * from jair_os.pg_aulas where not deleted and starts_at >= ${a.toISOString()} and starts_at < ${b.toISOString()} and coalesce(status_aula,'agendada') <> 'cancelada' order by starts_at`;
}
const ICON: Record<string, string> = { realizada: "✅", agendada: "🕒", faltou: "🙋", remarcada: "🔁", cancelada: "🚫" };
async function listMsg(when: "hoje" | "amanha" | "semana") {
  const base = brToday(), start = new Date(base.getTime() + (when === "amanha" ? 1 : 0) * 86400_000 + 3 * 3600_000);
  const end = new Date(start.getTime() + (when === "semana" ? 7 : 1) * 86400_000);
  const ls = await lessonsBetween(start, end);
  const head = when === "hoje" ? "🎓 Aulas de hoje" : when === "amanha" ? "🎓 Aulas de amanhã" : "🎓 Próximos 7 dias";
  if (!ls.length) return { text: `${head}\nNenhuma aula particular. 🎉`, markup: kb([[{ t: "📒 Abrir ProfGestor", u: PANEL }]]) };
  let total = 0; const lines: string[] = [];
  for (const l of ls) {
    total += Number(l.valor || 0);
    lines.push(`${ICON[l.status_aula] || "🕒"} ${when === "semana" ? dmw(l.starts_at) + " " : ""}${hm(l.starts_at)}–${hm(l.ends_at)} ${title(l.aluno_nome)} · ${brl(l.valor)}${l.status === "pago" ? " · pago" : ""}`);
  }
  const rows: B[][] = ls.filter((l: any) => l.status_aula === "agendada" && new Date(l.starts_at) < new Date()).slice(0, 6)
    .map((l: any) => [{ t: `✅ ${title(l.aluno_nome)} ${hm(l.starts_at)}`, d: `ja:ok:${l.id}` }, { t: "🙋 Faltou", d: `ja:ft:${l.id}` }]);
  rows.push([{ t: "💵 A receber", d: "ja:rec" }, { t: "📒 ProfGestor", u: PANEL }]);
  return { text: `${head} (${ls.length} · ${brl(total)})\n${lines.join("\n")}`, markup: kb(rows) };
}
async function receivableMsg() {
  const r = await sql`select aluno_id, max(aluno_nome) nome, count(*)::int n, sum(valor)::numeric(10,2) total, min(starts_at) desde
    from jair_os.pg_aulas where not deleted and status='pendente' and status_aula in ('realizada','faltou') and coalesce(valor,0) > 0
    group by aluno_id order by sum(valor) desc`;
  if (!r.length) return { text: "💵 Nada a receber — todas as aulas dadas estão pagas. 🎉", markup: kb([[{ t: "📒 ProfGestor", u: PANEL }]]) };
  const tot = r.reduce((s: number, x: any) => s + Number(x.total), 0);
  const lines = r.map((x: any) => `• ${title(x.nome)}: ${x.n} aula${x.n > 1 ? "s" : ""} · ${brl(x.total)} (desde ${dmw(x.desde)})`);
  const rows: B[][] = r.slice(0, 8).map((x: any) => [{ t: `💵 ${title(x.nome)} pagou ${brl(x.total)}`, d: `ja:pay:${x.aluno_id}` }]);
  rows.push([{ t: "📒 Abrir ProfGestor", u: PANEL }]);
  return { text: `💵 A receber de aulas dadas: ${brl(tot)}\n${lines.join("\n")}\n\nToque quando receber (registra como Pix no ProfGestor e nas finanças).`, markup: kb(rows) };
}

// ---------- ações ----------
async function setAula(id: string, patch: Record<string, unknown>) { return (await pg("patch_aula", { id, patch })).aula; }
async function pay(aluno: Aluno, valor: number | null, forma: string) {
  const pend = await sql`select id, valor, starts_at, status, forma, pago_em from jair_os.pg_aulas where not deleted and aluno_id=${aluno.id} and status='pendente'
    and status_aula in ('realizada','faltou') and coalesce(valor,0) > 0 order by starts_at`;
  if (!pend.length) return { text: `💵 ${title(aluno.nome)} não tem aulas dadas pendentes de pagamento.`, ok: false };
  let left = valor ?? pend.reduce((s: number, x: any) => s + Number(x.valor), 0); const paid: any[] = [];
  for (const l of pend) { if (Number(l.valor) > left + 0.001) break; paid.push(l); left -= Number(l.valor); }
  if (!paid.length) return { text: `💵 O valor não cobre nem a aula mais antiga de ${title(aluno.nome)} (${brl(pend[0].valor)}). Nada foi marcado.`, ok: false };
  const when = localIso(new Date());
  for (const l of paid) await setAula(l.id, { status: "pago", forma, pagoEm: when });
  const [p] = await sql`insert into jair_os.pg_payments(aluno_id, aluno_nome, valor, forma, aula_ids, previous) values(${aluno.id}, ${aluno.nome}, ${paid.reduce((s, x) => s + Number(x.valor), 0)}, ${forma},
    ${paid.map((x) => x.id)}, ${sql.json(paid.map((x) => ({ id: x.id, forma: x.forma, pago_em: x.pago_em })))}) returning id`;
  const sum = paid.reduce((s, x) => s + Number(x.valor), 0), rest = pend.length - paid.length;
  const restVal = pend.slice(paid.length).reduce((s: number, x: any) => s + Number(x.valor), 0);
  return { ok: true, id: p.id, text: `💵 Pagamento registrado — ${title(aluno.nome)}\n${paid.length} aula${paid.length > 1 ? "s" : ""} quitada${paid.length > 1 ? "s" : ""} (${paid.map((x) => dmw(x.starts_at)).join(", ")}) · ${brl(sum)} · ${forma}` +
    `${valor != null && left > 0.009 ? `\nSobra de ${brl(left)} não aplicada (não fecha uma aula).` : ""}${rest ? `\nAinda pendente: ${rest} aula(s) · ${brl(restVal)}` : "\nTudo em dia. ✅"}\n\nGravado no ProfGestor e nas finanças (Aulas particulares).` };
}


// ---------- Google Agenda × ProfGestor (conferência; nada é criado sem o seu toque) ----------
let gtok: { t: string; exp: number } | null = null;
async function gtoken() {
  if (gtok && gtok.exp > Date.now()) return gtok.t;
  const rt = await vault(`jair_os_google_refresh_${OWNER}`); if (!rt || !GCID) throw new Error("google_nao_conectado");
  const r = await fetch("https://oauth2.googleapis.com/token", { method: "POST", headers: { "content-type": "application/x-www-form-urlencoded" }, body: new URLSearchParams({ client_id: GCID, client_secret: GCSEC, refresh_token: rt, grant_type: "refresh_token" }) });
  const j: any = await r.json().catch(() => ({})); if (!r.ok || !j.access_token) throw new Error(j?.error_description || "google_refresh_falhou");
  gtok = { t: j.access_token, exp: Date.now() + 50 * 60_000 }; return gtok.t;
}
async function gcal(path: string, init: RequestInit = {}) {
  const r = await fetch(`https://www.googleapis.com/calendar/v3/calendars/primary${path}`, { ...init, headers: { Authorization: `Bearer ${await gtoken()}`, "content-type": "application/json" }, signal: AbortSignal.timeout(20_000) });
  const j: any = await r.json().catch(() => ({})); if (!r.ok) throw new Error(j?.error?.message || `google_${r.status}`); return j;
}
async function gapi(path: string, init: RequestInit = {}) {
  const r = await fetch(`https://www.googleapis.com/calendar/v3${path}`, { ...init, headers: { Authorization: `Bearer ${await gtoken()}`, "content-type": "application/json" }, signal: AbortSignal.timeout(20_000) });
  const j: any = await r.json().catch(() => ({})); if (!r.ok) throw new Error(j?.error?.message || `google_${r.status}`); return j;
}
export function centralCtx(over: Partial<Ctx> = {}): Ctx {
  return { sql, tg, gapi, gtoken, owner: OWNER, panel: PANEL, appUrl: "https://jairpimentasouza-web.github.io/jair-os/telegram/", base: BASE, bot: BOT,
    plain, brl, title, vault, matcher: async () => { const list = await alunos(); return (t: string) => alunoIn(list, t); }, ...over };
}
const central = makeCentral(centralCtx());

const NOT_LESSON = /\b(legacy|mater|ceja|t\d{4}|simulado|thanksgiving|conselho|reuniao|sindica|planejamento|almoco|deslocamento|dentista|medico|aniversario|feriado)\b|•/;
async function agendaDiff(days = 7) {
  const from = new Date(), to = new Date(Date.now() + days * 86400_000);
  const list = await alunos();
  const p = new URLSearchParams({ timeMin: from.toISOString(), timeMax: to.toISOString(), singleEvents: "true", orderBy: "startTime", maxResults: "500" });
  const evs = ((await gcal(`/events?${p}`)).items || []).filter((e: any) => e.start?.dateTime && e.status !== "cancelled");
  const cal: any[] = [];
  for (const e of evs) {
    const t = plain(e.summary || ""); if (!t || NOT_LESSON.test(t) || NOT_LESSON.test(plain(e.location || ""))) continue;
    if (!/\baula|particular\b/.test(t) && !alunoIn(list, t)) continue;
    const parts = t.replace(/^aulas? particular(es)?( online| presencial| on-line)?\s*[—–-]\s*/, "").split(/\s+[—–-]\s+/)[0].split(/\s*(?:,|&|\+|\se\s)\s*/);
    const found = new Map<string, Aluno>(); for (const part of parts) { const a = alunoIn(list, part); if (a) found.set(a.id, a); }
    if (!found.size) { const a = alunoIn(list, t); if (a) found.set(a.id, a); }
    for (const a of found.values()) cal.push({ ev: e, aluno: a, st: new Date(e.start.dateTime), en: new Date(e.end?.dateTime || e.start.dateTime) });
  }
  const pgs = await sql`select * from jair_os.pg_aulas where not deleted and starts_at >= ${from.toISOString()} and starts_at < ${to.toISOString()} and coalesce(status_aula,'agendada') not in ('cancelada','remarcada')`;
  const near = (a: Date, b: Date) => Math.abs(a.getTime() - b.getTime()) <= 45 * 60_000;
  const usedPg = new Set<string>(), soAgenda: any[] = [];
  for (const c of cal) {
    const hit = pgs.find((l: any) => !usedPg.has(l.id) && (l.google_event_id === c.ev.id || (l.aluno_id === c.aluno.id && near(new Date(l.starts_at), c.st))));
    if (hit) usedPg.add(hit.id); else soAgenda.push(c);
  }
  const soPg = pgs.filter((l: any) => !usedPg.has(l.id));
  await sql`delete from jair_os.pg_agenda_diff where status='aberta'`;
  for (const c of soAgenda) await sql`insert into jair_os.pg_agenda_diff(kind, aluno_id, aluno_nome, starts_at, ends_at, google_event_id, title) values('so_agenda', ${c.aluno.id}, ${c.aluno.nome}, ${c.st.toISOString()}, ${c.en.toISOString()}, ${c.ev.id}, ${c.ev.summary || null}) on conflict do nothing`;
  for (const l of soPg) await sql`insert into jair_os.pg_agenda_diff(kind, aluno_id, aluno_nome, starts_at, ends_at, aula_id, title) values('so_profgestor', ${l.aluno_id}, ${l.aluno_nome}, ${l.starts_at}, ${l.ends_at}, ${l.id}, ${l.title}) on conflict do nothing`;
  return await sql`select * from jair_os.pg_agenda_diff where status='aberta' order by starts_at`;
}
async function agendaMsg(days = 7) {
  const d = await agendaDiff(days);
  if (!d.length) return { text: `📅 Agenda e ProfGestor batem nos próximos ${days} dias. ✅`, markup: undefined, n: 0 };
  const a = d.filter((x: any) => x.kind === "so_agenda"), b = d.filter((x: any) => x.kind === "so_profgestor");
  const lines = [...(a.length ? ["Só no Google Agenda (falta no ProfGestor):", ...a.map((x: any) => `• ${dmw(x.starts_at)} ${hm(x.starts_at)} ${title(x.aluno_nome)}`)] : []),
    ...(b.length ? ["Só no ProfGestor (falta na agenda):", ...b.map((x: any) => `• ${dmw(x.starts_at)} ${hm(x.starts_at)} ${title(x.aluno_nome)}`)] : [])];
  const rows: B[][] = d.slice(0, 10).map((x: any) => x.kind === "so_agenda"
    ? [{ t: `➕ ProfGestor: ${title(x.aluno_nome).split(" ")[0]} ${dmw(x.starts_at).slice(0, 9)} ${hm(x.starts_at)}`, d: `ja:gc:${x.id}` }, { t: "Ignorar", d: `ja:gx:${x.id}` }]
    : [{ t: `📅 Agenda: ${title(x.aluno_nome).split(" ")[0]} ${dmw(x.starts_at).slice(0, 9)} ${hm(x.starts_at)}`, d: `ja:gp:${x.id}` }, { t: "Ignorar", d: `ja:gx:${x.id}` }]);
  return { text: `📅 Conferência Google Agenda × ProfGestor (${days} dias)\n${lines.join("\n")}\n\nToque para corrigir o lado que falta.`, markup: kb(rows), n: d.length };
}

// ---------- classificação ----------
async function capture(c: { chat: number; message_id: number; text: string }) {
  const t = String(c.text || "").trim(), p = plain(t);
  if (!t || t.length > 300) return { handled: false };
  const reply = (text: string, markup?: unknown) => tg("sendMessage", { chat_id: c.chat, text, reply_markup: markup, reply_parameters: c.message_id ? { message_id: c.message_id, allow_sending_without_reply: true } : undefined });
  if (/^\/aulas(@\w+)?$|^(minhas )?aulas( particulares)?( de)? ?(hoje)?$|^aulas? de hoje$/.test(p)) { const m = await listMsg("hoje"); await reply(m.text, m.markup); return { handled: true, kind: "aulas_hoje" }; }
  if (/^(as )?aulas( particulares)? (de |pra |para )?amanha\??$/.test(p)) { const m = await listMsg("amanha"); await reply(m.text, m.markup); return { handled: true, kind: "aulas_amanha" }; }
  if (/^\/semana(@\w+)?$|^aulas( particulares)? (da|desta|dessa) semana\??$|^agenda de aulas$/.test(p)) { const m = await listMsg("semana"); await reply(m.text, m.markup); const g = await agendaMsg(7).catch(() => null); if (g?.n) await reply(g.text, g.markup); return { handled: true, kind: "aulas_semana" }; }
  if (/^\/conferir(@\w+)?$|^conferir agenda$|^(conferencia|comparar) (da )?agenda$/.test(p)) { const g = await agendaMsg(14); await reply(g.text, g.markup); return { handled: true, kind: "agenda_diff" }; }
  if (/^\/(receber|cobrar)(@\w+)?$|^(quem (me )?(esta )?deve(ndo)?|a receber|quanto tenho a receber|cobrancas?|pendencias de pagamento|quem falta pagar)\??$/.test(p)) { const m = await receivableMsg(); await reply(m.text, m.markup); return { handled: true, kind: "receber" }; }
  const list = await alunos();
  const forma = /\bdinheiro|especie|em maos\b/.test(p) ? "dinheiro" : /\bcartao|credito|debito\b/.test(p) ? "cartao" : "pix";
  const val = (s?: string) => s ? Number(s.replace(/\./g, "").replace(",", ".")) : null;
  // pagamento
  let m = p.match(/^(?:a |o )?(?:mae |pai |responsavel )?(?:d[aoe] )?(.+?) (?:me )?(?:pagou|pagaram|mandou|transferiu|acertou|fez o pix|quitou)(?: o pix| tudo| de| a| as aulas)?(?: r\$)?\s*(\d+(?:[.,]\d{1,2})?)?/);
  if (!m) { const x = p.match(/^(?:recebi|caiu|entrou)(?: o)?(?: pix)?(?: r\$)?\s*(\d+(?:[.,]\d{1,2})?)?(?: reais)?(?: d[aoe]| da mae d[aoe]| do pai d[aoe])\s+(.+?)(?:\s+(?:no|via|em|pelo)\s+\S+)?$/); if (x) m = [x[0], x[2], x[1]] as any; }
  if (!m) { const x = p.match(/^(?:pix|pagamento)(?: d[aoe])\s+(.+?)\s+(\d+(?:[.,]\d{1,2})?)/); if (x) m = x; }
  if (m) {
    const aluno = findAluno(list, m[1].replace(/\b(no|via|em) (pix|dinheiro|cartao)\b/g, "").trim());
    if (aluno) { const r = await pay(aluno, val(m[2]), forma); await reply(r.text, r.ok ? kb([[{ t: "↩️ Desfazer", d: `ja:undo:${r.id}` }, { t: "💵 A receber", d: "ja:rec" }]]) : undefined); return { handled: true, kind: "pagamento" }; }
  }
  // falta / aula dada
  const faltou = /\b(faltou|nao veio|nao apareceu)\b/.test(p), dada = /\b(dei aula|aula d[oa] .+ (foi )?(dada|feita|realizada)|terminei a aula)\b/.test(p), desm = /\b(desmarcou|cancelou)\b/.test(p);
  if ((faltou || dada || desm) && p.split(" ").length <= 10) {
    const aluno = alunoIn(list, p);
    if (aluno) {
      const [l] = await sql`select * from jair_os.pg_aulas where not deleted and aluno_id=${aluno.id} and status_aula='agendada' and starts_at < now() + interval '12 hours'
        and starts_at > now() - interval '7 days' order by abs(extract(epoch from (starts_at - now()))) limit 1`;
      if (l) {
        const st = faltou ? "faltou" : desm ? "cancelada" : "realizada";
        await setAula(l.id, { statusAula: st });
        await reply(`${ICON[st]} ${title(aluno.nome)} · ${dmw(l.starts_at)} ${hm(l.starts_at)} → ${st}${st !== "cancelada" ? ` · ${brl(l.valor)} a receber` : ""}\nGravado no ProfGestor.`,
          kb([[{ t: "↩️ Desfazer", d: `ja:ag:${l.id}` }, ...(st !== "cancelada" ? [{ t: "💵 Já pagou (pix)", d: `ja:pg:${l.id}:pix` }] : [])]]));
        return { handled: true, kind: "status_aula" };
      }
    }
  }
  // nova aula: "aula com Daniel sexta 17h", "marcar aula Fred amanhã 20h"
  m = p.match(/^(?:marcar |agendar |nova |remarcar )?aula (?:com |do |da |de |pro |pra |para )?(.+?) (hoje|amanha|depois de amanha|segunda|terca|quarta|quinta|sexta|sabado|domingo|dia \d{1,2}|\d{1,2}\/\d{1,2}).*$/);
  if (m) {
    const aluno = findAluno(list, m[1]); const st = parseWhen(p);
    if (aluno && st) {
      const [last] = await sql`select valor, ends_at - starts_at dur, modalidade, local, title from jair_os.pg_aulas where not deleted and aluno_id=${aluno.id} and status_aula <> 'cancelada' order by starts_at desc limit 1`;
      const durMin = (() => { const d = p.match(/\b(\d)h(\d{2})? de aula\b|\bpor (\d)h(\d{2})?\b|\b(\d) aulas\b/); if (d) return d[5] ? Number(d[5]) * 60 : (Number(d[1] ?? d[3]) * 60 + Number(d[2] ?? d[4] ?? 0)); return last?.dur ? Math.round(Number(String(last.dur).split(":")[0]) * 60 + Number(String(last.dur).split(":")[1] || 0)) || 60 : 60; })();
      const en = new Date(st.getTime() + durMin * 60_000);
      const clash = await sql`select aluno_nome, starts_at from jair_os.pg_aulas where not deleted and coalesce(status_aula,'agendada') not in ('cancelada','remarcada') and starts_at < ${en.toISOString()} and ends_at > ${st.toISOString()} limit 1`;
      if (clash.length) { await reply(`⚠️ Conflito: já existe aula de ${title(clash[0].aluno_nome)} às ${hm(clash[0].starts_at)} nesse horário. Nada foi criado.`); return { handled: true, kind: "aula_conflito" }; }
      const r = await pg("create_aula", { aula: { alunoId: aluno.id, alunoNome: aluno.nome, title: last?.title || aluno.nome, start: localIso(st), end: localIso(en), valor: Number(last?.valor || 0), modalidade: last?.modalidade || "online", local: last?.local || "" } });
      await reply(`🗓️ Aula marcada no ProfGestor\n${title(aluno.nome)} · ${dmw(st)} ${hm(st)}–${hm(en)} · ${brl(Number(last?.valor || 0))}`, kb([[{ t: "↩️ Desfazer", d: `ja:del:${r.aula.id}` }, { t: "📒 ProfGestor", u: PANEL }]]));
      return { handled: true, kind: "aula_nova" };
    }
  }
  // central: dia, agenda, contas, eventos, revisão, diagnóstico
  const cr = await central.capture(c);
  if (cr.handled) return cr;
  return { handled: false };
}

// ---------- botões ----------
async function callback(cq: any) {
  if (await central.callback(cq)) return;
  const data = String(cq.data || ""), [, act, id, extra] = data.split(":");
  const chat = Number(cq.message?.chat?.id), mid = Number(cq.message?.message_id);
  const answer = (text?: string) => tg("answerCallbackQuery", { callback_query_id: cq.id, text }).catch(() => {});
  const edit = (text: string, markup?: unknown) => tg("editMessageText", { chat_id: chat, message_id: mid, text, reply_markup: markup }).catch(() => {});
  const orig = String(cq.message?.text || "");
  const mark = async (st: string, extraPatch: any = {}) => {
    await setAula(id, { statusAula: st, ...extraPatch });
    await sql`update jair_os.pg_checkins set answer=${st}, answered_at=now() where aula_id=${id}`;
  };
  if (act === "ok") { await mark("realizada"); await edit(`${orig.split("\n")[0].replace(/Como foi\?.*/, "")}\n✅ Realizada · fica a receber.`, kb([[{ t: "💵 Já pagou (pix)", d: `ja:pg:${id}:pix` }, { t: "💵 Dinheiro", d: `ja:pg:${id}:dinheiro` }], [{ t: "↩️ Desfazer", d: `ja:ag:${id}` }]])); return answer("✅ Realizada"); }
  if (act === "pg") { await mark("realizada", { status: "pago", forma: extra || "pix", pagoEm: localIso(new Date()) }); await edit(`${orig.split("\n")[0]}\n✅ Realizada e paga (${extra || "pix"}) · entrou nas finanças.`, kb([[{ t: "↩️ Desfazer", d: `ja:ag:${id}` }]])); return answer("💵 Pago"); }
  if (act === "ft") { await mark("faltou"); await edit(`${orig.split("\n")[0]}\n🙋 Faltou (cobrada).`, kb([[{ t: "🚫 Não cobrar (cancelar)", d: `ja:cx:${id}` }, { t: "↩️ Desfazer", d: `ja:ag:${id}` }]])); return answer("🙋 Faltou"); }
  if (act === "cx") { await mark("cancelada"); await edit(`${orig.split("\n")[0]}\n🚫 Desmarcada/cancelada (não cobra).`, kb([[{ t: "↩️ Desfazer", d: `ja:ag:${id}` }]])); return answer("🚫 Cancelada"); }
  if (act === "rm") { await mark("remarcada"); await edit(`${orig.split("\n")[0]}\n🔁 Remarcada. Para marcar o novo horário escreva: "aula com <aluno> sexta 17h".`); return answer("🔁 Remarcada"); }
  if (act === "ag") {
    const [l] = await sql`select status from jair_os.pg_aulas where id=${id}`;
    await setAula(id, { statusAula: "agendada", ...(l?.status === "pago" ? { status: "pendente", forma: "-", pagoEm: "" } : {}) });
    await sql`update jair_os.pg_checkins set answer=null, answered_at=null where aula_id=${id}`;
    await edit(`${orig.split("\n")[0]}\n↩️ Desfeito (voltou para agendada).`, kb([[{ t: "✅ Realizada", d: `ja:ok:${id}` }, { t: "🙋 Faltou", d: `ja:ft:${id}` }], [{ t: "🚫 Desmarcou", d: `ja:cx:${id}` }, { t: "🔁 Remarcou", d: `ja:rm:${id}` }]]));
    return answer("Desfeito");
  }
  if (act === "rec") { const m = await receivableMsg(); await tg("sendMessage", { chat_id: chat, text: m.text, reply_markup: m.markup }); return answer(); }
  if (act === "pay") {
    const list = await alunos(); const a = list.find((x) => x.id === id); if (!a) return answer("Aluno não encontrado");
    const r = await pay(a, null, "pix"); await tg("sendMessage", { chat_id: chat, text: r.text, reply_markup: r.ok ? kb([[{ t: "↩️ Desfazer", d: `ja:undo:${r.id}` }]]) : undefined }); return answer(r.ok ? "💵 Registrado" : "Nada pendente");
  }
  if (act === "undo") {
    const [p] = await sql`select * from jair_os.pg_payments where id=${id}::uuid and undone_at is null`; if (!p) return answer("Já desfeito");
    for (const prev of p.previous || []) await setAula(prev.id, { status: "pendente", forma: prev.forma || "-", pagoEm: "" });
    await sql`update jair_os.pg_payments set undone_at=now() where id=${id}::uuid`;
    await edit(`↩️ Pagamento desfeito — ${title(p.aluno_nome)} (${(p.aula_ids || []).length} aula(s) voltaram a pendente).`); return answer("Desfeito");
  }
  if (act === "del") { await pg("delete_aula", { id }); await edit("↩️ Aula desmarcada (removida do ProfGestor)."); return answer("Removida"); }
  if (act === "gc" || act === "gp" || act === "gx") {
    const [x] = await sql`select * from jair_os.pg_agenda_diff where id=${Number(id)} and status='aberta'`; if (!x) return answer("Já resolvido");
    if (act === "gx") { await sql`update jair_os.pg_agenda_diff set status='ignorada' where id=${x.id}`; return answer("Ignorado"); }
    if (act === "gc") {
      const [last] = await sql`select valor, modalidade, local, title from jair_os.pg_aulas where not deleted and aluno_id=${x.aluno_id} and status_aula <> 'cancelada' order by starts_at desc limit 1`;
      const r = await pg("create_aula", { aula: { alunoId: x.aluno_id, alunoNome: x.aluno_nome, title: last?.title || x.aluno_nome, start: localIso(new Date(x.starts_at)), end: localIso(new Date(x.ends_at)), valor: Number(last?.valor || 0), modalidade: last?.modalidade || "online", local: last?.local || "" } });
      await setAula(r.aula.id, { googleCalendarEventId: x.google_event_id, googleCalendarSyncStatus: "vinculada_jair_os" }).catch(() => {});
      await sql`update jair_os.pg_agenda_diff set status='resolvida' where id=${x.id}`;
      await tg("sendMessage", { chat_id: chat, text: `➕ Lançada no ProfGestor: ${title(x.aluno_nome)} · ${dmw(x.starts_at)} ${hm(x.starts_at)} · ${brl(Number(last?.valor || 0))}`, reply_markup: kb([[{ t: "↩️ Desfazer", d: `ja:del:${r.aula.id}` }]]) });
      return answer("➕ Lançada");
    }
    const ev = await gcal(`/events?sendUpdates=none`, { method: "POST", body: JSON.stringify({ summary: `Aula particular — ${title(x.aluno_nome)}`, description: "Criado pelo Jair OS a partir do ProfGestor.",
      start: { dateTime: new Date(x.starts_at).toISOString(), timeZone: "America/Sao_Paulo" }, end: { dateTime: new Date(x.ends_at).toISOString(), timeZone: "America/Sao_Paulo" }, extendedProperties: { private: { profgestor_aula: x.aula_id } } }) });
    await setAula(x.aula_id, { googleCalendarEventId: ev.id, googleCalendarHtmlLink: ev.htmlLink || "", googleCalendarSyncStatus: "sincronizada_jair_os", googleCalendarSyncAt: localIso(new Date()) });
    await sql`update jair_os.pg_agenda_diff set status='resolvida' where id=${x.id}`;
    await tg("sendMessage", { chat_id: chat, text: `📅 Posta na agenda: ${title(x.aluno_nome)} · ${dmw(x.starts_at)} ${hm(x.starts_at)}`, reply_markup: ev.htmlLink ? kb([[{ t: "Abrir no Google Agenda", u: ev.htmlLink }]]) : undefined });
    return answer("📅 Na agenda");
  }
  return answer();
}

// ---------- check-in automático ao fim de cada aula ----------
const CHECKIN_KB = (id: string) => kb([[{ t: "✅ Realizada", d: `ja:ok:${id}` }, { t: "💵 Realizada e paga", d: `ja:pg:${id}:pix` }], [{ t: "🙋 Faltou", d: `ja:ft:${id}` }, { t: "🚫 Desmarcou", d: `ja:cx:${id}` }, { t: "🔁 Remarcou", d: `ja:rm:${id}` }]]);
const brHour = () => Number(new Date().toLocaleString("en-US", { timeZone: "America/Sao_Paulo", hour: "2-digit", hour12: false })) % 24;
async function checkins() {
  const [idn] = await sql`select telegram_chat_id from jair_os.telegram_identities where owner_id=${OWNER}::uuid and active order by telegram_chat_id limit 1`;
  if (!idn) return { sent: 0, nudged: 0 };
  // aulas que terminaram e nunca foram perguntadas (até 3 dias: cobre queda de cota do Firestore, deploy ou PC desligado)
  const ls = await sql`select a.* from jair_os.pg_aulas a where not a.deleted and a.status_aula='agendada' and a.ends_at <= now() and a.ends_at > now() - interval '3 days'
    and not exists (select 1 from jair_os.pg_checkins c where c.aula_id=a.id) order by a.starts_at limit 5`;
  let sent = 0;
  for (const l of ls) {
    const [ins] = await sql`insert into jair_os.pg_checkins(aula_id, chat_id) values(${l.id}, ${idn.telegram_chat_id}) on conflict do nothing returning aula_id`;
    if (!ins) continue;
    const late = new Date(l.ends_at).getTime() < Date.now() - 3 * 3600_000;
    const msg = await tg("sendMessage", { chat_id: Number(idn.telegram_chat_id), text: `🎓 ${title(l.aluno_nome)} · ${hm(l.starts_at)}–${hm(l.ends_at)} · ${brl(l.valor)}${late ? ` · ${dmw(l.starts_at)}` : ""}\nComo foi?`, reply_markup: CHECKIN_KB(l.id) });
    await sql`update jair_os.pg_checkins set message_id=${msg.message_id} where aula_id=${l.id}`;
    sent++;
  }
  // lembrete único (entre 8h e 21h de Brasília) das aulas perguntadas há mais de 4h e ainda sem resposta
  let nudged = 0;
  const h = brHour();
  if (h >= 8 && h < 21) {
    const pend = await sql`select a.* from jair_os.pg_checkins c join jair_os.pg_aulas a on a.id=c.aula_id
      where c.answer is null and c.nudged_at is null and c.asked_at < now() - interval '4 hours' and not a.deleted and a.status_aula='agendada' and a.ends_at > now() - interval '3 days'
      order by a.starts_at limit 3`;
    for (const l of pend) {
      const [up] = await sql`update jair_os.pg_checkins set nudged_at=now() where aula_id=${l.id} and answer is null and nudged_at is null returning aula_id`;
      if (!up) continue;
      const msg = await tg("sendMessage", { chat_id: Number(idn.telegram_chat_id), text: `⏰ Ainda sem resposta:\n🎓 ${title(l.aluno_nome)} · ${dmw(l.starts_at)} ${hm(l.starts_at)}–${hm(l.ends_at)} · ${brl(l.valor)}\nA aula foi realizada?`, reply_markup: CHECKIN_KB(l.id) });
      await sql`update jair_os.pg_checkins set message_id=${msg.message_id} where aula_id=${l.id}`;
      nudged++;
    }
  }
  return { sent, nudged };
}

Deno.serve(async (req) => {
  if (req.method === "GET") return out({ ok: true, service: "jair-os-aulas", version: VERSION });
  if (req.method !== "POST") return out({ error: "method_not_allowed" }, 405);
  const a = await req.json().catch(() => ({}));
  try {
    await auth(req);
    if (a.op === "capture") return out({ ok: true, ...(await capture({ chat: Number(a.chat), message_id: Number(a.message_id) || 0, text: String(a.text || "") })) });
    if (a.op === "callback") {
      try { await callback(a.callback_query || {}); return out({ ok: true }); }
      catch (e) {
        const m = e instanceof Error ? e.message : String(e);
        const text = /firestore_429/.test(m) ? "⚠️ O ProfGestor está sem cota do Firestore até 05:00 (Brasília). Nada foi gravado — toque de novo depois." : "⚠️ Não consegui gravar no ProfGestor. Nada foi alterado — tente de novo.";
        if (a.callback_query?.id) await tg("answerCallbackQuery", { callback_query_id: a.callback_query.id, text, show_alert: true }).catch(() => {});
        throw e;
      }
    }
    if (a.op === "checkins") return out({ ok: true, ...(await checkins()) });
    if (a.op === "agenda_daily") {
      const [idn] = await sql`select telegram_chat_id from jair_os.telegram_identities where owner_id=${OWNER}::uuid and active limit 1`;
      const g = await agendaMsg(7); if (g.n && idn) await tg("sendMessage", { chat_id: Number(idn.telegram_chat_id), text: g.text, reply_markup: g.markup });
      return out({ ok: true, divergencias: g.n });
    }
    if (a.op === "set_commands") {
      const cur: any[] = await tg("getMyCommands", {}); const add = [
        { command: "aulas", description: "Aulas particulares de hoje" }, { command: "semana", description: "Aulas dos próximos 7 dias + conferência da agenda" },
        { command: "receber", description: "Quem me deve (aulas dadas não pagas)" }, { command: "conferir", description: "Google Agenda × ProfGestor (14 dias)" },
        { command: "hoje", description: "Seu dia: agenda, aulas, tarefas e dinheiro" }, { command: "amanha", description: "O dia de amanhã" },
        { command: "agenda", description: "Próximos 7 dias (Google + aulas)" }, { command: "contas", description: "Contas a pagar e vencimentos" },
        { command: "revisar", description: "Limpar tarefas antigas em 2 minutos" }, { command: "check", description: "Diagnóstico completo do Jair OS" }];
      const names = new Set(add.map((x) => x.command)); const merged = [...cur.filter((x) => !names.has(x.command)), ...add];
      await tg("setMyCommands", { commands: merged }); return out({ ok: true, commands: merged.map((x) => x.command) });
    }
    if (a.op === "brief") return out({ ok: true, ...(await central.brief(a.mode === "evening" ? "evening" : "morning")) });
    if (a.op === "reminders") return out({ ok: true, ...(await central.reminders()) });
    if (a.op === "health") return out({ ...(await central.health({ deep: Boolean(a.deep), notify: a.notify !== false })) });
    if (a.op === "day_preview") return out({ ok: true, ...(await central.dayView(Number(a.offset || 0), a.mode === "morning" || a.mode === "evening" ? a.mode : "view")) });
    if (a.op === "central_selftest") return out(await runSelftest({ sql, centralCtx, plain }));
    if (a.op === "agenda_preview") { const d = await agendaDiff(Number(a.days || 7)); return out({ ok: true, d }); }
    if (a.op === "preview") return out({ ok: true, hoje: await listMsg("hoje"), receber: await receivableMsg() }); // não envia nada
    return out({ error: "operacao_desconhecida" }, 400);
  } catch (e) {
    console.error("jair-os-aulas", e);
    return out({ ok: false, error: e instanceof Error ? e.message : String(e) }, e instanceof HttpError ? e.status : 500);
  }
});
