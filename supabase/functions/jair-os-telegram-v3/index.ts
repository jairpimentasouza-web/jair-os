// ProfGestor (Firebase, projeto gestao-aulas-jair) <-> Jair OS.
// Lê e grava no Firestore como o proprietário (sessão Firebase guardada no cofre), respeitando as regras do app.
// Espelha alunos, aulas e despesas em jair_os.pg_* para o Telegram, agenda e finanças.
import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import postgres from "npm:postgres@3.4.5";

const VERSION = "1.2.1"; // slug reaproveitado: jair-os-telegram-v3 (aposentado) — limite de funções do plano
const API_KEY = "AIzaSyBA6M3uG6oqFmS8NEzoltlEqVwMnmXv13M"; // chave pública do app web (init.json)
const PROJECT = "gestao-aulas-jair";
const FS = `https://firestore.googleapis.com/v1/projects/${PROJECT}/databases/(default)/documents`;
const SECRET = "profgestor_firebase_refresh";
const INTERNAL = Deno.env.get("JAIR_OS_INTERNAL_CHANNEL_SECRET") || "";
const sql = postgres(Deno.env.get("SUPABASE_DB_URL")!, { prepare: false, max: 2, idle_timeout: 20, connect_timeout: 10 });
const out = (b: unknown, s = 200) => new Response(JSON.stringify(b), { status: s, headers: { "content-type": "application/json; charset=utf-8", "cache-control": "no-store" } });
class HttpError extends Error { constructor(public status: number, msg: string) { super(msg); } }

async function vault(name: string) { const [r] = await sql`select decrypted_secret v from vault.decrypted_secrets where name=${name} limit 1`; return r?.v ? String(r.v) : null; }
function eq(a: string, b: string) { if (a.length !== b.length) return false; let r = 0; for (let i = 0; i < a.length; i++) r |= a.charCodeAt(i) ^ b.charCodeAt(i); return r === 0; }
async function auth(req: Request) {
  const cron = req.headers.get("x-jair-os-cron-key") || "", internal = req.headers.get("x-jair-os-internal-secret") || "";
  if (internal && INTERNAL && eq(internal, INTERNAL)) return;
  const k = await vault("jair_os_assessor_cron_key");
  if (cron && k && eq(cron, k)) return;
  throw new HttpError(401, "nao_autorizado");
}

// ---------- sessão Firebase do proprietário ----------
let cached: { t: string; exp: number; uid: string } | null = null;
async function idToken() {
  if (cached && cached.exp > Date.now()) return cached;
  const rt = await vault(SECRET);
  if (!rt) throw new HttpError(503, "sessao_profgestor_ausente");
  const r = await fetch(`https://securetoken.googleapis.com/v1/token?key=${API_KEY}`, { method: "POST", headers: { "content-type": "application/x-www-form-urlencoded" }, body: new URLSearchParams({ grant_type: "refresh_token", refresh_token: rt }) });
  const j: any = await r.json().catch(() => ({}));
  if (!r.ok || !j.id_token) throw new HttpError(502, `sessao_profgestor_invalida: ${j?.error?.message || r.status}`);
  if (j.refresh_token && j.refresh_token !== rt) await sql`select jair_os.vault_put(${SECRET}, ${j.refresh_token})`;
  cached = { t: j.id_token, exp: Date.now() + (Number(j.expires_in || 3600) - 300) * 1000, uid: j.user_id };
  return cached;
}
async function fs(path: string, init: RequestInit = {}) {
  const { t } = await idToken();
  const r = await fetch(`${FS}${path}`, { ...init, headers: { Authorization: `Bearer ${t}`, "content-type": "application/json", ...(init.headers || {}) }, signal: AbortSignal.timeout(25_000) });
  const j: any = await r.json().catch(() => ({}));
  if (!r.ok) throw new HttpError(r.status === 403 ? 403 : 502, `firestore_${r.status}: ${j?.error?.message || ""}`.slice(0, 300));
  return j;
}

// ---------- conversão de valores do Firestore ----------
function dec(v: any): any {
  if (!v || typeof v !== "object") return v;
  if ("stringValue" in v) return v.stringValue;
  if ("integerValue" in v) return Number(v.integerValue);
  if ("doubleValue" in v) return Number(v.doubleValue);
  if ("booleanValue" in v) return v.booleanValue;
  if ("nullValue" in v) return null;
  if ("timestampValue" in v) return v.timestampValue;
  if ("referenceValue" in v) return v.referenceValue;
  if ("mapValue" in v) return Object.fromEntries(Object.entries(v.mapValue.fields || {}).map(([k, x]) => [k, dec(x)]));
  if ("arrayValue" in v) return (v.arrayValue.values || []).map(dec);
  return null;
}
function enc(v: any): any {
  if (v === null || v === undefined) return { nullValue: null };
  if (typeof v === "boolean") return { booleanValue: v };
  if (typeof v === "number") return Number.isInteger(v) ? { integerValue: String(v) } : { doubleValue: v };
  if (Array.isArray(v)) return { arrayValue: { values: v.map(enc) } };
  if (typeof v === "object") return { mapValue: { fields: Object.fromEntries(Object.entries(v).map(([k, x]) => [k, enc(x)])) } };
  return { stringValue: String(v) };
}
const docId = (name: string) => name.split("/").pop()!;
const fields = (d: any) => Object.fromEntries(Object.entries(d.fields || {}).map(([k, x]) => [k, dec(x)]));
// o app grava datas locais sem fuso ("2026-11-26T14:00:00"); são horário de Brasília
const brt = (s: any) => { const x = String(s || ""); if (!x) return null; return /[zZ]|[+-]\d\d:?\d\d$/.test(x) ? x : `${x.length === 16 ? x + ":00" : x}-03:00`; };
const localIso = (d: Date) => new Date(d.getTime() - 3 * 3600_000).toISOString().slice(0, 19);
const nowLocal = () => localIso(new Date());

async function listAll(col: string) {
  const docs: any[] = []; let page = "";
  do {
    const j = await fs(`/${col}?pageSize=300${page ? `&pageToken=${encodeURIComponent(page)}` : ""}`);
    docs.push(...(j.documents || []));
    page = j.nextPageToken || "";
  } while (page);
  return docs;
}

async function upsertAula(id: string, f: any) {
  await sql`insert into jair_os.pg_aulas(id, aluno_id, aluno_nome, title, starts_at, ends_at, valor, status, status_aula, forma, pago_em, modalidade, local, obs, google_event_id, raw, deleted, synced_at)
    values(${id}, ${f.alunoId || null}, ${f.alunoNome || null}, ${f.title || null}, ${brt(f.start)}::timestamptz, ${brt(f.end)}::timestamptz, ${f.valor == null ? null : Number(f.valor)},
      ${f.status || null}, ${f.statusAula || null}, ${f.forma || null}, ${brt(f.pagoEm)}::timestamptz, ${f.modalidade || null}, ${f.local || null}, ${f.obs || null}, ${f.googleCalendarEventId || null}, ${sql.json(f)}, false, now())
    on conflict (id) do update set aluno_id=excluded.aluno_id, aluno_nome=excluded.aluno_nome, title=excluded.title, starts_at=excluded.starts_at, ends_at=excluded.ends_at, valor=excluded.valor,
      status=excluded.status, status_aula=excluded.status_aula, forma=excluded.forma, pago_em=excluded.pago_em, modalidade=excluded.modalidade, local=excluded.local, obs=excluded.obs,
      google_event_id=excluded.google_event_id, raw=excluded.raw, deleted=false, synced_at=now()
    where pg_aulas.raw is distinct from excluded.raw or pg_aulas.deleted`;
}

async function upsertAluno(id: string, f: any) {
  await sql`insert into jair_os.pg_alunos(id, nome, materia, tel, raw, deleted, synced_at) values(${id}, ${String(f.nome || "").trim()}, ${f.materia || null}, ${f.tel || null}, ${sql.json(f)}, false, now())
    on conflict (id) do update set nome=excluded.nome, materia=excluded.materia, tel=excluded.tel, raw=excluded.raw, deleted=false, synced_at=now()
    where pg_alunos.raw is distinct from excluded.raw or pg_alunos.deleted`;
}
async function upsertDespesa(id: string, f: any) {
  const dt = String(f.data || "").slice(0, 10);
  await sql`insert into jair_os.pg_despesas(id, data, valor, tipo, descricao, raw, deleted, synced_at)
    values(${id}, ${/^\d{4}-\d{2}-\d{2}$/.test(dt) ? dt : null}::date, ${f.valor == null ? null : Number(f.valor)}, ${f.tipo || "saida"}, ${f.descricao || null}, ${sql.json(f)}, false, now())
    on conflict (id) do update set data=excluded.data, valor=excluded.valor, tipo=excluded.tipo, descricao=excluded.descricao, raw=excluded.raw, deleted=false, synced_at=now()
    where pg_despesas.raw is distinct from excluded.raw or pg_despesas.deleted`;
}
const UPSERT: Record<string, (id: string, f: any) => Promise<void>> = { alunos: upsertAluno, aulas: upsertAula, despesas: upsertDespesa };
const COLS = ["alunos", "aulas", "despesas"] as const;

// O plano gratuito do Firebase dá 50 mil leituras/dia. Reler as três coleções inteiras a cada 10 min
// (~430 docs × 144) estourava a cota toda madrugada e derrubava o próprio app (HTTP 429).
// Agora: a cada execução, só os documentos com updatedAt mais novo que a última sincronização bem-sucedida
// (1 leitura por consulta vazia); a cada 6 h, uma reconciliação completa, que também detecta exclusões.
const FULL_EVERY_MS = 6 * 3600_000;
const OVERLAP_MS = 20 * 60_000; // margem para relógio do aparelho e gravações concorrentes

async function changedSince(col: string, since: string) {
  const j = await fs(`:runQuery`, { method: "POST", body: JSON.stringify({ structuredQuery: {
    from: [{ collectionId: col }],
    where: { fieldFilter: { field: { fieldPath: "updatedAt" }, op: "GREATER_THAN", value: { stringValue: since } } },
  } }) });
  return (Array.isArray(j) ? j : []).map((r: any) => r.document).filter(Boolean);
}

async function fullSync() {
  const [alunos, aulas, despesas] = await Promise.all(COLS.map((c) => listAll(c)));
  const all: Record<string, any[]> = { alunos, aulas, despesas };
  for (const c of COLS) for (const d of all[c]) await UPSERT[c](docId(d.name), fields(d));
  const ids = (c: string) => all[c].map((d) => docId(d.name));
  const gd = await sql`update jair_os.pg_despesas set deleted=true where not deleted and not (id = any(${ids("despesas")}::text[])) returning id`;
  const ga = await sql`update jair_os.pg_alunos set deleted=true where not deleted and not (id = any(${ids("alunos")}::text[])) returning id`;
  const gl = await sql`update jair_os.pg_aulas set deleted=true where not deleted and not (id = any(${ids("aulas")}::text[])) returning id`;
  return { mode: "full", alunos: alunos.length, aulas: aulas.length, despesas: despesas.length, alunos_removidos: ga.length, aulas_removidas: gl.length, despesas_removidas: gd.length };
}

async function incrementalSync(sinceDate: Date) {
  const since = localIso(new Date(sinceDate.getTime() - OVERLAP_MS));
  const counts: Record<string, any> = { mode: "incremental", since };
  for (const c of COLS) {
    const docs = await changedSince(c, since);
    for (const d of docs) await UPSERT[c](docId(d.name), fields(d));
    counts[c] = docs.length;
  }
  return counts;
}

async function sync(forceFull = false) {
  const [last] = await sql`select
      (select max(started_at) from jair_os.pg_sync_runs where ok) as last_ok,
      (select max(started_at) from jair_os.pg_sync_runs where ok and coalesce(counts->>'mode','full')='full') as last_full`;
  const now = Date.now();
  const lastOk = last?.last_ok ? new Date(last.last_ok) : null;
  const lastFull = last?.last_full ? new Date(last.last_full) : null;
  const wantFull = forceFull || !lastOk || !lastFull || now - lastFull.getTime() > FULL_EVERY_MS || now - lastOk.getTime() > FULL_EVERY_MS;
  const [run] = await sql`insert into jair_os.pg_sync_runs default values returning id`;
  try {
    let counts: Record<string, any>;
    if (wantFull) counts = await fullSync();
    else {
      try { counts = await incrementalSync(lastOk!); }
      catch (e) {
        const msg = e instanceof Error ? e.message : String(e);
        if (/firestore_429/.test(msg)) throw e; // sem cota: não adianta tentar a leitura completa
        console.warn("profgestor-sync: incremental falhou, usando leitura completa", msg);
        counts = { ...(await fullSync()), fallback: msg.slice(0, 160) };
      }
    }
    await sql`update jair_os.pg_sync_runs set finished_at=now(), ok=true, counts=${sql.json(counts)} where id=${run.id}`;
    return { ok: true, ...counts };
  } catch (e) {
    await sql`update jair_os.pg_sync_runs set finished_at=now(), ok=false, error=${String(e instanceof Error ? e.message : e).slice(0, 500)}, counts=${sql.json({ mode: wantFull ? "full" : "incremental" })} where id=${run.id}`;
    throw e;
  }
}

// grava campos numa aula (somente campos permitidos) e atualiza o espelho
const ALLOWED = new Set(["statusAula", "status", "forma", "pagoEm", "start", "end", "obs", "presenca", "cobrancaFalta", "conteudo", "valor", "local", "modalidade", "googleCalendarEventId", "googleCalendarHtmlLink", "googleCalendarSyncStatus", "googleCalendarSyncAt"]);
async function patchAula(id: string, patch: Record<string, unknown>) {
  const keys = Object.keys(patch).filter((k) => ALLOWED.has(k));
  if (!keys.length) throw new HttpError(400, "nada_para_gravar");
  const body = { fields: Object.fromEntries([...keys.map((k) => [k, enc(patch[k])]), ["updatedAt", enc(nowLocal())]]) };
  const mask = [...keys, "updatedAt"].map((k) => `updateMask.fieldPaths=${encodeURIComponent(k)}`).join("&");
  const d = await fs(`/aulas/${encodeURIComponent(id)}?${mask}&currentDocument.exists=true`, { method: "PATCH", body: JSON.stringify(body) });
  await upsertAula(id, fields(d));
  await sql`insert into jair_os.audit_events(owner_id,event_type,severity,message,payload) values('3a5c613e-1627-45f4-93c7-bc9a626c870c'::uuid,'profgestor_write','info','Aula atualizada no ProfGestor pelo Jair OS',${sql.json({ aula_id: id, campos: keys })})`.catch(() => {});
  return fields(d);
}
async function createAula(f: any) {
  for (const k of ["alunoId", "alunoNome", "start", "end"]) if (!f[k]) throw new HttpError(400, `faltou_${k}`);
  const now = nowLocal();
  const data = { alunoId: f.alunoId, alunoNome: f.alunoNome, title: f.title || `${f.alunoNome}${f.materia ? ` (${f.materia})` : ""}`, start: f.start, end: f.end,
    valor: Number(f.valor || 0), status: "pendente", statusAula: "agendada", forma: "-", pagoEm: "", modalidade: f.modalidade || "online", local: f.local || "", obs: f.obs || "",
    organizationId: "org_jair", createdAt: now, updatedAt: now };
  const d = await fs(`/aulas`, { method: "POST", body: JSON.stringify({ fields: Object.fromEntries(Object.entries(data).map(([k, v]) => [k, enc(v)])) }) });
  const id = docId(d.name);
  await upsertAula(id, fields(d));
  return { id, ...fields(d) };
}
async function deleteAula(id: string) {
  await fs(`/aulas/${encodeURIComponent(id)}`, { method: "DELETE" });
  await sql`update jair_os.pg_aulas set deleted=true, synced_at=now() where id=${id}`;
  return { ok: true };
}

Deno.serve(async (req) => {
  if (req.method === "GET") return out({ ok: true, service: "profgestor-sync", version: VERSION, project: PROJECT });
  if (req.method !== "POST") return out({ error: "method_not_allowed" }, 405);
  const a = await req.json().catch(() => ({}));
  try {
    if (a.op === "store_refresh") {
      // entrega única do iMac: o valor nunca passa por logs nem pelo chat
      const [d] = await sql`update jair_os.secret_drops set used_at=now() where token=${String(a.drop || "")}::uuid and used_at is null and expires_at > now() returning secret_name`;
      if (!d || d.secret_name !== SECRET || !String(a.value || "").trim()) throw new HttpError(401, "entrega_invalida");
      await sql`select jair_os.vault_put(${SECRET}, ${String(a.value).trim()})`;
      cached = null;
      const t = await idToken();
      return out({ ok: true, stored: true, uid: t.uid });
    }
    await auth(req);
    switch (a.op) {
      case "sync": return out(await sync(a.full === true));
      case "patch_aula": return out({ ok: true, aula: await patchAula(String(a.id), a.patch || {}) });
      case "create_aula": return out({ ok: true, aula: await createAula(a.aula || {}) });
      case "delete_aula": return out(await deleteAula(String(a.id)));
      case "pay_aulas": {
        // chamado pelo gatilho das finanças: receita de aula lançada fora do ProfGestor quita as aulas lá
        const ids: string[] = Array.isArray(a.ids) ? a.ids.map(String).slice(0, 20) : [];
        const forma = ["pix", "dinheiro", "cartao"].includes(a.forma) ? a.forma : "pix", pagoEm = String(a.pagoEm || nowLocal()).slice(0, 19);
        const done: string[] = [];
        for (const id of ids) {
          const [l] = await sql`select status, status_aula from jair_os.pg_aulas where id=${id}`;
          if (!l || l.status === "pago") continue;
          await patchAula(id, { status: "pago", forma, pagoEm, ...(l.status_aula === "agendada" ? { statusAula: "realizada" } : {}) });
          done.push(id);
        }
        return out({ ok: true, pagas: done });
      }
      case "whoami": { const t = await idToken(); return out({ ok: true, uid: t.uid }); }
      default: return out({ error: "operacao_desconhecida" }, 400);
    }
  } catch (e) {
    const status = e instanceof HttpError ? e.status : 500;
    console.error("profgestor-sync", e);
    // só mensagens controladas (HttpError) voltam ao cliente; o resto fica no log
    return out({ ok: false, error: e instanceof HttpError ? e.message : "erro_interno" }, status);
  }
});
