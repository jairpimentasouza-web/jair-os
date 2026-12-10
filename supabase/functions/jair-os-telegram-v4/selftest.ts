// Autoteste da Central: interpretação (relógio fixo) + integração real numa transação desfeita no fim,
// com Telegram simulado (nada chega ao Jair) e Google Agenda só em leitura.
import { advanceDue, brDate, dayStart, makeCentral, nextDueFrom, parseBill, parseDate, parseEvent, type Ctx } from "./central.ts";

type Check = { teste: string; ok: boolean; detalhe?: unknown };
const hhmm = (d: Date) => new Date(d.getTime() - 3 * 3600_000).toISOString().slice(11, 16);

export async function runSelftest(d: { sql: any; centralCtx: (o?: Partial<Ctx>) => Ctx; plain: (s: string) => string }) {
  const checks: Check[] = [];
  const check = (teste: string, ok: boolean, detalhe?: unknown) => checks.push({ teste, ok, ...(ok || detalhe === undefined ? {} : { detalhe }) });
  const P = d.plain;
  const NOW = Date.parse("2026-11-28T13:00:00Z"); // sábado, 28/11/2026, 10:00 em Brasília

  // ---------- datas ----------
  check("dia começa à meia-noite de Brasília", dayStart(0, NOW).toISOString() === "2026-11-28T03:00:00.000Z");
  check("23h30 de Brasília ainda é o mesmo dia", brDate(dayStart(0, Date.parse("2026-11-29T02:30:00Z"))) === "2026-11-28");
  const DATES: [string, string][] = [["hoje", "2026-11-28"], ["amanha", "2026-11-29"], ["depois de amanha", "2026-11-30"], ["segunda", "2026-11-30"],
    ["sexta-feira", "2026-12-04"], ["sabado", "2026-12-05"], ["dia 3", "2026-12-03"], ["dia 30", "2026-11-30"], ["10/12", "2026-12-10"], ["05/01/2027", "2027-01-05"]];
  const badDates = DATES.filter(([t, want]) => { const r = parseDate(t, NOW); return !r || brDate(r) !== want; }).map(([t, w]) => `${t}→${(() => { const r = parseDate(t, NOW); return r ? brDate(r) : null; })()} (esperado ${w})`);
  check(`datas em português (${DATES.length} casos)`, !badDates.length, badDates);

  // ---------- eventos ----------
  const EV: [string, { t: string; day: string; s: string; e: string; assumed?: boolean }][] = [
    ["reunião com a coordenação quinta às 14h", { t: "Reunião com a coordenação", day: "2026-12-03", s: "14:00", e: "15:00" }],
    ["dentista amanhã 10h30", { t: "Dentista", day: "2026-11-29", s: "10:30", e: "11:30" }],
    ["consulta da Jade dia 3 das 9h às 10h30", { t: "Consulta da Jade", day: "2026-12-03", s: "09:00", e: "10:30" }],
    ["evento: formatura 12/12 às 19h por 3h", { t: "Formatura", day: "2026-12-12", s: "19:00", e: "22:00" }],
    ["/evento churrasco no sábado 13h", { t: "Churrasco", day: "2026-12-05", s: "13:00", e: "14:00" }],
    ["reunião às 14h", { t: "Reunião", day: "2026-11-28", s: "14:00", e: "15:00", assumed: true }],
    ["reunião às 8h", { t: "Reunião", day: "2026-11-29", s: "08:00", e: "09:00", assumed: true }],
    ["marcar vistoria do carro segunda 8:30", { t: "Vistoria do carro", day: "2026-11-30", s: "08:30", e: "09:30" }],
    ["conselho de classe dia 10 das 13h às 17h", { t: "Conselho de classe", day: "2026-12-10", s: "13:00", e: "17:00" }],
  ];
  const badEv = EV.filter(([t, w]) => {
    const r = parseEvent(t, P, NOW);
    return !r || r.title !== w.t || brDate(dayStart(0, r.start.getTime())) !== w.day || hhmm(r.start) !== w.s || hhmm(r.end) !== w.e || (w.assumed !== undefined && r.assumedDay !== w.assumed);
  }).map(([t]) => { const r = parseEvent(t, P, NOW); return `${t} → ${r ? `${r.title} ${brDate(dayStart(0, r.start.getTime()))} ${hhmm(r.start)}-${hhmm(r.end)}` : "nada"}`; });
  check(`eventos ditos no chat (${EV.length} casos)`, !badEv.length, badEv);
  const NOT_EV = ["lembrar de ligar pro dentista amanhã às 10h", "a prova é sexta às 10h?", "mercado 45,90 no pix", "aula com Daniel sexta 17h", "reunião com a coordenação",
    "recebi 300 de aula particular", "comprar leite", "2301 AV1: Amir 6,5", "Luisinho pagou 360 pix", "conta de luz 180 vence dia 10", "preciso ir ao banco amanhã 10h", "bom dia"];
  const falseEv = NOT_EV.filter((t) => parseEvent(t, P, NOW));
  check(`não confunde outras frases com evento (${NOT_EV.length} casos)`, !falseEv.length, falseEv);

  // ---------- contas ----------
  const BL: [string, { n: string; a: number; day: number; f: string; cat: string; next: string; once?: boolean }][] = [
    ["conta de luz 180 vence dia 10", { n: "Conta de luz", a: 180, day: 10, f: "monthly", cat: "contas", next: "2026-12-10" }],
    ["internet 99,90 todo dia 15", { n: "Internet", a: 99.9, day: 15, f: "monthly", cat: "contas", next: "2026-12-15" }],
    ["aluguel R$ 1.500 vence dia 5", { n: "Aluguel", a: 1500, day: 5, f: "monthly", cat: "moradia", next: "2026-12-05" }],
    ["IPVA 1.200 vence dia 30 só esse mês", { n: "IPVA", a: 1200, day: 30, f: "monthly", cat: "impostos_taxas", next: "2026-11-30", once: true }],
    ["fatura do cartão 2.350,40 vencimento dia 28", { n: "Fatura do cartão", a: 2350.4, day: 28, f: "monthly", cat: "dividas", next: "2026-11-28" }],
    ["netflix 55,90 todo mês dia 20", { n: "Netflix", a: 55.9, day: 20, f: "monthly", cat: "assinaturas", next: "2026-12-20" }],
    ["plano de saúde 640 vence todo dia 31", { n: "Plano de saúde", a: 640, day: 31, f: "monthly", cat: "saude", next: "2026-11-30" }],
  ];
  const badBl = BL.filter(([t, w]) => { const b = parseBill(t, P, NOW); return !b || b.name !== w.n || b.amount !== w.a || b.day !== w.day || b.frequency !== w.f || b.category !== w.cat || b.nextDue !== w.next || (w.once !== undefined && b.once !== w.once); })
    .map(([t]) => `${t} → ${JSON.stringify(parseBill(t, P, NOW))}`);
  check(`contas a pagar ditas no chat (${BL.length} casos)`, !badBl.length, badBl);
  const NOT_BL = ["mercado 45,90 no pix", "a conta de luz vence quando?", "paguei a conta de luz 180", "recebi 300 de aula particular", "reunião dia 10 às 14h"];
  const falseBl = NOT_BL.filter((t) => parseBill(t, P, NOW));
  check(`não confunde gasto/pergunta com conta (${NOT_BL.length} casos)`, !falseBl.length, falseBl);
  const ADV: [string, string, number, string][] = [["2026-01-31", "monthly", 31, "2026-02-28"], ["2026-12-10", "monthly", 10, "2027-01-10"], ["2026-11-28", "weekly", 0, "2026-12-05"],
    ["2026-02-28", "monthly", 31, "2026-03-31"], ["2026-05-20", "annual", 20, "2027-05-20"], ["2026-11-15", "quarterly", 15, "2027-02-15"]];
  const badAdv = ADV.filter(([i, f, dd, w]) => advanceDue(i, f, dd) !== w).map(([i, f, dd, w]) => `${i} ${f} → ${advanceDue(i, f, dd)} (esperado ${w})`);
  check("próximo vencimento (fim de mês, virada de ano)", !badAdv.length && nextDueFrom(28, NOW) === "2026-11-28" && nextDueFrom(27, NOW) === "2026-12-27", badAdv);

  // ---------- integração (transação desfeita) ----------
  const probe: Record<string, unknown> = {};
  let rolledBack = false;
  try {
    await d.sql.begin(async (tx: any) => {
      const sent: { m: string; p: any }[] = [];
      const fakeTg = async (m: string, p: any) => { sent.push({ m, p }); if (m === "getWebhookInfo") return { pending_update_count: 0 }; return { message_id: 900000 + sent.length }; };
      const ctx = d.centralCtx({ sql: tx, tg: fakeTg });
      const cen = makeCentral(ctx);
      const texts = () => sent.filter((x) => x.m === "sendMessage" || x.m === "editMessageText").map((x) => String(x.p.text || ""));
      const cq = (data: string) => ({ id: "selftest", data, message: { chat: { id: 1 }, message_id: 1, text: "" } });

      // contas: cadastrar → listar → pagar → próximo vencimento
      const bd = parseBill("conta autoteste central 123,45 vence dia 10", P)!;
      const bid = await cen.createBill(bd, "autoteste");
      const bm = await cen.billsMsg();
      check("conta cadastrada aparece em /contas", bm.text.includes("autoteste central"), bm.text.slice(0, 200));
      const paid = await cen.payBill(bid);
      const [t1] = await tx`select amount::float a, transaction_type tt, recurring_rule_id::text rr from jair_os.finance_transactions where id=${paid!.tx}::uuid`;
      const [r1] = await tx`select next_due_date::text nd, active from jair_os.finance_recurring_rules where id=${bid}::uuid`;
      check("pagar conta lança a despesa e avança o vencimento", t1?.a === 123.45 && t1.tt === "expense" && t1.rr === bid && r1.nd === advanceDue(bd.nextDue, "monthly", 10) && r1.active === true, { t1, r1 });

      // lembrete de tarefa na hora, sem repetir, e botões
      const [tk] = await tx`insert into jair_os.tasks(owner_id,title,status,priority,due_at,source_type) values(${ctx.owner}::uuid,'Autoteste lembrete central','inbox',2, now() + interval '2 minutes','selftest') returning id`;
      const rm1 = await cen.reminders(), rm2 = await cen.reminders();
      check("lembrete sai na hora e não repete", rm1.sent >= 1 && rm2.sent === 0 && texts().some((t) => t.includes("Autoteste lembrete central")), { rm1, rm2 });
      await cen.callback(cq(`ja:tz:${tk.id}:60`));
      const [tz] = await tx`select extract(epoch from (due_at - now()))::int s from jair_os.tasks where id=${tk.id}`;
      check("botão +1h adia a tarefa", tz.s > 3500 && tz.s < 3700, tz);
      const rm3 = await cen.reminders();
      check("tarefa adiada não dispara antes da hora", rm3.sent === 0);
      await cen.callback(cq(`ja:td:${tk.id}`));
      const [td] = await tx`select status from jair_os.tasks where id=${tk.id}`;
      check("botão Feito conclui a tarefa", td.status === "done");

      // visão do dia, briefings e semana (Google real, só leitura)
      const v0 = await cen.dayView(0, "view"), v1 = await cen.dayView(1, "view"), mo = await cen.dayView(0, "morning"), ev = await cen.dayView(0, "evening"), wk = await cen.agendaWeek(7);
      const all = [v0.text, v1.text, mo.text, ev.text, wk.text];
      check("dia de hoje tem agenda, tarefas e dinheiro", v0.text.includes("📅 Agenda") && v0.text.includes("✅ Tarefas") && v0.text.includes("💰 Dinheiro"), v0.text.slice(0, 300));
      check("briefing da manhã e fechamento da noite montam", mo.text.startsWith("☀️") && ev.text.startsWith("🌙") && ev.text.includes("📅 Amanhã"), [mo.text.slice(0, 120), ev.text.slice(0, 160)]);
      check("nenhum texto com undefined/NaN/null", !all.some((t) => /undefined|NaN|\bnull\b/.test(t)), all.filter((t) => /undefined|NaN|\bnull\b/.test(t)).map((t) => t.slice(0, 200)));
      check("mensagens cabem no Telegram (< 4096)", all.every((t) => t.length < 4096), all.map((t) => t.length));
      const cbs = [v0, mo, ev].flatMap((x: any) => (x.markup?.inline_keyboard || []).flat().map((b: any) => b.callback_data).filter(Boolean));
      check("botões dentro do limite de 64 bytes", cbs.every((s: string) => new TextEncoder().encode(s).length <= 64), cbs);
      const ag = await cen.items(dayStart(0), dayStart(7));
      probe.google = ag.gerr || "ok";
      check("Google Agenda responde", !ag.gerr, ag.gerr);
      const dupAulas = ag.list.filter((i: any) => i.kind === "aula").map((i: any) => i.aula.id);
      check("aula do ProfGestor não aparece duplicada na agenda", new Set(dupAulas).size === dupAulas.length);

      // chat de ponta a ponta
      const before = sent.length;
      const c1 = await cen.capture({ chat: 1, message_id: 0, text: "conta autoteste dois 10 vence dia 12" });
      const c2 = await cen.capture({ chat: 1, message_id: 0, text: "/hoje" });
      const c3 = await cen.capture({ chat: 1, message_id: 0, text: "/contas" });
      const c4 = await cen.capture({ chat: 1, message_id: 0, text: "me explica a lei de Ohm" });
      const c5 = await cen.capture({ chat: 1, message_id: 0, text: "mercado 45,90 no pix" });
      const c6 = await cen.capture({ chat: 1, message_id: 0, text: "/revisar" });
      const c7 = await cen.capture({ chat: 1, message_id: 0, text: "lembrar de ligar pro banco amanhã às 10h" });
      check("chat: conta, /hoje, /contas e /revisar respondem", c1.kind === "conta" && c2.kind === "dia_hoje" && c3.kind === "contas" && c6.kind === "revisar" && sent.length - before >= 4, [c1, c2, c3, c6]);
      check("chat: conversa, gasto e tarefa seguem para o porteiro/assistente", !c4.handled && !c5.handled && !c7.handled, [c4, c5, c7]);
      const dry = await cen.createEvent(parseEvent("dentista amanhã 10h30", P)!, "autoteste", true);
      check("evento vai para o Google com fuso de Brasília", /T10:30:00-03:00$/.test((dry as any).body.start.dateTime) && (dry as any).body.start.timeZone === "America/Sao_Paulo", (dry as any).body);

      // revisão do backlog
      const [old] = await tx`insert into jair_os.tasks(owner_id,title,status,priority,source_type,created_at) values(${ctx.owner}::uuid,'Autoteste revisão antiga','inbox',1,'event_engine', now() - interval '400 days') returning id`;
      await tx`update jair_os.tasks set metadata = coalesce(metadata,'{}'::jsonb) || ${tx.json({ reviewed_at: new Date().toISOString() })} where owner_id=${ctx.owner}::uuid and due_at < now() and status = any(${["inbox", "planned", "in_progress", "waiting"]}::text[])`;
      const rv = await cen.reviewNext();
      check("revisão começa pelas vencidas e automáticas mais antigas", rv.text.includes("Autoteste revisão antiga") || /prazo/.test(rv.text), rv.text.slice(0, 160));
      await cen.callback(cq(`ja:tk:${old.id}`));
      const [kept] = await tx`select metadata->>'review' r from jair_os.tasks where id=${old.id}`;
      const rv2 = await cen.reviewNext();
      check("Manter marca como revisada e passa para a próxima", kept.r === "mantida" && !rv2.text.includes("Autoteste revisão antiga"));

      // diagnóstico
      const h = await cen.health({ notify: false });
      probe.health = h.checks.map((x: any) => `${x.ok ? "ok" : "FALHA"} ${x.nome}: ${x.info}`);
      check("diagnóstico roda todos os pontos", h.checks.length >= 7, probe.health);
      throw new Error("rollback_selftest");
    });
  } catch (e) {
    const m = e instanceof Error ? e.message : String(e);
    if (m === "rollback_selftest") rolledBack = true; else check("integração sem exceções", false, m);
  }
  const [leak] = await d.sql`select (select count(*) from jair_os.tasks where title like 'Autoteste % central' or title='Autoteste revisão antiga')::int t,
    (select count(*) from jair_os.finance_recurring_rules where name ilike 'conta autoteste%')::int b`;
  check("teste não deixou rastros", rolledBack && leak.t === 0 && leak.b === 0, leak);
  const falhas = checks.filter((x) => !x.ok);
  return { ok: falhas.length === 0, total: checks.length, falhas: falhas.length, checks: falhas.length ? checks : checks.map((x) => x.teste), probe };
}
