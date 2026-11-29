// Jair OS — Central: o dia inteiro num lugar só (Google Agenda + aulas do ProfGestor + escola + tarefas + dinheiro),
// briefing da manhã e fechamento da noite, lembretes de tarefas na hora, eventos e contas a pagar escritos no chat,
// revisão do backlog e autodiagnóstico. Determinístico, sem IA e sem custo por mensagem.

type Btn = { t: string; d?: string; u?: string; w?: string };
type Aluno = { id: string; nome: string };
export type Ctx = {
  sql: any;
  tg: (method: string, payload: unknown) => Promise<any>;
  gapi: (path: string, init?: RequestInit) => Promise<any>;
  gtoken: () => Promise<string>;
  owner: string; panel: string; appUrl: string; base: string; bot: string;
  plain: (s: string) => string; brl: (n: number) => string; title: (s: string) => string;
  matcher: () => Promise<(t: string) => Aluno | null>;
  vault: (name: string) => Promise<string | null>;
};

const DAY = 86400_000;
export const kbd = (rows: Btn[][]) => ({
  inline_keyboard: rows.filter((r) => r.length).map((r) => r.map((b) => b.u ? { text: b.t, url: b.u } : b.w ? { text: b.t, web_app: { url: b.w } } : { text: b.t, callback_data: b.d })),
});
const TZ = "America/Sao_Paulo";
export const hm = (d: any) => new Date(d).toLocaleTimeString("pt-BR", { timeZone: TZ, hour: "2-digit", minute: "2-digit" });
const dm = (d: any) => new Date(d).toLocaleDateString("pt-BR", { timeZone: TZ, day: "2-digit", month: "2-digit" });
const dlong = (d: any) => new Date(d).toLocaleDateString("pt-BR", { timeZone: TZ, weekday: "long", day: "2-digit", month: "2-digit" });
const short = (s: string, n = 38) => { const x = String(s || "").replace(/\s+/g, " ").trim(); return x.length > n ? x.slice(0, n - 1) + "…" : x; };
const cap = (s: string) => s ? s.charAt(0).toUpperCase() + s.slice(1) : s;
// datas no fuso de Brasília (UTC−3 fixo desde 2019)
export function dayStart(offset = 0, now = Date.now()): Date {
  const d = new Date(now - 3 * 3600_000);
  return new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate()) + offset * DAY + 3 * 3600_000);
}
export const brDate = (d: Date) => new Date(d.getTime() - 3 * 3600_000).toISOString().slice(0, 10);
const atBR = (day: Date, h: number, m = 0) => new Date(day.getTime() + h * 3600_000 + m * 60_000); // day = dayStart(...)
const localIso = (d: Date) => new Date(d.getTime() - 3 * 3600_000).toISOString().slice(0, 19) + "-03:00";

const OPEN = ["inbox", "planned", "in_progress", "waiting"];
// tarefas criadas por rotinas automáticas (não pelo Jair) ficam fora do "seu dia"
export const SYSTEM_SRC = "^(event_engine|iros|marketplace|product_setup|web_research|dependency|connector|cloud_migration|chatgpt_irospreflight|chatgpt_configured_draft|goal|project)";
const SCHOOL = /\b(legacy|mater|ceja|t?2[123]01|colegio|escola|conselho de classe|coordenacao|planejamento|simulado|reuniao pedagogica)\b/;
const WEEK: Record<string, number> = { domingo: 0, segunda: 1, terca: 2, quarta: 3, quinta: 4, sexta: 5, sabado: 6 };

// ---------------- interpretação (pura, testável) ----------------
export function parseDate(p: string, now = Date.now()): Date | null {
  const base = dayStart(0, now);
  if (/\bdepois de amanha\b/.test(p)) return new Date(base.getTime() + 2 * DAY);
  if (/\bamanha\b/.test(p)) return new Date(base.getTime() + DAY);
  if (/\bhoje\b/.test(p)) return base;
  const y = Number(brDate(base).slice(0, 4)), mo = Number(brDate(base).slice(5, 7));
  const dmm = p.match(/\b(\d{1,2})\/(\d{1,2})(?:\/(\d{2,4}))?\b/);
  if (dmm) {
    const yy = dmm[3] ? (dmm[3].length === 2 ? 2000 + Number(dmm[3]) : Number(dmm[3])) : y;
    let d = new Date(Date.UTC(yy, Number(dmm[2]) - 1, Number(dmm[1])) + 3 * 3600_000);
    if (!dmm[3] && d.getTime() < base.getTime() - 30 * DAY) d = new Date(Date.UTC(yy + 1, Number(dmm[2]) - 1, Number(dmm[1])) + 3 * 3600_000);
    return d;
  }
  const dia = p.match(/\bdia (\d{1,2})\b/);
  if (dia) {
    let d = new Date(Date.UTC(y, mo - 1, Number(dia[1])) + 3 * 3600_000);
    if (d < base) d = new Date(Date.UTC(y, mo, Number(dia[1])) + 3 * 3600_000);
    return d;
  }
  for (const [w, n] of Object.entries(WEEK)) {
    if (new RegExp(`\\b${w}(-feira)?\\b`).test(p)) {
      const cur = new Date(base.getTime() - 3 * 3600_000).getUTCDay();
      return new Date(base.getTime() + (((n - cur + 7) % 7) || 7) * DAY);
    }
  }
  return null;
}

export type EventDraft = { title: string; start: Date; end: Date; assumedDay: boolean };
const EVENT_KW = /\b(reuniao|consulta|dentista|medico|medica|exame|evento|compromisso|encontro|entrevista|palestra|conselho de classe|conselho|festa|aniversario|jantar|almoco com|cafe com|call|videochamada|live|treino|missa|culto|viagem|voo|show|cinema|formatura|apresentacao|banca|casamento|batizado|cabeleireiro|barbeiro|manicure|vacina|oficina|vistoria|audiencia|cartorio|banco|feira)\b/;
export function parseEvent(text: string, plain: (s: string) => string, now = Date.now()): EventDraft | null {
  const raw = String(text || "").trim();
  if (!raw || raw.length > 180 || /\?\s*$/.test(raw)) return null;
  const p = plain(raw).replace(/\s+/g, " ");
  if (/^(lembrar|lembra|lembre|me lembr|nao esquecer|tarefa|preciso|tenho que|comprar|aula |aulas )/.test(p)) return null;
  const explicit = /^(\/evento|evento|agenda|agendar|marcar|marca|compromisso)\b\s*:?\s*/.test(p);
  if (!explicit && !EVENT_KW.test(p)) return null;
  // horário obrigatório (sem horário vira tarefa, não evento)
  const range = p.match(/\bdas?\s*(\d{1,2})(?:[:h](\d{2}))?\s*h?\s*(?:as|a|ate)\s*(\d{1,2})(?:[:h](\d{2}))?\s*(?:h|horas)?\b/);
  const one = p.match(/\b(?:as|a partir das)\s*(\d{1,2})(?:[:h](\d{2}))?\s*(?:h|horas)?\b|\b(\d{1,2})(?:[:h](\d{2}))\b|\b(\d{1,2})\s*(?:h|horas)\b/);
  let H: number, M: number, endH: number | null = null, endM = 0;
  if (range) { H = Number(range[1]); M = Number(range[2] || 0); endH = Number(range[3]); endM = Number(range[4] || 0); }
  else if (one) { H = Number(one[1] ?? one[3] ?? one[5]); M = Number(one[2] ?? one[4] ?? 0); }
  else return null;
  if (!(H >= 0 && H <= 23 && M >= 0 && M <= 59) || (endH != null && !(endH >= 0 && endH <= 23))) return null;
  let day = parseDate(p, now), assumedDay = false;
  if (!day) { day = dayStart(0, now); assumedDay = true; if (atBR(day, H, M).getTime() <= now) day = new Date(day.getTime() + DAY); }
  const start = atBR(day, H, M);
  let end: Date;
  if (endH != null) end = atBR(day, endH, endM);
  else {
    const dur = p.match(/\bpor\s*(\d{1,2})\s*(?:h|horas?)(?:\s*e\s*(\d{1,2})\s*min)?\b|\bpor\s*(\d{1,3})\s*min/);
    const mins = dur ? (dur[3] ? Number(dur[3]) : Number(dur[1]) * 60 + Number(dur[2] || 0)) : 60;
    end = new Date(start.getTime() + Math.max(15, Math.min(mins, 12 * 60)) * 60_000);
  }
  if (end <= start) end = new Date(start.getTime() + 60 * 60_000);
  // título = texto sem prefixo, data e horário
  // fronteiras de palavra que entendem acentos (\b do JS não entende "à", "ã")
  const W = (re: string) => new RegExp(`(?<![\\p{L}\\d])(?:${re})(?![\\p{L}\\d])`, "giu");
  let t = raw
    .replace(/^\s*(\/evento|evento|agenda|agendar|marcar|marca|compromisso)(?![\p{L}\d])\s*:?\s*/iu, "")
    .replace(W("por ?\\d{1,3} ?(?:h|horas?|min|minutos)(?: e \\d{1,2} ?min)?"), " ")
    .replace(W("depois de amanh[ãa]|amanh[ãa]|hoje"), " ")
    .replace(W("(?:na |no |nesta |neste |pr[óo]xim[ao] )?(?:segunda|ter[çc]a|quarta|quinta|sexta|s[áa]bado|domingo)(?:-feira)?"), " ")
    .replace(W("dia \\d{1,2}|\\d{1,2}\\/\\d{1,2}(?:\\/\\d{2,4})?"), " ")
    .replace(W("das? ?\\d{1,2}(?:[:h]\\d{2})? ?h? ?(?:às|as|a|até|ate) ?\\d{1,2}(?:[:h]\\d{2})? ?(?:h|horas)?"), " ")
    .replace(W("(?:às|as|a partir das) ?\\d{1,2}(?:[:h]\\d{2})? ?(?:h|horas)?"), " ")
    .replace(W("\\d{1,2}[:h]\\d{2}|\\d{1,2} ?(?:h|horas)"), " ")
    .replace(/\s{2,}/g, " ").replace(/^[\s,.:;-]+|[\s,.:;-]+$/g, "")
    .replace(/\s+(de|do|da|no|na|em|com|para|pra|às|as)$/iu, "");
  if (!t) t = "Compromisso";
  return { title: cap(t).slice(0, 120), start, end, assumedDay };
}

export type BillDraft = { name: string; amount: number; day: number; frequency: string; once: boolean; category: string; nextDue: string };
const BILL_CAT: [RegExp, string][] = [
  [/\b(luz|energia|light|enel|agua|cedae|gas|internet|celular|telefone|tv|claro|vivo|tim|oi)\b/, "contas"],
  [/\b(aluguel|condominio)\b/, "moradia"],
  [/\b(escola|faculdade|curso|mensalidade|creche|material escolar)\b/, "educacao"],
  [/\b(plano de saude|unimed|amil|academia|terapia|farmacia)\b/, "saude"],
  [/\b(cartao|fatura|emprestimo|financiamento|parcela|consignado)\b/, "dividas"],
  [/\b(iptu|ipva|imposto|das|darf|inss|licenciamento)\b/, "impostos_taxas"],
  [/\b(netflix|spotify|assinatura|icloud|youtube|prime|disney|globoplay|canva|chatgpt|google one)\b/, "assinaturas"],
  [/\b(gasolina|combustivel|seguro do carro|seguro auto)\b/, "transporte"],
];
export function parseBill(text: string, plain: (s: string) => string, now = Date.now()): BillDraft | null {
  const raw = String(text || "").trim();
  if (!raw || raw.length > 160 || /\?\s*$/.test(raw)) return null;
  const p = plain(raw).replace(/\s+/g, " ");
  if (!/\b(vence|vencimento|vencendo|todo dia|todo mes|mensal)\b/.test(p)) return null;
  const dm = p.match(/\b(?:vence(?:ndo)?|vencimento|todo dia|dia)\s*(?:no |em |o |dia )?(?:dia\s*)?(\d{1,2})\b/);
  if (!dm) return null;
  const day = Number(dm[1]);
  if (!(day >= 1 && day <= 31)) return null;
  const rest = p.replace(dm[0], " ");
  const am = rest.match(/(?:r\$\s*)?(\d{1,3}(?:\.\d{3})+(?:,\d{1,2})?|\d+(?:[.,]\d{1,2})?)(?:\s*(?:reais|real))?/);
  if (!am) return null;
  const amount = am[1].includes(",") || /\.\d{3}/.test(am[1]) ? Number(am[1].replace(/\./g, "").replace(",", ".")) : Number(am[1]);
  if (!(amount > 0 && amount < 1_000_000)) return null;
  // nome: o que vem antes do valor (ou o texto todo sem número/datas)
  const rawAm = raw.search(new RegExp(am[1].replace(/[.$]/g, "\\$&")));
  let name = (rawAm > 0 ? raw.slice(0, rawAm) : raw.replace(am[0], " "))
    .replace(/\b(vence(ndo)?|vencimento|todo (dia|m[êe]s)|mensal|dia \d{1,2})\b.*$/i, "")
    .replace(/\b(r\$|no valor de|de valor|valor)\s*$/i, "").replace(/\s{2,}/g, " ").replace(/^[\s,.:;-]+|[\s,.:;-]+$/g, "");
  if (!name) name = "Conta";
  const once = /\b(so esse mes|so este mes|uma vez|unica|avulsa)\b/.test(p);
  const frequency = /\b(toda semana|semanal)\b/.test(p) ? "weekly" : /\b(todo ano|anual|anuidade)\b/.test(p) ? "annual" : "monthly";
  const category = (BILL_CAT.find(([re]) => re.test(p)) || [null, "outros_gastos"])[1] as string;
  return { name: cap(name).slice(0, 80), amount: Math.round(amount * 100) / 100, day, frequency, once, category, nextDue: nextDueFrom(day, now) };
}
export function nextDueFrom(day: number, now = Date.now()): string {
  const today = brDate(dayStart(0, now));
  const [y, m] = today.split("-").map(Number);
  const mk = (yy: number, mm: number) => { const last = new Date(Date.UTC(yy, mm, 0)).getUTCDate(); return `${yy}-${String(mm).padStart(2, "0")}-${String(Math.min(day, last)).padStart(2, "0")}`; };
  const cur = mk(y, m);
  return cur >= today ? cur : (m === 12 ? mk(y + 1, 1) : mk(y, m + 1));
}
export function advanceDue(iso: string, frequency: string, day: number): string {
  const [y, m, d] = iso.split("-").map(Number);
  const addM = (n: number) => { const t = m - 1 + n, yy = y + Math.floor(t / 12), mm = (t % 12) + 1; const last = new Date(Date.UTC(yy, mm, 0)).getUTCDate(); return `${yy}-${String(mm).padStart(2, "0")}-${String(Math.min(day || d, last)).padStart(2, "0")}`; };
  if (frequency === "weekly" || frequency === "biweekly") { const dt = new Date(Date.UTC(y, m - 1, d) + (frequency === "weekly" ? 7 : 14) * DAY); return dt.toISOString().slice(0, 10); }
  const months: Record<string, number> = { monthly: 1, bimonthly: 2, quarterly: 3, semiannual: 6, annual: 12 };
  return addM(months[frequency] || 1);
}

// ---------------- motor ----------------
export function makeCentral(c: Ctx) {
  const { sql, tg } = c;
  let calCache: { at: number; items: any[] } | null = null;

  async function chat(): Promise<number | null> {
    const [i] = await sql`select telegram_chat_id from jair_os.telegram_identities where owner_id=${c.owner}::uuid and active order by telegram_chat_id limit 1`;
    return i ? Number(i.telegram_chat_id) : null;
  }
  async function calendars() {
    if (calCache && Date.now() - calCache.at < 15 * 60_000) return calCache.items;
    const x = await c.gapi(`/users/me/calendarList?minAccessRole=reader&maxResults=250`);
    const items = (x.items || []).filter((k: any) => k.selected !== false && !k.hidden && !/#contacts|#weather|addressbook/i.test(String(k.id)));
    calCache = { at: Date.now(), items };
    return items;
  }
  async function googleEvents(from: Date, to: Date) {
    const cals = await calendars();
    const out: any[] = [];
    await Promise.all(cals.map(async (k: any) => {
      try {
        const p = new URLSearchParams({ timeMin: from.toISOString(), timeMax: to.toISOString(), singleEvents: "true", orderBy: "startTime", maxResults: "100" });
        const x = await c.gapi(`/calendars/${encodeURIComponent(k.id)}/events?${p}`);
        for (const e of x.items || []) {
          if (e.status === "cancelled") continue;
          if ((e.attendees || []).some((a: any) => a.self && a.responseStatus === "declined")) continue;
          out.push({ ...e, _cal: k.summaryOverride || k.summary, _holiday: /holiday/i.test(String(k.id)) });
        }
      } catch (_) { /* uma agenda com erro não derruba o dia */ }
    }));
    const seen = new Set<string>();
    return out.filter((e) => { const key = `${e.iCalUID || e.id}|${e.start?.dateTime || e.start?.date}`; if (seen.has(key)) return false; seen.add(key); return true; });
  }

  // agenda de um intervalo, com aulas particulares do ProfGestor fundidas aos eventos do Google (sem duplicar)
  async function items(from: Date, to: Date) {
    let evs: any[] = [], gerr: string | null = null;
    try { evs = await googleEvents(from, to); } catch (e) { gerr = e instanceof Error ? e.message : String(e); }
    const aulas = await sql`select id, aluno_id, aluno_nome, starts_at, ends_at, valor, status, status_aula, google_event_id from jair_os.pg_aulas
      where not deleted and starts_at >= ${from.toISOString()} and starts_at < ${to.toISOString()} and coalesce(status_aula,'agendada') not in ('cancelada','remarcada') order by starts_at`;
    const match = await c.matcher();
    const used = new Set<string>(); const list: any[] = [];
    const lesson = (a: any) => ({ at: new Date(a.starts_at), end: a.ends_at ? new Date(a.ends_at) : null, icon: "🎓", kind: "aula", aula: a,
      text: `${c.title(a.aluno_nome)} · ${c.brl(Number(a.valor || 0))}${a.status === "pago" ? " · pago" : ""}${a.status_aula === "realizada" ? " ✅" : a.status_aula === "faltou" ? " 🙋" : ""}` });
    for (const e of evs) {
      const st = e.start?.dateTime ? new Date(e.start.dateTime) : null, en = e.end?.dateTime ? new Date(e.end.dateTime) : null;
      const t = String(e.summary || "(sem título)");
      let a = aulas.find((x: any) => !used.has(x.id) && x.google_event_id && x.google_event_id === e.id);
      if (!a && st) {
        const al = match(c.plain(t));
        if (al) a = aulas.find((x: any) => !used.has(x.id) && x.aluno_id === al.id && Math.abs(new Date(x.starts_at).getTime() - st.getTime()) <= 45 * 60_000);
      }
      if (a) { used.add(a.id); list.push(lesson(a)); continue; }
      const allDay = !st, school = SCHOOL.test(c.plain(t));
      list.push({ at: st || (e.start?.date ? new Date(`${e.start.date}T00:00:00-03:00`) : null), end: en, allDay, kind: "evento",
        icon: e._holiday ? "🎉" : school ? "🏫" : "📅", text: `${short(t, 70)}${e.location && !school ? ` · ${short(e.location, 30)}` : ""}` });
    }
    for (const a of aulas) if (!used.has(a.id)) list.push({ ...lesson(a), note: "só no ProfGestor" });
    list.sort((x, y) => (x.allDay === y.allDay ? 0 : x.allDay ? -1 : 1) || (x.at?.getTime() || 0) - (y.at?.getTime() || 0));
    return { list, gerr, aulas };
  }
  const line = (i: any, withDay = false) =>
    `${i.icon} ${withDay && i.at ? dm(i.at) + " " : ""}${i.allDay ? "dia todo" : hm(i.at) + (i.end ? "–" + hm(i.end) : "")} ${i.text}${i.note ? ` (${i.note})` : ""}`;

  async function tasksUntil(until: Date) {
    const rows = await sql`select id, title, due_at, priority from jair_os.tasks where owner_id=${c.owner}::uuid and status = any(${OPEN}::text[])
      and due_at is not null and due_at < ${until.toISOString()} order by due_at limit 10`;
    const [n] = await sql`select count(*) filter (where not (coalesce(source_type,'') ~ ${SYSTEM_SRC}))::int pessoais, count(*)::int total
      from jair_os.tasks where owner_id=${c.owner}::uuid and status = any(${OPEN}::text[])`;
    return { rows, pessoais: Number(n.pessoais), total: Number(n.total) };
  }
  async function money() {
    const today = brDate(dayStart(0));
    const [y, m] = today.split("-").map(Number);
    const ms = `${y}-${String(m).padStart(2, "0")}-01T00:00:00-03:00`, me = m === 12 ? `${y + 1}-01-01T00:00:00-03:00` : `${y}-${String(m + 1).padStart(2, "0")}-01T00:00:00-03:00`;
    const [f] = await sql`select coalesce(sum(amount) filter (where transaction_type='income'),0)::float inc, coalesce(sum(amount) filter (where transaction_type='expense'),0)::float exp
      from jair_os.finance_transactions where owner_id=${c.owner}::uuid and status<>'cancelled' and occurred_at >= ${ms}::timestamptz and occurred_at < ${me}::timestamptz`;
    const [r] = await sql`select coalesce(sum(valor),0)::float total, count(distinct aluno_id)::int alunos from jair_os.pg_aulas
      where not deleted and status='pendente' and status_aula in ('realizada','faltou') and coalesce(valor,0) > 0`;
    const bills = await sql`select id, name, amount, next_due_date::text due from jair_os.finance_recurring_rules
      where owner_id=${c.owner}::uuid and active and direction='expense' and next_due_date <= ${brDate(dayStart(7))}::date order by next_due_date, name`;
    return { inc: f.inc, exp: f.exp, saldo: f.inc - f.exp, receber: r.total, alunosDevendo: r.alunos, bills, today };
  }
  const billWhen = (due: string, today: string) => due < today ? `venceu ${due.slice(8, 10)}/${due.slice(5, 7)}` : due === today ? "vence hoje" : `vence ${due.slice(8, 10)}/${due.slice(5, 7)}`;

  // ---------- visão do dia / briefings ----------
  async function dayView(offset: number, mode: "view" | "morning" | "evening") {
    const s = dayStart(offset), e = new Date(s.getTime() + DAY);
    const ag = await items(s, e);
    const tk = await tasksUntil(e);
    const mo = await money();
    const rows: Btn[][] = [];
    const out: string[] = [];
    if (mode === "morning") out.push(`☀️ Bom dia! ${cap(dlong(s))}`);
    else if (mode === "evening") out.push(`🌙 Fechamento — ${dlong(dayStart(0))}`);
    else out.push(`🗓️ ${offset === 0 ? "Hoje" : offset === 1 ? "Amanhã" : cap(dlong(s))} — ${dlong(s)}`);

    if (mode === "evening") {
      const t0 = dayStart(0), t1 = new Date(t0.getTime() + DAY);
      const [h] = await sql`select
          (select count(*)::int from jair_os.pg_aulas where not deleted and status_aula='realizada' and starts_at >= ${t0.toISOString()} and starts_at < ${t1.toISOString()}) dadas,
          (select coalesce(sum(valor),0)::float from jair_os.pg_aulas where not deleted and status_aula in ('realizada','faltou') and starts_at >= ${t0.toISOString()} and starts_at < ${t1.toISOString()}) valor_dadas,
          (select coalesce(sum(amount),0)::float from jair_os.finance_transactions where owner_id=${c.owner}::uuid and status<>'cancelled' and transaction_type='income' and occurred_at >= ${t0.toISOString()} and occurred_at < ${t1.toISOString()}) entrou,
          (select coalesce(sum(amount),0)::float from jair_os.finance_transactions where owner_id=${c.owner}::uuid and status<>'cancelled' and transaction_type='expense' and occurred_at >= ${t0.toISOString()} and occurred_at < ${t1.toISOString()}) saiu,
          (select count(*)::int from jair_os.tasks where owner_id=${c.owner}::uuid and status='done' and updated_at >= ${t0.toISOString()} and updated_at < ${t1.toISOString()}) feitas`;
      out.push(`\nHoje: 🎓 ${h.dadas} aula(s) dada(s)${h.valor_dadas ? ` (${c.brl(h.valor_dadas)})` : ""} · 💵 entrou ${c.brl(h.entrou)} · 💸 saiu ${c.brl(h.saiu)} · ✔️ ${h.feitas} tarefa(s) concluída(s)`);
      const sem = await sql`select id, aluno_nome, starts_at from jair_os.pg_aulas where not deleted and status_aula='agendada' and ends_at <= now() and starts_at >= ${t0.toISOString()} order by starts_at limit 4`;
      const late = tk.rows.filter((t: any) => new Date(t.due_at) < t0 && new Date(t.due_at) >= new Date(t0.getTime() - 14 * DAY));
      const pend: string[] = [];
      if (sem.length) pend.push(`${sem.length} aula(s) sem check-in (${sem.map((x: any) => `${c.title(x.aluno_nome).split(" ")[0]} ${hm(x.starts_at)}`).join(", ")})`);
      if (late.length) pend.push(`${late.length} tarefa(s) atrasada(s)`);
      if (pend.length) out.push(`⚠️ Pendências: ${pend.join(" · ")}`);
      for (const x of sem.slice(0, 3)) rows.push([{ t: `✅ ${c.title(x.aluno_nome).split(" ")[0]} ${hm(x.starts_at)} realizada`, d: `ja:ok:${x.id}` }, { t: "🙋 Faltou", d: `ja:ft:${x.id}` }]);
      // a parte de agenda/tarefas do fechamento é a de amanhã
      const s1 = dayStart(1), e1 = new Date(s1.getTime() + DAY);
      const ag1 = await items(s1, e1);
      out.push(`\n📅 Amanhã — ${dlong(s1)}`);
      out.push(ag1.list.length ? ag1.list.slice(0, 14).map((i) => line(i)).join("\n") : "Agenda livre.");
      if (ag1.gerr) out.push(`(Google Agenda indisponível agora: ${short(ag1.gerr, 60)})`);
      const tom = (await tasksUntil(e1)).rows.filter((t: any) => new Date(t.due_at) >= s1);
      if (tom.length) out.push(`✅ Com prazo amanhã: ${tom.slice(0, 5).map((t: any) => short(t.title, 40)).join(" · ")}`);
      const due1 = mo.bills.filter((b: any) => b.due <= brDate(s1));
      if (due1.length) out.push(`🧾 ${due1.map((b: any) => `${b.name} ${c.brl(Number(b.amount))} (${billWhen(b.due, mo.today)})`).join(" · ")}`);
      rows.push([{ t: "📅 Ver amanhã completo", d: "ja:dy:1" }, { t: "💵 A receber", d: "ja:rec" }]);
      return { text: out.join("\n"), markup: kbd(rows) };
    }

    out.push(`\n📅 Agenda`);
    out.push(ag.list.length ? ag.list.slice(0, 18).map((i) => line(i)).join("\n") : "Agenda livre. 🎉");
    if (ag.gerr) out.push(`(Google Agenda indisponível agora: ${short(ag.gerr, 60)} — mostrando só as aulas do ProfGestor)`);

    // atrasadas recentes (até 14 dias) aparecem uma a uma; as muito antigas viram contador com atalho para /revisar
    const old = new Date(s.getTime() - 14 * DAY);
    const dueToday = tk.rows.filter((t: any) => new Date(t.due_at) >= s), late = tk.rows.filter((t: any) => new Date(t.due_at) < s && new Date(t.due_at) >= old);
    const stale = tk.rows.filter((t: any) => new Date(t.due_at) < old).length;
    out.push(`\n✅ Tarefas${dueToday.length ? ` · ${dueToday.length} com prazo` : ""}${late.length ? ` · ${late.length} atrasada(s)` : ""}`);
    if (!dueToday.length && !late.length) out.push("Nada com prazo. 👌");
    for (const t of [...dueToday, ...late].slice(0, 6)) out.push(`${new Date(t.due_at) < s ? `⚠️ ${dm(t.due_at)}` : `🕒 ${hm(t.due_at)}`} ${short(t.title, 60)}`);
    for (const t of [...dueToday, ...late].slice(0, 3)) rows.push([{ t: `✔️ ${short(t.title, 28)}`, d: `ja:td:${t.id}` }, { t: "📅 Amanhã", d: `ja:tm:${t.id}` }]);
    if (stale) { out.push(`🗂️ ${stale} com prazo vencido há mais de 2 semanas`); rows.push([{ t: `🧹 Revisar ${stale} antiga(s)`, d: "ja:rv" }]); }
    if (tk.pessoais > 12) out.push(`(${tk.pessoais} tarefas abertas sem prazo — /revisar limpa em 2 minutos)`);

    out.push(`\n💰 Dinheiro`);
    out.push(`Mês: +${c.brl(mo.inc)} · −${c.brl(mo.exp)} · saldo ${c.brl(mo.saldo)}`);
    if (mo.receber > 0) out.push(`A receber de aulas: ${c.brl(mo.receber)} (${mo.alunosDevendo} aluno${mo.alunosDevendo > 1 ? "s" : ""})`);
    if (mo.bills.length) {
      out.push(`🧾 ${mo.bills.map((b: any) => `${b.name} ${c.brl(Number(b.amount))} (${billWhen(b.due, mo.today)})`).join(" · ")}`);
      for (const b of mo.bills.filter((x: any) => x.due <= brDate(dayStart(1))).slice(0, 3)) rows.push([{ t: `✅ Paguei ${short(b.name, 22)}`, d: `ja:bp:${b.id}` }]);
    }
    if (mode === "morning") {
      const [dv] = await sql`select count(*)::int n from jair_os.pg_agenda_diff where status='aberta' and starts_at >= now()`;
      if (dv?.n) out.push(`\n📌 ${dv.n} aula(s) diferente(s) entre Google Agenda e ProfGestor — /conferir`);
    }
    rows.push([{ t: offset === 0 ? "📅 Amanhã" : "📅 Hoje", d: `ja:dy:${offset === 0 ? 1 : 0}` }, { t: "💵 A receber", d: "ja:rec" }, { t: "⚡ App", w: c.appUrl }]);
    return { text: out.join("\n"), markup: kbd(rows) };
  }

  async function agendaWeek(days = 7) {
    const s = dayStart(0), e = new Date(s.getTime() + days * DAY);
    const ag = await items(new Date(Math.max(Date.now() - 2 * 3600_000, s.getTime())), e);
    const by = new Map<string, any[]>();
    for (const i of ag.list) { const k = i.at ? brDate(new Date(i.at.getTime() + (i.allDay ? 3 * 3600_000 : 0))) : "?"; if (!by.has(k)) by.set(k, []); by.get(k)!.push(i); }
    const out = [`🗓️ Próximos ${days} dias`];
    for (const [k, v] of by) out.push(`\n${cap(dlong(new Date(`${k}T12:00:00-03:00`)))}\n${v.slice(0, 12).map((i) => line(i)).join("\n")}`);
    if (!ag.list.length) out.push("Nada marcado. 🎉");
    if (ag.gerr) out.push(`\n(Google Agenda indisponível agora: ${short(ag.gerr, 60)})`);
    return { text: out.join("\n").slice(0, 3900), markup: kbd([[{ t: "📅 Hoje", d: "ja:dy:0" }, { t: "📅 Amanhã", d: "ja:dy:1" }]]) };
  }

  async function sendOnce(key: string, build: () => Promise<{ text: string; markup?: unknown }>) {
    const [ins] = await sql`insert into jair_os.central_sent(key) values(${key}) on conflict do nothing returning key`;
    if (!ins) return { sent: false, reason: "ja_enviado" };
    try {
      const ch = await chat(); if (!ch) throw new Error("sem_chat");
      const m = await build();
      await tg("sendMessage", { chat_id: ch, text: m.text, reply_markup: m.markup, link_preview_options: { is_disabled: true } });
      await sql`update jair_os.central_sent set payload=${sql.json({ ok: true })} where key=${key}`;
      return { sent: true };
    } catch (e) {
      await sql`delete from jair_os.central_sent where key=${key}`; // deixa tentar de novo
      throw e;
    }
  }
  async function brief(mode: "morning" | "evening") {
    const key = `${mode}:${brDate(dayStart(0))}`;
    return await sendOnce(key, () => dayView(0, mode));
  }

  // ---------- lembretes de tarefas na hora ----------
  async function reminders() {
    const ch = await chat(); if (!ch) return { sent: 0 };
    const due = await sql`select t.id, t.title, t.due_at from jair_os.tasks t where t.owner_id=${c.owner}::uuid and t.status = any(${OPEN}::text[])
      and t.due_at > now() - interval '10 minutes' and t.due_at <= now() + interval '5 minutes'
      and not exists (select 1 from jair_os.central_reminders r where r.task_id=t.id and r.due_at=t.due_at) order by t.due_at limit 10`;
    let sent = 0;
    for (const t of due) {
      const [ins] = await sql`insert into jair_os.central_reminders(task_id, due_at) values(${t.id}, ${t.due_at}) on conflict do nothing returning task_id`;
      if (!ins) continue;
      const msg = await tg("sendMessage", { chat_id: ch, text: `⏰ ${t.title}\n🕒 ${hm(t.due_at)}`,
        reply_markup: kbd([[{ t: "✔️ Feito", d: `ja:td:${t.id}` }, { t: "⏱️ +1h", d: `ja:tz:${t.id}:60` }, { t: "📅 Amanhã 9h", d: `ja:tm:${t.id}` }]]) });
      await sql`update jair_os.central_reminders set message_id=${msg.message_id} where task_id=${t.id} and due_at=${t.due_at}`;
      sent++;
    }
    return { sent };
  }

  // ---------- contas a pagar ----------
  async function createBill(b: BillDraft, raw: string) {
    const [cat] = await sql`select id from jair_os.finance_categories where owner_id=${c.owner}::uuid and slug=${b.category}`;
    const [r] = await sql`insert into jair_os.finance_recurring_rules(owner_id, name, direction, category_id, amount, frequency, day_of_month, next_due_date, start_date, end_date, active, auto_post, description, metadata)
      values(${c.owner}::uuid, ${b.name}, 'expense', ${cat?.id || null}, ${b.amount}, ${b.frequency}, ${b.day}, ${b.nextDue}::date, ${brDate(dayStart(0))}::date,
        ${b.once ? b.nextDue : null}::date, true, false, ${raw.slice(0, 300)}, ${sql.json({ source: "telegram_chat", once: b.once })}) returning id`;
    return String(r.id);
  }
  async function payBill(id: string) {
    const [r] = await sql`select * from jair_os.finance_recurring_rules where id=${id}::uuid and owner_id=${c.owner}::uuid and active`;
    if (!r) return null;
    const due = String(r.next_due_date instanceof Date ? r.next_due_date.toISOString().slice(0, 10) : r.next_due_date).slice(0, 10);
    const [tx] = await sql`insert into jair_os.finance_transactions(owner_id, category_id, transaction_type, status, amount, currency, occurred_at, paid_at, due_date, description, source_channel, financial_scope, recurring_rule_id, metadata)
      values(${c.owner}::uuid, ${r.category_id}, 'expense', 'cleared', ${r.amount}, 'BRL', now(), now(), ${due}::date, ${`${r.name} (venc. ${due.slice(8, 10)}/${due.slice(5, 7)})`},
        'telegram_chat', 'personal', ${r.id}, ${sql.json({ recurring_rule_id: r.id, due })}) returning id`;
    const next = advanceDue(due, r.frequency, Number(r.day_of_month || 0));
    const endIso = r.end_date ? String(r.end_date instanceof Date ? r.end_date.toISOString().slice(0, 10) : r.end_date).slice(0, 10) : null;
    const stillActive = !endIso || next <= endIso;
    await sql`update jair_os.finance_recurring_rules set next_due_date=${next}::date, active=${stillActive}, updated_at=now(),
      metadata = coalesce(metadata,'{}'::jsonb) || ${sql.json({ last_paid_tx: tx.id, last_paid_due: due })} where id=${r.id}`;
    return { name: r.name, amount: Number(r.amount), due, next: stillActive ? next : null, tx: String(tx.id) };
  }
  async function billsMsg() {
    const rows = await sql`select id, name, amount, next_due_date::text due, frequency from jair_os.finance_recurring_rules
      where owner_id=${c.owner}::uuid and active and direction='expense' order by next_due_date, name limit 30`;
    const today = brDate(dayStart(0));
    if (!rows.length) return { text: "🧾 Nenhuma conta cadastrada.\nEscreva, por exemplo:\n• conta de luz 180 vence dia 10\n• internet 99,90 todo dia 15\n• IPVA 1.200 vence 20/02 só esse mês", markup: undefined };
    const tot = rows.filter((r: any) => r.due <= brDate(dayStart(30))).reduce((s: number, r: any) => s + Number(r.amount), 0);
    const FREQ: Record<string, string> = { monthly: "mensal", weekly: "semanal", annual: "anual", biweekly: "quinzenal", bimonthly: "bimestral", quarterly: "trimestral", semiannual: "semestral" };
    const text = `🧾 Contas (${rows.length}) · próximos 30 dias: ${c.brl(tot)}\n` + rows.map((r: any) => `${r.due < today ? "🔴" : r.due <= brDate(dayStart(3)) ? "🟠" : "⚪"} ${r.due.slice(8, 10)}/${r.due.slice(5, 7)} ${r.name} · ${c.brl(Number(r.amount))} · ${FREQ[r.frequency] || r.frequency}`).join("\n");
    const btns: Btn[][] = rows.filter((r: any) => r.due <= brDate(dayStart(7))).slice(0, 6).map((r: any) => [{ t: `✅ Paguei ${short(r.name, 20)}`, d: `ja:bp:${r.id}` }, { t: "🗑️", d: `ja:bd:${r.id}` }]);
    return { text, markup: kbd(btns) };
  }

  // ---------- eventos no Google Agenda ----------
  async function conflicts(start: Date, end: Date) {
    const out: string[] = [];
    try {
      const evs = await googleEvents(start, end);
      for (const e of evs) if (e.start?.dateTime) out.push(`${hm(e.start.dateTime)} ${short(e.summary || "evento", 30)}`);
    } catch (_) { /* sem Google: confere só as aulas */ }
    const a = await sql`select aluno_nome, starts_at from jair_os.pg_aulas where not deleted and coalesce(status_aula,'agendada') not in ('cancelada','remarcada')
      and starts_at < ${end.toISOString()} and ends_at > ${start.toISOString()}`;
    for (const x of a) out.push(`${hm(x.starts_at)} aula ${c.title(x.aluno_nome).split(" ")[0]}`);
    return [...new Set(out)];
  }
  async function createEvent(d: EventDraft, raw: string, dry = false) {
    const body = { summary: d.title, description: "Criado pelo Jair OS a partir do Telegram.", start: { dateTime: localIso(d.start), timeZone: TZ }, end: { dateTime: localIso(d.end), timeZone: TZ } };
    if (dry) return { id: 0, body };
    const ev = await c.gapi(`/calendars/primary/events?sendUpdates=none`, { method: "POST", body: JSON.stringify(body) });
    const [r] = await sql`insert into jair_os.central_events(google_event_id, title, starts_at, ends_at, source_text, html_link) values(${ev.id}, ${d.title}, ${d.start.toISOString()}, ${d.end.toISOString()}, ${raw.slice(0, 300)}, ${ev.htmlLink || null}) returning id`;
    calCache = calCache; // lista de agendas não muda
    return { id: Number(r.id), link: ev.htmlLink as string | undefined, body };
  }

  // ---------- revisão do backlog ----------
  async function reviewNext() {
    const [t] = await sql`select id, title, description, source_type, created_at, due_at from jair_os.tasks where owner_id=${c.owner}::uuid and status = any(${OPEN}::text[])
      and coalesce((metadata->>'reviewed_at')::timestamptz, 'epoch') < now() - interval '30 days' order by (due_at is not null and due_at < now()) desc, (coalesce(source_type,'') ~ ${SYSTEM_SRC}) desc, created_at limit 1`;
    const [n] = await sql`select count(*)::int n from jair_os.tasks where owner_id=${c.owner}::uuid and status = any(${OPEN}::text[]) and coalesce((metadata->>'reviewed_at')::timestamptz, 'epoch') < now() - interval '30 days'`;
    if (!t) return { text: "🧹 Backlog revisado. Nada pendente de revisão. 🎉", markup: undefined };
    const origem = new RegExp(SYSTEM_SRC).test(String(t.source_type || "")) ? "criada por rotina automática" : `origem: ${t.source_type || "?"}`;
    return {
      text: `🧹 Revisão do backlog — faltam ${n.n}\n\n${t.title}${t.description ? `\n${short(String(t.description), 220)}` : ""}\n\n${origem} · criada ${dm(t.created_at)}${t.due_at ? ` · prazo ${dm(t.due_at)}` : ""}`,
      markup: kbd([[{ t: "✔️ Já fiz", d: `ja:td:${t.id}:r` }, { t: "🗑️ Descartar", d: `ja:tx:${t.id}` }], [{ t: "📅 Prazo amanhã", d: `ja:tm:${t.id}:r` }, { t: "⏭️ Manter", d: `ja:tk:${t.id}` }]]),
    };
  }

  // ---------- autodiagnóstico ----------
  async function health(opts: { deep?: boolean; notify?: boolean; fix?: boolean } = {}) {
    const checks: { nome: string; ok: boolean; info: string }[] = [];
    const add = (nome: string, ok: boolean, info: string) => checks.push({ nome, ok, info });
    const safe = async (nome: string, fn: () => Promise<void>) => { try { await fn(); } catch (e) { add(nome, false, short(e instanceof Error ? e.message : String(e), 160)); } };
    await safe("Google Agenda", async () => {
      await c.gtoken();
      const cals = await calendars();
      if (opts.fix !== false) await sql`update jair_os.google_connections set status='active', last_error=null, last_success_at=now(), updated_at=now()
        where owner_id=${c.owner}::uuid and status='error' and refresh_secret_id = (select id from vault.secrets where name=${`jair_os_google_refresh_${c.owner}`})`;
      add("Google Agenda", true, `${cals.length} agenda(s) acessível(is)`);
    });
    await safe("ProfGestor", async () => {
      const [r] = await sql`select ok, finished_at, error, extract(epoch from now()-finished_at)::int age from jair_os.pg_sync_runs order by id desc limit 1`;
      add("ProfGestor", Boolean(r?.ok) && r.age < 1800, r ? (r.ok ? `sincronizado há ${Math.round(r.age / 60)} min` : `falhou: ${short(r.error || "", 100)}`) : "nunca sincronizou");
    });
    await safe("Finanças × ProfGestor", async () => {
      const [r] = await sql`select (select coalesce(sum(valor),0) from jair_os.pg_aulas where not deleted and status='pago' and coalesce(valor,0)>0)::numeric pg,
        (select coalesce(sum(amount),0) from jair_os.finance_transactions where status<>'cancelled' and (metadata ? 'pg_aula_id' or metadata ? 'pg_aula_ids'))::numeric fin`;
      add("Finanças × ProfGestor", Math.abs(Number(r.pg) - Number(r.fin)) < 0.01, `ProfGestor ${c.brl(Number(r.pg))} · finanças ${c.brl(Number(r.fin))}`);
    });
    await safe("Rotinas automáticas", async () => {
      const bad = await sql`select j.jobname, count(*)::int n from cron.job_run_details d join cron.job j using(jobid)
        where j.active and d.start_time > now() - interval '60 minutes' and d.status <> 'succeeded' group by 1 having count(*) >= 3 order by 2 desc`;
      add("Rotinas automáticas", !bad.length, bad.length ? bad.map((b: any) => `${b.jobname} (${b.n} falhas/h)`).join(", ") : "todas rodando");
    });
    await safe("Telegram", async () => {
      const w = await tg("getWebhookInfo", {});
      const recentErr = w.last_error_date && Date.now() / 1000 - w.last_error_date < 3600;
      add("Telegram", (w.pending_update_count || 0) < 20 && !recentErr, `${w.pending_update_count || 0} na fila${recentErr ? ` · erro: ${short(w.last_error_message || "", 80)}` : ""}`);
    });
    await safe("iMac", async () => {
      const [d] = await sql`select name, extract(epoch from now()-last_seen_at)::int age from public.jairo_desktop_devices where enabled and revoked_at is null and name ilike '%iMac%' order by last_seen_at desc nulls last limit 1`;
      add("iMac", Boolean(d) && d.age < 900, d ? `visto há ${Math.round(d.age / 60)} min` : "não encontrado");
    });
    await safe("Lançamentos escolares", async () => {
      const [r] = await sql`select count(*)::int n from jair_os.school_entry_batches where status in ('confirmed','dispatched') and updated_at < now() - interval '6 hours'
        and coalesce(readback->>'status','') <> 'blocked'`;
      add("Lançamentos escolares", r.n === 0, r.n ? `${r.n} lote(s) parado(s) há mais de 6 h` : "fila andando");
    });
    if (new Date(Date.now() - 3 * 3600_000).getUTCHours() * 60 + new Date(Date.now() - 3 * 3600_000).getUTCMinutes() > 7 * 60 + 30) {
      await safe("Briefing da manhã", async () => {
        const [r] = await sql`select 1 from jair_os.central_sent where key=${`morning:${brDate(dayStart(0))}`}`;
        add("Briefing da manhã", Boolean(r), r ? "enviado hoje" : "não foi enviado hoje");
      });
    }
    if (opts.deep) {
      await safe("Autoteste do app", async () => {
        const key = await c.vault("jair_os_assessor_cron_key");
        const r = await fetch(`${c.base}/functions/v1/jair-os-telegram-v2`, { method: "POST", headers: { "content-type": "application/json", "x-assessor-cron-key": key || "" }, body: JSON.stringify({ op: "selftest" }), signal: AbortSignal.timeout(110_000) });
        const j: any = await r.json().catch(() => ({}));
        add("Autoteste do app", j.ok === true, `${(j.total || 0) - (j.falhas || 0)}/${j.total || 0} verificações`);
      });
    }
    const failed = checks.filter((x) => !x.ok).map((x) => x.nome);
    const [prev] = await sql`select failed from jair_os.central_health_runs order by id desc limit 1`;
    await sql`insert into jair_os.central_health_runs(deep, ok, failed, checks) values(${Boolean(opts.deep)}, ${failed.length === 0}, ${failed}, ${sql.json(checks)})`;
    await sql`delete from jair_os.central_health_runs where ran_at < now() - interval '30 days'`;
    if (opts.notify) {
      const before = new Set<string>(prev?.failed || []);
      const novos = failed.filter((f) => !before.has(f));
      const ch = await chat();
      if (ch && (novos.length || (opts.deep && failed.length))) {
        await tg("sendMessage", { chat_id: ch, text: `⚠️ Jair OS — ${failed.length} ponto(s) de atenção\n${checks.filter((x) => !x.ok).map((x) => `• ${x.nome}: ${x.info}`).join("\n")}\n\n/check para ver tudo.` });
      } else if (ch && before.size && !failed.length) {
        await tg("sendMessage", { chat_id: ch, text: "✅ Jair OS de volta ao normal — todos os pontos verificados estão ok." });
      }
    }
    return { ok: failed.length === 0, failed, checks };
  }
  const healthMsg = (h: { ok: boolean; checks: any[] }) => ({
    text: `${h.ok ? "✅ Jair OS: tudo funcionando" : `⚠️ Jair OS: ${h.checks.filter((x) => !x.ok).length} ponto(s) de atenção`}\n` + h.checks.map((x) => `${x.ok ? "🟢" : "🔴"} ${x.nome} — ${x.info}`).join("\n"),
    markup: undefined,
  });

  // ---------- chat ----------
  async function capture(m: { chat: number; message_id: number; text: string }) {
    const t = String(m.text || "").trim(), p = c.plain(t).replace(/\s+/g, " ");
    const reply = (text: string, markup?: unknown) => tg("sendMessage", { chat_id: m.chat, text, reply_markup: markup, link_preview_options: { is_disabled: true },
      reply_parameters: m.message_id ? { message_id: m.message_id, allow_sending_without_reply: true } : undefined });
    const send = async (x: { text: string; markup?: unknown }) => { await reply(x.text, x.markup); };
    if (/^\/(hoje|dia)(@\w+)?$|^(meu dia|resumo do dia|como (e|esta|ta) (o )?meu dia\??|agenda( de)? hoje\??|o que (eu )?tenho (pra |para )?hoje\??|minha agenda( de hoje)?)$/.test(p)) { await send(await dayView(0, "view")); return { handled: true, kind: "dia_hoje" }; }
    if (/^\/amanha(@\w+)?$|^(agenda( de)? amanha\??|o que (eu )?tenho (pra |para )?amanha\??|meu dia amanha|amanha)$/.test(p)) { await send(await dayView(1, "view")); return { handled: true, kind: "dia_amanha" }; }
    if (/^\/agenda(@\w+)?$|^(minha agenda da semana|agenda da semana|proximos dias)\??$/.test(p)) { await send(await agendaWeek(7)); return { handled: true, kind: "agenda_semana" }; }
    if (/^\/contas(@\w+)?$|^(minhas contas|contas a pagar|contas do mes|boletos)\??$/.test(p)) { await send(await billsMsg()); return { handled: true, kind: "contas" }; }
    if (/^\/revisar(@\w+)?$|^(revisar (as )?tarefas|limpar (as )?tarefas|revisar backlog)$/.test(p)) { await send(await reviewNext()); return { handled: true, kind: "revisar" }; }
    if (/^\/check(@\w+)?$|^(diagnostico|checar (o )?sistema|saude do sistema)$/.test(p)) { await send(healthMsg(await health({ notify: false }))); return { handled: true, kind: "check" }; }
    const bill = parseBill(t, c.plain);
    if (bill) {
      const id = await createBill(bill, t);
      const FREQ: Record<string, string> = { monthly: `todo dia ${bill.day}`, weekly: "toda semana", annual: "todo ano" };
      await reply(`🧾 Conta cadastrada: ${bill.name} · ${c.brl(bill.amount)} · ${bill.once ? "só esta vez" : FREQ[bill.frequency] || bill.frequency}\nPróximo vencimento: ${bill.nextDue.slice(8, 10)}/${bill.nextDue.slice(5, 7)}. Aviso no briefing a partir de 7 dias antes, e no dia.`,
        kbd([[{ t: "↩️ Desfazer", d: `ja:bd:${id}` }, { t: "✅ Já paguei esta", d: `ja:bp:${id}` }], [{ t: "🧾 Minhas contas", d: "ja:bl" }]]));
      return { handled: true, kind: "conta" };
    }
    const ev = parseEvent(t, c.plain);
    if (ev) {
      const cf = await conflicts(ev.start, ev.end);
      const r = await createEvent(ev, t);
      await reply(`📅 Na agenda: ${ev.title}\n${cap(dlong(ev.start))} · ${hm(ev.start)}–${hm(ev.end)}${ev.assumedDay ? " (sem data: considerei o próximo horário possível)" : ""}${cf.length ? `\n⚠️ Choca com: ${cf.slice(0, 3).join(" · ")}` : ""}`,
        kbd([[{ t: "↩️ Desfazer", d: `ja:ed:${r.id}` }, ...(r.link ? [{ t: "Abrir", u: r.link }] : [])], [{ t: "📅 Ver o dia", d: `ja:dy:${Math.round((dayStart(0, ev.start.getTime()).getTime() - dayStart(0).getTime()) / DAY)}` }]]));
      return { handled: true, kind: "evento" };
    }
    return { handled: false };
  }

  const ACTS = new Set(["td", "tz", "tm", "tx", "tk", "rv", "bp", "bd", "bl", "ed", "dy"]);
  async function callback(cq: any): Promise<boolean> {
    const parts = String(cq.data || "").split(":"), act = parts[1], id = parts[2], extra = parts[3];
    if (!ACTS.has(act)) return false;
    const ch = Number(cq.message?.chat?.id), mid = Number(cq.message?.message_id);
    const answer = (text?: string) => tg("answerCallbackQuery", { callback_query_id: cq.id, text }).catch(() => {});
    const edit = (text: string, markup?: unknown) => tg("editMessageText", { chat_id: ch, message_id: mid, text, reply_markup: markup, link_preview_options: { is_disabled: true } }).catch(() => {});
    const orig = String(cq.message?.text || "");
    const fromReview = extra === "r" || act === "tx" || act === "tk";
    const nextReview = async (note: string) => { const n = await reviewNext(); await edit(`${note}\n\n${n.text}`, n.markup); };
    if (act === "td") {
      const [t] = await sql`update jair_os.tasks set status='done', updated_at=now() where id=${id}::uuid and owner_id=${c.owner}::uuid returning title`;
      if (fromReview) await nextReview(`✔️ Concluída: ${short(t?.title || "", 60)}`); else await edit(`✔️ Feito — ${t?.title || orig.split("\n")[0]}`);
      return await answer("✔️ Feito"), true;
    }
    if (act === "tz") {
      const min = Math.max(5, Math.min(Number(extra) || 60, 24 * 60));
      const [t] = await sql`update jair_os.tasks set due_at = now() + make_interval(mins => ${min}), updated_at=now() where id=${id}::uuid and owner_id=${c.owner}::uuid returning title, due_at`;
      await edit(`⏱️ Adiado para ${t ? hm(t.due_at) : "+1h"} — ${t?.title || ""}`);
      return await answer("⏱️ Adiado"), true;
    }
    if (act === "tm") {
      const when = atBR(dayStart(1), 9);
      const [t] = await sql`update jair_os.tasks set due_at=${when.toISOString()}, updated_at=now() where id=${id}::uuid and owner_id=${c.owner}::uuid returning title`;
      if (fromReview) await nextReview(`📅 Prazo amanhã 9h: ${short(t?.title || "", 60)}`); else await edit(`📅 Amanhã às 9h — ${t?.title || ""}`);
      return await answer("📅 Amanhã 9h"), true;
    }
    if (act === "tx") {
      const [t] = await sql`update jair_os.tasks set status='cancelled', updated_at=now(), metadata = coalesce(metadata,'{}'::jsonb) || ${sql.json({ reviewed_at: new Date().toISOString(), review: "descartada" })}
        where id=${id}::uuid and owner_id=${c.owner}::uuid returning title`;
      await nextReview(`🗑️ Descartada: ${short(t?.title || "", 60)}`);
      return await answer("🗑️ Descartada"), true;
    }
    if (act === "tk") {
      const [t] = await sql`update jair_os.tasks set metadata = coalesce(metadata,'{}'::jsonb) || ${sql.json({ reviewed_at: new Date().toISOString(), review: "mantida" })}
        where id=${id}::uuid and owner_id=${c.owner}::uuid returning title`;
      await nextReview(`⏭️ Mantida: ${short(t?.title || "", 60)}`);
      return await answer("⏭️ Mantida"), true;
    }
    if (act === "rv") { const n = await reviewNext(); await tg("sendMessage", { chat_id: ch, text: n.text, reply_markup: n.markup }); return await answer(), true; }
    if (act === "bp") {
      const r = await payBill(id);
      if (!r) return await answer("Conta não encontrada"), true;
      await tg("sendMessage", { chat_id: ch, text: `✅ Pago: ${r.name} · ${c.brl(r.amount)} (venc. ${r.due.slice(8, 10)}/${r.due.slice(5, 7)}) — entrou nas finanças.${r.next ? `\nPróximo vencimento: ${r.next.slice(8, 10)}/${r.next.slice(5, 7)}.` : "\nConta encerrada."}` });
      return await answer("✅ Pago"), true;
    }
    if (act === "bd") {
      const [r] = await sql`update jair_os.finance_recurring_rules set active=false, updated_at=now() where id=${id}::uuid and owner_id=${c.owner}::uuid returning name`;
      await edit(`🗑️ Conta removida: ${r?.name || ""}`);
      return await answer("Removida"), true;
    }
    if (act === "bl") { const b = await billsMsg(); await tg("sendMessage", { chat_id: ch, text: b.text, reply_markup: b.markup }); return await answer(), true; }
    if (act === "ed") {
      const [e] = await sql`select * from jair_os.central_events where id=${Number(id)} and undone_at is null`;
      if (!e) return await answer("Já desfeito"), true;
      const tok = await c.gtoken();
      const r = await fetch(`https://www.googleapis.com/calendar/v3/calendars/${encodeURIComponent(e.calendar_id || "primary")}/events/${encodeURIComponent(e.google_event_id)}?sendUpdates=none`, { method: "DELETE", headers: { Authorization: `Bearer ${tok}` } });
      if (!r.ok && r.status !== 410 && r.status !== 404) return await answer(`Erro ${r.status}`), true;
      await sql`update jair_os.central_events set undone_at=now() where id=${e.id}`;
      await edit(`↩️ Removido da agenda: ${e.title}`);
      return await answer("Removido"), true;
    }
    if (act === "dy") { const v = await dayView(Number(id) || 0, "view"); await tg("sendMessage", { chat_id: ch, text: v.text, reply_markup: v.markup }); return await answer(), true; }
    return false;
  }

  return { capture, callback, dayView, agendaWeek, brief, reminders, health, healthMsg, billsMsg, reviewNext, createBill, payBill, createEvent, conflicts, items, sendOnce };
}
