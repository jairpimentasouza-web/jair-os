// Jair OS — porteiro do chat do Telegram: captura instantânea (sem IA, sem custo) de gastos, entradas, tarefas,
// itens de lista, consultas e notas escolares. O que não for reconhecido segue para o assistente de conversa.
import { hubOp, parseMoney, parseTasks, todayBR } from "./hub.ts";
import { parseGrades, plain } from "./parser.ts";

type Sql = any;
type TG = (method: string, payload: unknown) => Promise<any>;
export type ChatCtx = { owner: string; user: number; chat: number; message_id: number; text: string; update_id?: number | null; update?: any; source: "text" | "voice" };
type Deps = {
  sql: Sql; tg: TG; appUrl: string;
  saveBatch: (w: any, a: any) => Promise<any>;
  forwardToAssistant: (update: any) => Promise<void>;
};

const brl = (n: number) => Number(n || 0).toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
const dm = (iso: string) => { const [y, m, d] = String(iso).slice(0, 10).split("-"); return `${d}/${m}`; };
const hojeIso = () => todayBR().toISOString().slice(0, 10);
const QUESTION = /\?\s*$/;

// ---------------- classificação ----------------
export type Intent =
  | { kind: "fin"; text: string }
  | { kind: "task"; text: string; ambiguous?: boolean }
  | { kind: "list"; list: string | null; text: string }
  | { kind: "q_fin"; period: "hoje" | "semana" | "mes" }
  | { kind: "q_task"; when: "hoje" | "amanha" | "todas" }
  | { kind: "q_list"; list: string | null }
  | { kind: "grades"; text: string };

const DATE_WORD = /\b(hoje|amanha|depois de amanha|segunda|terca|quarta|quinta|sexta|sabado|domingo|dia \d{1,2}|\d{1,2}\/\d{1,2}|as \d{1,2}|\d{1,2}h|semana que vem|proxima semana)\b/;
const ASSESS = /\b(av\s?1|av\s?2|av um|av dois|eo|teste|prova|recuperacao|re|ponto extra)\b/;

export function classify(raw: string, listNames: string[] = []): Intent | null {
  const t = String(raw || "").trim();
  if (!t || t.length > 600) return null;
  const p = plain(t).replace(/\s+/g, " ");
  const hasDigit = /\d/.test(p);
  let m: RegExpMatchArray | null;
  // 1) atalhos explícitos: /g, g:, gasto:, /e, entrada:, /t, tarefa:, /l, lista:
  const FIN = "g|gasto|gastos|despesa|saida|saída", INC = "e|entrada|receita|ganho", TSK = "t|tarefa|todo|afazer", LST = "l|lista|item|itens";
  const explicit = (alts: string) => t.match(new RegExp(`^(?:\\/(?:${alts})(?:@\\w+)?\\s+|(?:${alts})\\s*:\\s*)(.+)$`, "is"));
  if ((m = explicit(FIN))) return { kind: "fin", text: m[1] };
  if ((m = explicit(INC))) return { kind: "fin", text: /\b(recebi|ganhei|entrou)\b/i.test(m[1]) ? m[1] : `recebi ${m[1]}` };
  if ((m = explicit(TSK))) return { kind: "task", text: m[1] };
  m = t.match(/^(?:\/lista(?:@\w+)?\s+|lista\s+)(?:d[aoe]s?\s+)?([\p{L}\d ]{2,30}?)\s*:\s*(.+)$/isu);
  if (m) return { kind: "list", list: m[1].trim(), text: m[2] };
  if ((m = explicit(LST))) return { kind: "list", list: null, text: m[1] };
  // 2) consultas
  if (/^\/(saldo|financas|gastos)(@\w+)?$/.test(p)) return { kind: "q_fin", period: "mes" };
  if (!hasDigit && (/^(qual (e |eh )?(o )?(meu )?)?saldo( do mes)?\??$/.test(p) || /^(quanto (eu )?(ja )?gastei|meus gastos|gastos|resumo financeiro|resumo do mes|financas|como (estao|tao) (as )?(minhas )?financas)\b/.test(p)) && p.split(" ").length <= 9) {
    return { kind: "q_fin", period: /\bhoje\b/.test(p) ? "hoje" : /\bsemana\b/.test(p) ? "semana" : "mes" };
  }
  if (/^\/(tarefas|pendencias|hoje|amanha)(@\w+)?$/.test(p) || /^((minhas|as|quais (sao )?(as )?(minhas )?) ?)?(tarefas|pendencias)( de hoje| pra hoje| para hoje| de amanha| pra amanha| abertas| pendentes| da semana)?\??$/.test(p) ||
      /^(o que|oq|que) (eu )?(tenho|tem) (pra|para|de) ?(fazer )?(hoje|amanha)\??$/.test(p) || /^(agenda|tarefas) (de|pra|para) (hoje|amanha)\??$/.test(p)) {
    return { kind: "q_task", when: /amanha/.test(p) ? "amanha" : /hoje/.test(p) ? "hoje" : "todas" };
  }
  m = p.match(/^(?:\/lista(?:@\w+)?|(?:ver|mostra|mostrar|abre|abrir|cade)\s+(?:a\s+)?(?:minha\s+)?lista|(?:a\s+|minha\s+)?lista|\/listas)(?:\s+d[aoe]s?)?\s*([a-z0-9 ]{2,30})?\??$/);
  if (m) return { kind: "q_list", list: m[1] ? m[1].trim() : null };
  // 3) notas escolares: turma (código ou série) + avaliação + valores
  const head = p.slice(0, 80);
  const lead = p.replace(/^((notas?|lancar|lanca|lance|corrigir|corrige|corrija|alterar|altera|altere|mudar|muda|mude|trocar|troca|mater|legacy|turma|da|do|de|na|no|a|o)\s+)+/, "");
  if (/^((2101|2201|2301)\b|(primeira|segunda|terceira|1a|2a|3a|1ª|2ª|3ª)\s+serie\b|(av\s?1|av\s?2|eo|teste|prova|recuperacao|ponto extra)\b)/.test(lead) &&
      /(\b(2101|2201|2301)\b|(^|\s)(primeira|segunda|terceira|1a|2a|3a|1ª|2ª|3ª)\s+serie\b)/.test(head) && ASSESS.test(head) &&
      /\p{L}{2,}\s*(-|:|=)?\s*(\d|um\b|dois\b|tres\b|quatro\b|cinco\b|seis\b|sete\b|oito\b|nove\b|dez\b|zero\b|faltou\b)/u.test(p.slice(lead === p ? 0 : 0)) && !/\b(vai|vou|sera|quando|qual|quantos?)\b/.test(head)) {
    return { kind: "grades", text: t };
  }
  if (QUESTION.test(t)) return null; // perguntas vão para o assistente
  // 4) prefixo por palavra seguido de espaço ("gasto 50 uber", "tarefa ligar banco")
  if ((m = t.match(/^(?:gasto|gastei|despesa)\s+(.+)$/is)) && hasDigit) return { kind: "fin", text: m[1] };
  if ((m = t.match(/^(?:entrada|receita)\s+(.+)$/is)) && hasDigit) return { kind: "fin", text: `recebi ${m[1]}` };
  if ((m = t.match(/^(?:tarefa|afazer)\s+(.+)$/is))) return { kind: "task", text: m[1] };
  // 5) lista implícita
  m = t.match(/^(?:adiciona(?:r)?|coloca(?:r)?|p[õo]e|bota(?:r)?|inclui(?:r)?|acrescenta(?:r)?|anota(?:r)?)\s+(.+?)\s+(?:na|à|a|no)\s+lista(?:\s+d[aoe]s?)?\s+(.+)$/i);
  if (m) return { kind: "list", list: m[2].trim(), text: m[1] };
  m = t.match(/^(?:adiciona(?:r)?|coloca(?:r)?|p[õo]e|bota(?:r)?|inclui(?:r)?|acrescenta(?:r)?)\s+(.+?)\s+(?:na|à|a|no)\s+(?:minha\s+)?lista$/i);
  if (m) return { kind: "list", list: null, text: m[1] };
  m = t.match(/^([\p{L}\d ]{2,30}?)\s*:\s*(.+)$/su);
  if (m && listNames.some((n) => plain(n) === plain(m![1]).trim())) return { kind: "list", list: m[1].trim(), text: m[2] };
  m = t.match(/^(?:comprar|compra|falta|faltando|acabou(?: o| a)?)\s+(.+)$/i);
  if (m && !/r\$|\breais\b|\d+[.,]\d{2}\b/.test(p) && p.split(" ").length <= 20) {
    if (DATE_WORD.test(p)) return { kind: "task", text: t };
    return { kind: "list", list: "Mercado", text: m[1] };
  }
  // 6) tarefa implícita
  if (/^(lembrar|lembra|lembre|me lembr[ae]|nao esquecer|nao esquece|nao me deixa esquecer|anota(r)? (a |uma |essa )?tarefa|agendar|marcar)\b/.test(p)) {
    return { kind: "task", text: t.replace(/^(lembrar|lembra|lembre(-me)?|me lembr[ae]|n[ãa]o (me deixa )?esquec(er|e))\s+(de\s+|que\s+|da\s+|do\s+)?/i, "").replace(/^anotar?\s+(a |uma |essa )?tarefa\s*:?\s*/i, "") };
  }
  if (/^(preciso|tenho que|tenho de|devo|vou ter que)\b/.test(p) && DATE_WORD.test(p) && p.split(" ").length <= 16) {
    return { kind: "task", text: t.replace(/^(preciso|tenho que|tenho de|devo|vou ter que)\s+(de\s+)?/i, ""), ambiguous: true };
  }
  // 7) gasto/entrada implícito: cada parte tem valor e algo claramente financeiro
  if (t.length <= 260 && !/%/.test(p) && (hasDigit || /\b(reais|real|contos?)\b/.test(p))) {
    const items = parseMoney(t);
    const money = /r\$|\b(reais|real|contos?|centavos)\b|\d+,\d{2}\b/.test(p);
    const verb = /\b(gastei|paguei|comprei|custou|recebi|ganhei|entrou|caiu|pix|credito|debito|dinheiro|boleto)\b/.test(p);
    const ok = items.length > 0 && items.length <= 12 && items.every((i) => i.amount != null && i.amount > 0 && plain(i.raw).split(" ").length <= 10 &&
      (i.type === "income" ? (verb || money) : (i.category !== "outros_gastos" || i.method || verb || money)));
    if (ok) return { kind: "fin", text: t };
  }
  return null;
}

// ---------------- teclados ----------------
type Btn = { text: string; data?: string; web?: string };
const kb = (rows: Btn[][]) => ({
  inline_keyboard: rows.map((r) => r.map((b) => (b.web ? { text: b.text, web_app: { url: b.web } } : { text: b.text, callback_data: b.data }))),
});

export function makeChat(d: Deps) {
  const { sql, tg } = d;
  const w = (owner: string, user: number) => ({ owner, tgUser: user, firstName: "" });

  async function saveCapture(c: ChatCtx, kind: string, payload: unknown) {
    const origin = { update: c.source === "text" ? (c.update || null) : null, voice: c.source === "voice" ? { update_id: c.update_id, user: c.user, message_id: c.message_id } : null };
    const [r] = await sql`insert into jair_os.chat_captures(owner_id,kind,chat_id,user_message_id,update_id,source,text,payload)
      values(${c.owner}::uuid,${kind},${c.chat},${c.message_id || null},${c.update_id || null},${c.source},${c.text.slice(0, 2000)},${sql.json({ ...(payload as any), origin })}) returning id`;
    (c as any).saved = true;
    return String(r.id);
  }
  async function reply(c: ChatCtx, cid: string | null, text: string, markup?: unknown) {
    if (c.source === "voice") text = `🎙️ “${c.text.slice(0, 300)}”\n\n${text}`;
    const msg = await tg("sendMessage", { chat_id: c.chat, text, reply_markup: markup, reply_parameters: c.message_id ? { message_id: c.message_id, allow_sending_without_reply: true } : undefined, link_preview_options: { is_disabled: true } });
    if (cid) await sql`update jair_os.chat_captures set bot_message_id=${msg.message_id}, updated_at=now() where id=${cid}::uuid`;
    return msg;
  }
  const react = (c: ChatCtx, emoji: string) => c.message_id ? tg("setMessageReaction", { chat_id: c.chat, message_id: c.message_id, reaction: [{ type: "emoji", emoji }] }).catch(() => {}) : Promise.resolve();

  async function categories(owner: string) {
    return await sql`select id, kind, slug, name, icon from jair_os.finance_categories where owner_id=${owner}::uuid and enabled is not false and kind in ('expense','income') order by kind, sort_order nulls last, name`;
  }

  // ---------- gastos e entradas ----------
  async function doFin(c: ChatCtx, text: string) {
    const items = parseMoney(text).filter((i) => i.amount && i.amount > 0);
    if (!items.length) return false;
    const r: any = await hubOp(sql, w(c.owner, c.user), "fin_add", { items, channel: "telegram_chat" });
    const cats = await categories(c.owner);
    const bySlug = new Map(cats.map((x: any) => [x.slug, x]));
    const cid = await saveCapture(c, "fin", { ids: r.ids, items });
    const lines = items.map((i) => {
      const cat: any = bySlug.get(i.category);
      return `${i.type === "income" ? "💵 +" : "💸 −"} ${brl(i.amount!)} · ${i.description}\n   ${cat ? `${cat.icon || ""} ${cat.name}` : "Outros"}${i.method ? " · " + i.method : ""} · ${i.date === hojeIso() ? "hoje" : dm(i.date)}`;
    });
    const s = r.resumo;
    const head = items.length === 1 ? (items[0].type === "income" ? "💵 Entrada salva" : "💰 Gasto salvo") : `💰 ${items.length} lançamentos salvos`;
    const rows: any[] = [[{ text: "↩️ Desfazer", data: `jc:undo:${cid}` }, { text: "📅 Foi ontem", data: `jc:ontem:${cid}` }]];
    if (items.length === 1) rows[0].push({ text: "🏷️ Categoria", data: `jc:cat:${cid}` });
    rows.push([{ text: "🤖 Era conversa", data: `jc:assist:${cid}` }, { text: "📊 Finanças", web: `${d.appUrl}?m=financas` }]);
    await react(c, "👌");
    await reply(c, cid, `${head}\n${lines.join("\n")}\n\nMês: entradas ${brl(s.receitas)} · gastos ${brl(s.despesas)} · saldo ${brl(s.saldo)}`, kb(rows));
    return true;
  }

  // ---------- tarefas ----------
  async function doTask(c: ChatCtx, text: string, ambiguous?: boolean) {
    const r: any = await hubOp(sql, w(c.owner, c.user), "task_add", { text, channel: "telegram_chat" });
    const ids = r.criadas.map((x: any) => String(x.id));
    const cid = await saveCapture(c, "task", { ids });
    const lines = r.criadas.map((x: any) => `• ${x.title}${x.due_at ? "\n   📅 " + new Date(x.due_at).toLocaleString("pt-BR", { timeZone: "America/Sao_Paulo", weekday: "short", day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" }) : ""}${x.priority >= 4 ? " · 🔴 urgente" : x.priority === 3 ? " · 🟠 importante" : ""}`);
    const rows: any[] = [[{ text: "✔️ Concluir", data: `jc:done:${cid}` }, { text: "📅 Amanhã", data: `jc:amanha:${cid}` }, { text: "↩️ Desfazer", data: `jc:undo:${cid}` }]];
    rows.push([{ text: ambiguous ? "🤖 Não era tarefa" : "🤖 Era conversa", data: `jc:assist:${cid}` }, { text: "✅ Tarefas", web: `${d.appUrl}?m=tarefas` }]);
    await react(c, "✍");
    await reply(c, cid, `✅ ${ids.length > 1 ? ids.length + " tarefas criadas" : "Tarefa criada"}\n${lines.join("\n")}`, kb(rows));
    return true;
  }

  // ---------- listas ----------
  async function findOrCreateList(owner: string, name: string | null) {
    const ls = await sql`select id, name, icon from jair_os.user_lists where owner_id=${owner}::uuid and not archived order by sort_order, name`;
    if (!name) return ls[0] || null;
    const want = plain(name).replace(/^(d[aoe]s?)\s+/, "");
    const hit = ls.find((l: any) => plain(l.name) === want) || ls.find((l: any) => plain(l.name).startsWith(want) || want.startsWith(plain(l.name)));
    if (hit) return hit;
    const r: any = await hubOp(sql, { owner, tgUser: 0, firstName: "" }, "list_create", { name: name.charAt(0).toUpperCase() + name.slice(1) });
    return r.lista;
  }
  async function listMessage(owner: string, list: any) {
    const items = await sql`select id, text, qty, done from jair_os.user_list_items where list_id=${list.id}::uuid and (not done or done_at > now() - interval '2 days') order by done, created_at limit 30`;
    const open = items.filter((i: any) => !i.done).length;
    const rows: Btn[][] = items.map((i: any) => [{ text: `${i.done ? "✅" : "⬜"} ${i.text}${i.qty ? " (" + i.qty + ")" : ""}`.slice(0, 60), data: `jc:li:${i.id}` }]);
    rows.push([{ text: "🧹 Limpar marcados", data: `jc:lclear:${list.id}` }, { text: "📝 Abrir", web: `${d.appUrl}?m=listas` }]);
    return { text: `${list.icon || "📝"} ${list.name} · ${open} item(ns)${items.length ? "\nToque para marcar ✅" : "\n(vazia)"}`, markup: kb(rows) };
  }
  async function doList(c: ChatCtx, listName: string | null, text: string) {
    const list = await findOrCreateList(c.owner, listName);
    if (!list) return false;
    const r: any = await hubOp(sql, w(c.owner, c.user), "list_add", { list_id: list.id, text });
    const ids: string[] = r.ids || [];
    const cid = await saveCapture(c, "list", { list_id: list.id, ids });
    const msg = await listMessage(c.owner, list);
    msg.markup.inline_keyboard.unshift([{ text: `↩️ Desfazer (${r.adicionados})`, callback_data: `jc:undo:${cid}` }, { text: "🤖 Era conversa", callback_data: `jc:assist:${cid}` }] as any);
    await react(c, "👌");
    await reply(c, cid, `➕ ${r.adicionados} item(ns) em ${list.name}\n\n${msg.text}`, msg.markup);
    return true;
  }

  // ---------- consultas ----------
  async function qFin(c: ChatCtx, period: string) {
    const s: any = await hubOp(sql, w(c.owner, c.user), "fin_summary", {});
    let head = `📊 ${s.mes_label}\nEntradas ${brl(s.receitas)}\nGastos ${brl(s.despesas)}\nSaldo ${brl(s.saldo)}`;
    if (period !== "mes") {
      const since = period === "hoje" ? hojeIso() : new Date(todayBR().getTime() - 6 * 86400_000).toISOString().slice(0, 10);
      const [x] = await sql`select coalesce(sum(amount) filter (where transaction_type='expense'),0)::numeric(14,2) g, coalesce(sum(amount) filter (where transaction_type='income'),0)::numeric(14,2) e, count(*)::int n
        from jair_os.finance_transactions where owner_id=${c.owner}::uuid and status<>'cancelled' and occurred_at >= ${since + "T00:00:00-03:00"}::timestamptz`;
      head = `📊 ${period === "hoje" ? "Hoje" : "Últimos 7 dias"}: gastos ${brl(Number(x.g))} · entradas ${brl(Number(x.e))} (${x.n} lançamentos)\n\n` + head;
    }
    const top = s.por_categoria.filter((x: any) => x.tipo === "expense").slice(0, 5).map((x: any) => `${x.icone} ${x.nome}: ${brl(x.total)}`).join("\n");
    await reply(c, null, head + (top ? `\n\nMaiores gastos:\n${top}` : ""), kb([[{ text: "📊 Abrir Finanças", web: `${d.appUrl}?m=financas` }]]));
    return true;
  }
  async function qTask(c: ChatCtx, when: string) {
    const r: any = await hubOp(sql, w(c.owner, c.user), "task_list", {});
    const end = new Date(todayBR().getTime() + (when === "amanha" ? 2 : 1) * 86400_000 + 3 * 3600_000);
    const start = new Date(todayBR().getTime() + (when === "amanha" ? 1 : 0) * 86400_000 + 3 * 3600_000);
    let list = r.tarefas as any[];
    if (when === "hoje") list = list.filter((t) => t.due_at && new Date(t.due_at) < end);
    if (when === "amanha") list = list.filter((t) => t.due_at && new Date(t.due_at) >= start && new Date(t.due_at) < end);
    list = list.slice(0, 12);
    const title = when === "hoje" ? "📅 Hoje (inclui atrasadas)" : when === "amanha" ? "📅 Amanhã" : `✅ Tarefas abertas (${r.contagem.abertas})`;
    const rows: Btn[][] = list.map((t) => [{ text: `⬜ ${t.title}`.slice(0, 60), data: `jc:td:${t.id}` }]);
    rows.push([{ text: "✅ Abrir Tarefas", web: `${d.appUrl}?m=tarefas` }]);
    await reply(c, null, list.length ? `${title}\nToque para concluir:` : `${title}\nNada aqui. 🎉`, kb(rows));
    return true;
  }
  async function qList(c: ChatCtx, name: string | null) {
    const list = await findOrCreateList(c.owner, name);
    if (!list) return false;
    const msg = await listMessage(c.owner, list);
    await reply(c, null, msg.text, msg.markup);
    return true;
  }

  // ---------- notas escolares ----------
  const ORD: Record<string, string> = { primeira: "1", "1a": "1", "1ª": "1", segunda: "2", "2a": "2", "2ª": "2", terceira: "3", "3a": "3", "3ª": "3" };
  const akey = (x: string) => plain(x).replace(/\bum\b/g, "1").replace(/\bdois\b/g, "2").replace(/[^a-z0-9]/g, "");
  async function doGrades(c: ChatCtx, text: string) {
    const p = plain(text);
    const classes = await sql`select id, school, class_key, label, system, assessments, metadata from jair_os.school_classes where owner_id=${c.owner}::uuid and active`;
    const code = p.match(/\b(2101|2201|2301)\b/);
    const ser = p.match(/\b(primeira|segunda|terceira|1a|2a|3a|1ª|2ª|3ª)\s+serie\b/);
    const am = p.slice(0, 80).match(ASSESS);
    if (!am) return false;
    let cands = classes as any[];
    if (code) cands = cands.filter((x) => x.class_key === code[1]);
    else if (ser) {
      const serie = Number(ORD[ser[1]]);
      cands = cands.filter((x) => Number((x.metadata || {}).serie || x.class_key) === serie);
      if (/\blegacy\b/.test(p)) cands = cands.filter((x) => x.school === "legacy");
      if (/\bmater\b/.test(p)) cands = cands.filter((x) => x.school === "mater");
    }
    cands = cands.filter((x) => (x.assessments || []).some((a: any) => akey(a.key) === akey(am[1]) || akey(a.label) === akey(am[1])));
    if (cands.length !== 1) {
      await reply(c, null, `Não consegui saber a turma/avaliação com certeza (${cands.length} opções). Diga, por exemplo: "2301 AV1: Amir 6,5, Sara 5" ou "Mater terceira série teste: Sofia 2,5".`);
      return true;
    }
    const cls = cands[0];
    const a = (cls.assessments || []).find((x: any) => akey(x.key) === akey(am[1]) || akey(x.label) === akey(am[1]));
    // remove o cabeçalho (turma, série, avaliação, escola) e mantém só os alunos
    let body = text.replace(/^(?:\s*(?:notas?|lan[çc]ar|lan[çc]a|lance|corrigir|corrige|corrija|alterar|altera|altere|mudar|muda|mude|trocar|troca|turma|da|do|de|na|no|mater|legacy|s[ée]rie|primeira|segunda|terceira|[123][aª]|2101|2201|2301|av\s?1|av\s?2|av um|av dois|eo|teste|prova|recupera[çc][ãa]o|re|ponto extra)(?=[\s,:;.\-]|$)[\s,:;.\-]*)+/i, "");
    const items = parseGrades(body);
    if (!items.length) return false;
    const roster = await sql`select number, official_name from jair_os.school_roster where class_id=${cls.id}::uuid and active order by number nulls last, official_name`;
    const officials = roster.map((x: any) => String(x.official_name));
    const byNum = new Map(roster.filter((x: any) => x.number != null).map((x: any) => [Number(x.number), String(x.official_name)]));
    const spoken = items.map((it) => it.number != null ? (byNum.get(it.number) || `#${it.number}`) : it.spoken);
    const [m] = await sql`select jair_os.jos_match_roster(${c.owner}::uuid, ${cls.school}, ${cls.class_key}, ${sql.json(spoken)}, ${sql.json(officials)}) r`;
    const linhas = (m.r.itens || []).map((it: any, i: number) => ({
      ditado: it.ditado, oficial: ["exato", "apelido", "provavel"].includes(it.status) ? it.oficial : null, status: it.status,
      candidatos: (it.candidatos || []).slice(0, 3).map((x: any) => x.oficial), valor: items[i]?.value ?? null, ausente: Boolean(items[i]?.absent),
    }));
    const max = Number(a.max);
    const cid = await saveCapture(c, "grades", { class_id: cls.id, label: a.key, max, linhas });
    await react(c, "✍");
    const msg = gradesMessage(cid, cls, a, linhas);
    await reply(c, cid, msg.text, msg.markup);
    return true;
  }
  function gradesMessage(cid: string, cls: any, a: any, linhas: any[]) {
    const max = Number(a.max);
    const lines = linhas.map((l, i) => {
      const val = l.ausente ? (cls.school === "legacy" ? "falta (−2)" : "falta (em branco)") : l.valor == null ? "sem nota" : String(l.valor).replace(".", ",");
      const over = !l.ausente && l.valor != null && l.valor > max;
      return l.oficial ? `${over ? "⚠️" : l.status === "provavel" ? "🟡" : "✔️"} ${l.oficial} — ${val}${l.status === "provavel" ? ` (“${l.ditado}”)` : ""}${over ? ` acima do máx ${max}` : ""}`
        : `❓ “${l.ditado}” — ${val}: escolha abaixo (${i + 1})`;
    });
    const pend = linhas.filter((l) => !l.oficial || (!l.ausente && (l.valor == null || l.valor > max)));
    const rows: any[] = [];
    linhas.forEach((l, i) => {
      if (!l.oficial && rows.length < 6) {
        rows.push([...l.candidatos.slice(0, 2).map((o: string, k: number) => ({ text: `${i + 1}: ${o.split(" ").slice(0, 2).join(" ")}`, data: `jc:gp:${cid}:${i}:${k}` })), { text: `${i + 1}: ignorar`, data: `jc:gp:${cid}:${i}:x` }]);
      }
    });
    if (!pend.length && linhas.some((l) => l.oficial)) rows.push([{ text: `⚡ Lançar ${linhas.filter((l) => l.oficial).length} notas agora`, data: `jc:launch:${cid}` }]);
    rows.push([{ text: "✖️ Cancelar", data: `jc:undo:${cid}` }, { text: "📝 Revisar no app", web: `${d.appUrl}?m=escola` }]);
    const sys = cls.system === "activesoft" ? "ActiveSoft" : "Unimestre";
    return { text: `📝 ${a.label} · ${cls.label} (${sys})\n${lines.join("\n")}${pend.length ? `\n\nResolva ${pend.length} pendência(s) para liberar o lançamento.` : "\n\nConfira e toque em ⚡ Lançar."}`, markup: { inline_keyboard: rows.map((r: any[]) => r.map((b) => b.web ? { text: b.text, web_app: { url: b.web } } : { text: b.text, callback_data: b.data })) } };
  }

  // ---------- entrada principal ----------
  async function capture(c: ChatCtx): Promise<{ handled: boolean; kind?: string }> {
    if (c.update_id) {
      const dup = await sql`select 1 from jair_os.chat_captures where owner_id=${c.owner}::uuid and update_id=${c.update_id} and kind <> 'voice_pending' limit 1`;
      if (dup.length) return { handled: true, kind: "duplicate" };
    }
    const names = (await sql`select name from jair_os.user_lists where owner_id=${c.owner}::uuid and not archived`).map((x: any) => String(x.name));
    const it = classify(c.text, names);
    if (!it) return { handled: false };
    let ok = false;
    try {
    if (it.kind === "fin") ok = await doFin(c, it.text);
    else if (it.kind === "task") ok = await doTask(c, it.text, it.ambiguous);
    else if (it.kind === "list") ok = await doList(c, it.list, it.text);
    else if (it.kind === "q_fin") ok = await qFin(c, it.period);
    else if (it.kind === "q_task") ok = await qTask(c, it.when);
    else if (it.kind === "q_list") ok = await qList(c, it.list);
    else if (it.kind === "grades") ok = await doGrades(c, it.text);
    } catch (e) {
      console.error("chat_gate", it.kind, e);
      if ((c as any).saved) return { handled: true, kind: it.kind };
      throw e;
    }
    if (ok) await sql`insert into jair_os.channel_messages(owner_id,channel,external_thread_id,direction,content_type,content_text,status,occurred_at)
      values(${c.owner}::uuid,'telegram',${String(c.chat)},'inbound','text',${c.text.slice(0, 2000)},${"captured_" + it.kind},now())`.catch(() => {});
    return { handled: ok, kind: it.kind };
  }

  // ---------- botões ----------
  async function callback(cq: any, owner: string): Promise<void> {
    const data = String(cq.data || "");
    const chat = Number(cq.message?.chat?.id), mid = Number(cq.message?.message_id);
    const answer = (text?: string) => tg("answerCallbackQuery", { callback_query_id: cq.id, text, show_alert: false }).catch(() => {});
    const edit = (text: string, markup?: unknown) => tg("editMessageText", { chat_id: chat, message_id: mid, text, reply_markup: markup, disable_web_page_preview: true }).catch(() => {});
    const parts = data.split(":");
    const act = parts[1], id = parts[2];
    const cap = async () => { const [r] = await sql`select * from jair_os.chat_captures where id=${id}::uuid and owner_id=${owner}::uuid`; return r; };
    if (act === "li") {
      await hubOp(sql, { owner, tgUser: 0, firstName: "" }, "list_toggle", { item_id: id });
      const [it] = await sql`select list_id from jair_os.user_list_items where id=${id}::uuid`;
      const [list] = await sql`select id, name, icon from jair_os.user_lists where id=${it.list_id}::uuid`;
      const msg = await listMessage(owner, list);
      await tg("editMessageReplyMarkup", { chat_id: chat, message_id: mid, reply_markup: msg.markup }).catch(() => {});
      return answer();
    }
    if (act === "lclear") {
      await hubOp(sql, { owner, tgUser: 0, firstName: "" }, "list_clear_done", { list_id: id });
      const [list] = await sql`select id, name, icon from jair_os.user_lists where id=${id}::uuid and owner_id=${owner}::uuid`;
      const msg = await listMessage(owner, list);
      await edit(msg.text, msg.markup);
      return answer("Marcados removidos");
    }
    if (act === "td") {
      await hubOp(sql, { owner, tgUser: 0, firstName: "" }, "task_set", { id, status: "done" });
      const kbd = (cq.message?.reply_markup?.inline_keyboard || []).filter((r: any[]) => !(r[0]?.callback_data === data));
      await tg("editMessageReplyMarkup", { chat_id: chat, message_id: mid, reply_markup: { inline_keyboard: kbd } }).catch(() => {});
      return answer("✔️ Concluída");
    }
    const c = await cap();
    if (!c) return answer("Expirado");
    const P = c.payload || {};
    const original = String(cq.message?.text || "");
    if (act === "undo") {
      if (c.kind === "fin") await sql`update jair_os.finance_transactions set status='cancelled', updated_at=now() where owner_id=${owner}::uuid and id in (select jsonb_array_elements_text(${sql.json(P.ids || [])})::uuid)`;
      if (c.kind === "task") await sql`update jair_os.tasks set status='cancelled', updated_at=now() where owner_id=${owner}::uuid and id in (select jsonb_array_elements_text(${sql.json(P.ids || [])})::uuid)`;
      if (c.kind === "list") await sql`delete from jair_os.user_list_items where owner_id=${owner}::uuid and id in (select jsonb_array_elements_text(${sql.json(P.ids || [])})::uuid)`;
      await sql`update jair_os.chat_captures set status='undone', updated_at=now() where id=${c.id}::uuid`;
      await edit(`↩️ Desfeito\n\n${original.split("\n\n")[0]}`.slice(0, 3500));
      return answer("Desfeito");
    }
    if (act === "ontem" && c.kind === "fin") {
      await sql`update jair_os.finance_transactions set occurred_at = occurred_at - interval '1 day', paid_at = paid_at - interval '1 day', updated_at=now() where owner_id=${owner}::uuid and id in (select jsonb_array_elements_text(${sql.json(P.ids || [])})::uuid)`;
      await edit(original.replace(/ · hoje/g, " · ontem"), cq.message?.reply_markup);
      return answer("📅 Data: ontem");
    }
    if (act === "cat" && c.kind === "fin") {
      const cats = await categories(owner);
      const type = (P.items?.[0]?.type) === "income" ? "income" : "expense";
      const rows: any[] = []; let row: any[] = [];
      cats.filter((x: any) => x.kind === type).forEach((x: any) => { row.push({ text: `${x.icon || ""} ${x.name}`, callback_data: `jc:sc:${c.id}:${x.slug}` }); if (row.length === 2) { rows.push(row); row = []; } });
      if (row.length) rows.push(row);
      await tg("editMessageReplyMarkup", { chat_id: chat, message_id: mid, reply_markup: { inline_keyboard: rows } }).catch(() => {});
      return answer("Escolha a categoria");
    }
    if (act === "sc" && c.kind === "fin") {
      const slug = parts[3];
      const [cat] = await sql`select id, name, icon from jair_os.finance_categories where owner_id=${owner}::uuid and slug=${slug}`;
      if (cat) await sql`update jair_os.finance_transactions set category_id=${cat.id}::uuid, updated_at=now() where owner_id=${owner}::uuid and id in (select jsonb_array_elements_text(${sql.json(P.ids || [])})::uuid)`;
      const lines = original.split("\n");
      const li = lines.findIndex((x) => /^\s{3}\S/.test(x));
      if (cat && li >= 0) lines[li] = lines[li].replace(/^(\s*)\S.*?( · |$)/, `$1${cat.icon || ""} ${cat.name}$2`);
      await edit(lines.join("\n"), kb([[{ text: "↩️ Desfazer", data: `jc:undo:${c.id}` }, { text: "📅 Foi ontem", data: `jc:ontem:${c.id}` }, { text: "🏷️ Categoria", data: `jc:cat:${c.id}` }],
        [{ text: "🤖 Era conversa", data: `jc:assist:${c.id}` }, { text: "📊 Finanças", web: `${d.appUrl}?m=financas` }]]));
      return answer(cat ? `🏷️ ${cat.name}` : "Categoria não encontrada");
    }
    if (act === "done" && c.kind === "task") {
      await sql`update jair_os.tasks set status='done', updated_at=now() where owner_id=${owner}::uuid and id in (select jsonb_array_elements_text(${sql.json(P.ids || [])})::uuid)`;
      await edit(`✔️ Concluída\n${original.split("\n").slice(1).join("\n")}`);
      return answer("✔️ Concluída");
    }
    if (act === "amanha" && c.kind === "task") {
      const t = parseTasks("amanhã")[0];
      await sql`update jair_os.tasks set due_at=${t.due}::timestamptz, updated_at=now() where owner_id=${owner}::uuid and id in (select jsonb_array_elements_text(${sql.json(P.ids || [])})::uuid)`;
      await edit(`${original}\n➡️ Adiada para amanhã`, cq.message?.reply_markup);
      return answer("📅 Amanhã");
    }
    if (act === "assist") {
      if (c.kind === "fin") await sql`update jair_os.finance_transactions set status='cancelled', updated_at=now() where owner_id=${owner}::uuid and id in (select jsonb_array_elements_text(${sql.json(P.ids || [])})::uuid)`;
      if (c.kind === "task") await sql`update jair_os.tasks set status='cancelled', updated_at=now() where owner_id=${owner}::uuid and id in (select jsonb_array_elements_text(${sql.json(P.ids || [])})::uuid)`;
      if (c.kind === "list") await sql`delete from jair_os.user_list_items where owner_id=${owner}::uuid and id in (select jsonb_array_elements_text(${sql.json(P.ids || [])})::uuid)`;
      await sql`update jair_os.chat_captures set status='to_assistant', updated_at=now() where id=${c.id}::uuid`;
      await sql`insert into jair_os.audit_events(owner_id,event_type,severity,message,payload) values(${owner}::uuid,'chat_gate_false_positive','info','Captura desfeita: era conversa',${sql.json({ capture_id: c.id, kind: c.kind, text: String(c.text || "").slice(0, 300) })})`.catch(() => {});
      await edit(`🤖 Desfeito e enviado ao assistente:\n“${String(c.text || "").slice(0, 300)}”`);
      const o = P.origin || {};
      if (o.update) await d.forwardToAssistant(o.update);
      else if (o.voice?.update_id) await sql`select jair_os.enqueue_telegram_local_direct(${owner}::uuid, ${o.voice.update_id}, ${o.voice.user}, ${c.chat_id}, ${o.voice.message_id}, ${String(c.text)})`;
      return answer("Enviado ao assistente");
    }
    if (act === "gp" && c.kind === "grades") {
      const i = Number(parts[3]), k = parts[4];
      const l = P.linhas[i];
      if (l) { if (k === "x") { P.linhas.splice(i, 1); } else { l.oficial = l.candidatos[Number(k)] || null; l.status = "confirmado"; } }
      await sql`update jair_os.chat_captures set payload=${sql.json(P)}, updated_at=now() where id=${c.id}::uuid`;
      const [cls] = await sql`select id, school, class_key, label, system, assessments from jair_os.school_classes where id=${P.class_id}::uuid`;
      const a = (cls.assessments || []).find((x: any) => x.key === P.label);
      const msg = gradesMessage(c.id, cls, a, P.linhas);
      await edit(msg.text, msg.markup);
      return answer();
    }
    if (act === "launch" && c.kind === "grades") {
      if (c.status === "launched") return answer("Já enviado");
      const seen = new Set<string>();
      const entries = P.linhas.filter((l: any) => l.oficial && !seen.has(l.oficial) && seen.add(l.oficial)).map((l: any) => ({
        official_name: l.oficial, spoken_name: l.ditado, value: l.ausente ? null : l.valor, absent: l.ausente,
        match_status: ["exato", "apelido"].includes(l.status) ? l.status : "confirmado" }));
      const r = await d.saveBatch({ owner, tgUser: Number(cq.from?.id), firstName: "" }, { kind: "grade", class_id: P.class_id, label: P.label, max_value: P.max, occurred_on: hojeIso(), entries, confirm: true });
      await sql`update jair_os.chat_captures set status='launched', payload = payload || ${sql.json({ batch_id: r.batch_id })}, updated_at=now() where id=${c.id}::uuid`;
      await edit(`${original.split("\n\n")[0]}\n\n⚡ Lançando no sistema da escola… o resultado conferido chega aqui em segundos.`, { inline_keyboard: [[{ text: "📺 Acompanhar ao vivo", web_app: { url: `${d.appUrl}?m=escola` } }]] });
      return answer("⚡ Lançando");
    }
    return answer();
  }

  return { capture, callback };
}
