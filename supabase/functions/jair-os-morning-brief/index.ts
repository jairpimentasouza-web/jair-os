// Jair OS — Resumo da manhã no Telegram (7h, America/Sao_Paulo).
// Publicada no slug jair-os-telegram-v8-smoketest (era um stub travado) — limite de funções do plano.
// Monta o dia pela Central (jair-os-telegram-v4, op day_preview "morning": agenda, aulas, tarefas, dinheiro)
// e acrescenta e-mails importantes do Gmail e o Google Classroom (CEJA/pessoal e Legacy Barra).
// Só leitura no Google. Envia uma vez por dia (chave morning:AAAA-MM-DD em jair_os.central_sent).
// ops: send (cron) · preview (não envia; devolve {text, markup}) · scopes (nomes das permissões Google, nunca tokens)
import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import postgres from "npm:postgres@3.4.5";

const GCID = Deno.env.get("GOOGLE_CLIENT_ID") || "", GCSEC = Deno.env.get("GOOGLE_CLIENT_SECRET") || "";
const BOT = Deno.env.get("TELEGRAM_BOT_TOKEN") || "";
const INTERNAL = Deno.env.get("JAIR_OS_INTERNAL_CHANNEL_SECRET") || "";
const BASE = Deno.env.get("SUPABASE_URL") || "";
const OWNER = "3a5c613e-1627-45f4-93c7-bc9a626c870c";
const sql = postgres(Deno.env.get("SUPABASE_DB_URL")!, { prepare: false, max: 1, idle_timeout: 20, connect_timeout: 10 });
const out = (b: unknown, s = 200) => new Response(JSON.stringify(b), { status: s, headers: { "content-type": "application/json; charset=utf-8" } });
const short = (s: string, n = 38) => { const x = String(s || "").replace(/\s+/g, " ").trim(); return x.length > n ? x.slice(0, n - 1) + "…" : x; };
const brDate = (offsetDays = 0) => new Date(Date.now() - 3 * 3600_000 + offsetDays * 86400_000).toISOString().slice(0, 10);

async function vault(name: string) { const [r] = await sql`select decrypted_secret v from vault.decrypted_secrets where name=${name} limit 1`; return r?.v ? String(r.v) : null; }
function eq(a: string, b: string) { if (a.length !== b.length) return false; let r = 0; for (let i = 0; i < a.length; i++) r |= a.charCodeAt(i) ^ b.charCodeAt(i); return r === 0; }
async function auth(req: Request) {
  const internal = req.headers.get("x-jair-os-internal-secret") || "", cron = req.headers.get("x-jair-os-cron-key") || "";
  if (internal && INTERNAL && eq(internal, INTERNAL)) return;
  const k = await vault("jair_os_assessor_cron_key"); if (cron && k && eq(cron, k)) return;
  throw Object.assign(new Error("nao_autorizado"), { status: 401 });
}
async function tg(method: string, payload: unknown) {
  const r = await fetch(`https://api.telegram.org/bot${BOT}/${method}`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(payload), signal: AbortSignal.timeout(15_000) });
  const x = await r.json().catch(() => ({})); if (!r.ok || x?.ok === false) throw new Error(x?.description || `telegram_${r.status}`); return x.result;
}

// ---------- Google (conta pessoal = Agenda/Gmail/Classroom CEJA; conta legacy = Classroom Legacy Barra) ----------
type Acct = "pessoal" | "legacy";
const gtoks: Record<string, { t: string; exp: number; scope: string }> = {};
async function gtoken(acct: Acct) {
  const k = gtoks[acct]; if (k && k.exp > Date.now()) return k;
  const rt = await vault(acct === "legacy" ? `jair_os_google_legacy_refresh_${OWNER}` : `jair_os_google_refresh_${OWNER}`); if (!rt || !GCID) throw new Error("google_nao_conectado");
  const r = await fetch("https://oauth2.googleapis.com/token", { method: "POST", headers: { "content-type": "application/x-www-form-urlencoded" }, body: new URLSearchParams({ client_id: GCID, client_secret: GCSEC, refresh_token: rt, grant_type: "refresh_token" }) });
  const j: any = await r.json().catch(() => ({})); if (!r.ok || !j.access_token) throw new Error(j?.error_description || j?.error || "google_refresh_falhou");
  return (gtoks[acct] = { t: j.access_token, exp: Date.now() + 50 * 60_000, scope: String(j.scope || "") });
}
async function gget(url: string, acct: Acct = "pessoal") {
  const r = await fetch(url, { headers: { Authorization: `Bearer ${(await gtoken(acct)).t}` }, signal: AbortSignal.timeout(15_000) });
  const j: any = await r.json().catch(() => ({})); if (!r.ok) throw new Error(j?.error?.status || j?.error?.message || `google_${r.status}`); return j;
}
const timed = <T,>(p: Promise<T>, ms = 25_000) => Promise.race([p, new Promise<T>((_, rej) => setTimeout(() => rej(new Error("tempo_esgotado")), ms))]);
const EXPIRED = /expired|revoked|invalid_grant/i;
const why = (e: unknown) => { const m = e instanceof Error ? e.message : String(e); return EXPIRED.test(m) ? "conexão com o Google expirou" : /PERMISSION_DENIED|insufficient|scope/i.test(m) ? "falta permissão — reconecte o Google com Gmail/Classroom" : /nao_conectado/i.test(m) ? "conta não conectada" : short(m, 60); };

// Link de reconexão da conta pessoal (mesmo fluxo da jair-os-google-oauth, callback dela; uso único, vale até as 23h59).
const REDIRECT = `${BASE}/functions/v1/jair-os-google-oauth/callback`;
const SCOPES = ["openid", "email", "profile", "calendar.readonly", "calendar.events", "drive.readonly", "drive.file", "gmail.readonly", "gmail.send", "classroom.courses.readonly", "classroom.coursework.students", "classroom.courseworkmaterials", "classroom.topics.readonly"].map((x) => x.includes(".") ? `https://www.googleapis.com/auth/${x}` : x);
async function sha(s: string) { const b = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(s)); return [...new Uint8Array(b)].map((x) => x.toString(16).padStart(2, "0")).join(""); }
async function reconnectUrl() {
  const b = new Uint8Array(32); crypto.getRandomValues(b);
  const state = btoa(String.fromCharCode(...b)).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/g, "");
  const until = new Date(`${brDate(0)}T23:59:00-03:00`);
  await sql`insert into jair_os.google_oauth_states(owner_id,state_hash,redirect_after,expires_at,metadata) values(${OWNER}::uuid,${await sha(state)},'classroom',${until.toISOString()},${sql.json({ source: "morning_brief", workspace: true, requires_classroom: true, purpose: "google_oauth" })})`;
  const q = new URLSearchParams({ client_id: GCID, redirect_uri: REDIRECT, response_type: "code", scope: SCOPES.join(" "), access_type: "offline", prompt: "consent", include_granted_scopes: "true", state });
  return `https://accounts.google.com/o/oauth2/v2/auth?${q}`;
}

async function emails() {
  const G = "https://gmail.googleapis.com/gmail/v1/users/me";
  const q = "in:inbox is:unread newer_than:2d (is:important OR is:starred) -category:promotions -category:social -category:updates -category:forums";
  const l = await gget(`${G}/messages?maxResults=6&q=${encodeURIComponent(q)}`);
  const ids: string[] = (l.messages || []).map((m: any) => m.id);
  const ms = await Promise.all(ids.slice(0, 5).map((id) => gget(`${G}/messages/${id}?format=metadata&metadataHeaders=From&metadataHeaders=Subject`)));
  const h = (m: any, n: string) => String((m.payload?.headers || []).find((x: any) => x.name === n)?.value || "");
  // nome de exibição antes do "<endereço>"; texto puro no Telegram (sem parse_mode)
  const from = (f: string) => { const i = f.indexOf("<"); const n = (i > 0 ? f.slice(0, i) : f).split('"').join("").trim(); return short(n || f, 24); };
  return { n: Math.max(Number(l.resultSizeEstimate || 0), ids.length), list: ms.map((m) => `• ${from(h(m, "From"))} — ${short(h(m, "Subject") || "(sem assunto)", 52)}`) };
}
async function classroom(acct: Acct) {
  const C = "https://classroom.googleapis.com/v1";
  const cs = ((await gget(`${C}/courses?teacherId=me&courseStates=ACTIVE&pageSize=30`, acct)).courses || []) as any[];
  const today = brDate(0), tomorrow = brDate(1);
  const due: string[] = [], toGrade: string[] = [];
  await Promise.all(cs.slice(0, 15).map(async (k) => {
    const nm = short(k.section ? `${k.name} ${k.section}` : k.name, 22);
    const [cw, sub] = await Promise.allSettled([
      gget(`${C}/courses/${k.id}/courseWork?courseWorkStates=PUBLISHED&orderBy=updateTime%20desc&pageSize=15`, acct),
      gget(`${C}/courses/${k.id}/courseWork/-/studentSubmissions?states=TURNED_IN&pageSize=100`, acct)]);
    if (cw.status === "fulfilled") for (const w of cw.value.courseWork || []) {
      if (!w.dueDate) continue;
      const d = `${w.dueDate.year}-${String(w.dueDate.month).padStart(2, "0")}-${String(w.dueDate.day).padStart(2, "0")}`;
      if (d === today || d === tomorrow) due.push(`• ${nm}: ${short(w.title, 40)} (${d === today ? "vence hoje" : "vence amanhã"})`);
    }
    if (sub.status === "fulfilled") { const n = (sub.value.studentSubmissions || []).length; if (n) toGrade.push(`${nm} ${n}${sub.value.nextPageToken ? "+" : ""}`); }
  }));
  return { turmas: cs.length, due, toGrade };
}
async function extras(): Promise<string[]> {
  const o: string[] = [];
  const [em, cp, cl] = await Promise.allSettled([timed(emails()), timed(classroom("pessoal")), timed(classroom("legacy"))]);
  o.push(`\n📧 E-mails importantes`);
  if (em.status === "rejected") o.push(`(Gmail indisponível: ${why(em.reason)})`);
  else if (!em.value.list.length) o.push("Nada importante não lido. 📭");
  else { o.push(...em.value.list); if (em.value.n > em.value.list.length) o.push(`…e mais ${em.value.n - em.value.list.length} no Gmail`); }
  const lines: string[] = [];
  for (const [lab, r] of [["CEJA/pessoal", cp], ["Legacy", cl]] as const) {
    if (r.status === "rejected") { lines.push(`(${lab}: ${why(r.reason)})`); continue; }
    lines.push(...r.value.due);
    if (r.value.toGrade.length) lines.push(`📥 ${lab} — entregas para corrigir: ${r.value.toGrade.slice(0, 5).join(" · ")}`);
  }
  o.push(`\n🏫 Classroom`);
  o.push(...(lines.length ? lines : ["Nada vencendo hoje/amanhã e nenhuma entrega esperando correção. ✅"]));
  return o;
}

// ---------- montagem e envio ----------
async function central(): Promise<{ text: string; markup?: unknown }> {
  const r = await fetch(`${BASE}/functions/v1/jair-os-telegram-v4`, { method: "POST", headers: { "content-type": "application/json", "x-jair-os-internal-secret": INTERNAL }, body: JSON.stringify({ op: "day_preview", offset: 0, mode: "morning" }), signal: AbortSignal.timeout(60_000) });
  const j: any = await r.json().catch(() => ({})); if (!r.ok || !j.text) throw new Error(j?.error || `central_${r.status}`); return { text: String(j.text), markup: j.markup };
}
async function build(sendMode = false) {
  const [c, x] = await Promise.all([central().catch((e) => ({ text: `☀️ Bom dia!\n(Central indisponível: ${short(String(e?.message || e), 60)})`, markup: undefined })), extras()]);
  // a Central já fecha com o aviso de conferência (📌 …); e-mails e Classroom entram logo depois de Dinheiro
  let text = c.text; const add = x.join("\n");
  const pin = text.lastIndexOf("\n\n📌 ");
  text = pin > 0 ? `${text.slice(0, pin)}\n${add}${text.slice(pin)}` : `${text}\n${add}`;
  let markup: any = c.markup;
  const dead = await gtoken("pessoal").then(() => false, (e) => EXPIRED.test(String(e?.message || e)));
  if (dead) {
    text += "\n\n🔑 A conexão com o Google (Agenda, Gmail e Classroom do CEJA) expirou. Toque em Reconectar, entre com a conta pessoal e aceite; amanhã o resumo já vem completo.";
    if (sendMode) { try { const u = await reconnectUrl(); markup = { inline_keyboard: [[{ text: "🔑 Reconectar Google", url: u }], ...((markup?.inline_keyboard) || [])] }; } catch (e) { console.error("reconnect", e); } }
  }
  if (text.length > 4000) text = text.slice(0, 3990) + "…";
  return { text, markup };
}
async function send(force = false) {
  const key = `morning:${brDate(0)}`;
  if (force) await sql`delete from jair_os.central_sent where key=${key}`;
  const [ins] = await sql`insert into jair_os.central_sent(key) values(${key}) on conflict do nothing returning key`;
  if (!ins) return { sent: false, reason: "ja_enviado" };
  try {
    const [i] = await sql`select telegram_chat_id from jair_os.telegram_identities where owner_id=${OWNER}::uuid and active order by telegram_chat_id limit 1`;
    if (!i) throw new Error("sem_chat");
    const m = await build(true);
    await tg("sendMessage", { chat_id: Number(i.telegram_chat_id), text: m.text, reply_markup: m.markup, link_preview_options: { is_disabled: true } });
    await sql`update jair_os.central_sent set payload=${sql.json({ ok: true, via: "jair-os-morning-brief" })} where key=${key}`;
    return { sent: true };
  } catch (e) {
    await sql`delete from jair_os.central_sent where key=${key}`; // deixa tentar de novo
    throw e;
  }
}

Deno.serve(async (req) => {
  if (req.method === "GET") return out({ ok: true, service: "jair-os-morning-brief", version: "1.0.0" });
  const a = await req.json().catch(() => ({}));
  try {
    await auth(req);
    if (a.op === "send") return out({ ok: true, ...(await send(a.force === true)) });
    if (a.op === "preview") return out({ ok: true, ...(await build(a.link === true)) });
    if (a.op === "scopes") {
      const res: Record<string, unknown> = {};
      for (const k of ["pessoal", "legacy"] as const) { try { res[k] = (await gtoken(k)).scope.split(" ").map((x) => x.replace("https://www.googleapis.com/auth/", "")); } catch (e) { res[k] = { erro: e instanceof Error ? e.message : String(e) }; } }
      return out({ ok: true, scopes: res });
    }
    return out({ error: "operacao_desconhecida" }, 400);
  } catch (e) {
    console.error("morning-brief", e);
    const st = Number((e as any)?.status) || 500;
    return out({ ok: false, error: st === 401 ? "nao_autorizado" : "falha_interna" }, st); // detalhes só no log
  }
});
