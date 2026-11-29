// Jair OS no Telegram — Finanças, Tarefas e Listas (interpretação determinística em PT-BR, sem IA e sem custo).
import { numberFromTokens, plain } from "./parser.ts";

type Sql = any;
type Who = { owner: string; tgUser: number; firstName: string };
export class HubError extends Error { constructor(public status: number, msg: string) { super(msg); } }

// ---------------- datas (America/Sao_Paulo, UTC-3 fixo) ----------------
const TZ = "-03:00";
export function todayBR(now = new Date()): Date {
  const d = new Date(now.getTime() - 3 * 3600_000);
  return new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate()));
}
const iso = (d: Date) => d.toISOString().slice(0, 10);
const addDays = (d: Date, n: number) => new Date(d.getTime() + n * 86400_000);
const WEEK: Record<string, number> = { domingo: 0, segunda: 1, terca: 2, quarta: 3, quinta: 4, sexta: 5, sabado: 6 };

function findDate(p: string, base: Date, future: boolean): { date: Date | null; used: string[] } {
  const used: string[] = [];
  let date: Date | null = null;
  if (/\bdepois de amanha\b/.test(p)) { date = addDays(base, 2); used.push("depois de amanha"); }
  else if (/\bamanha\b/.test(p)) { date = addDays(base, 1); used.push("amanha"); }
  else if (/\banteontem\b/.test(p)) { date = addDays(base, -2); used.push("anteontem"); }
  else if (/\bontem\b/.test(p)) { date = addDays(base, -1); used.push("ontem"); }
  else if (/\bhoje\b/.test(p)) { date = base; used.push("hoje"); }
  const dm = p.match(/\b(\d{1,2})\/(\d{1,2})(?:\/(\d{2,4}))?\b/);
  if (!date && dm) {
    const y = dm[3] ? (dm[3].length === 2 ? 2000 + Number(dm[3]) : Number(dm[3])) : base.getUTCFullYear();
    date = new Date(Date.UTC(y, Number(dm[2]) - 1, Number(dm[1]))); used.push(dm[0]);
  }
  const dia = p.match(/\bdia (\d{1,2})\b/);
  if (!date && dia) {
    let d = new Date(Date.UTC(base.getUTCFullYear(), base.getUTCMonth(), Number(dia[1])));
    if (future && d < base) d = new Date(Date.UTC(base.getUTCFullYear(), base.getUTCMonth() + 1, Number(dia[1])));
    if (!future && d > base) d = new Date(Date.UTC(base.getUTCFullYear(), base.getUTCMonth() - 1, Number(dia[1])));
    date = d; used.push(dia[0]);
  }
  if (!date) {
    for (const [w, n] of Object.entries(WEEK)) {
      const re = new RegExp(`\\b(?:na |no |nesta |neste |proxima |proximo |ultima |ultimo )?${w}(?:-feira)?\\b`);
      const m = p.match(re);
      if (m) {
        const cur = base.getUTCDay();
        let diff = future ? (n - cur + 7) % 7 || 7 : -((cur - n + 7) % 7 || 7);
        if (future && /proxim/.test(m[0]) && diff < 7) diff = diff; // "próxima sexta" = a sexta que vem
        date = addDays(base, diff); used.push(m[0]); break;
      }
    }
  }
  return { date, used };
}

// ---------------- finanças ----------------
const CAT_WORDS: Record<string, string[]> = {
  alimentacao: ["mercado", "supermercado", "padaria", "ifood", "restaurante", "almoco", "jantar", "lanche", "cafe", "pizza", "acougue", "hortifruti", "feira", "comida", "rappi", "sorvete", "bar e restaurante"],
  combustivel: ["gasolina", "combustivel", "posto", "etanol", "alcool", "diesel", "abastec"],
  transporte: ["uber", "99", "taxi", "onibus", "metro", "brt", "estacionamento", "pedagio", "passagem", "trem", "barca", "bilhete unico", "oficina", "mecanico", "lavagem"],
  moradia: ["aluguel", "condominio", "iptu da casa", "reforma", "moveis", "faxina", "diarista"],
  contas: ["luz", "energia", "light", "agua", "internet", "celular", "telefone", "gas", "conta de", "claro", "vivo", "tim", "oi fibra"],
  saude: ["farmacia", "remedio", "medico", "consulta", "exame", "dentista", "plano de saude", "academia", "terapia", "psicolog", "hospital"],
  educacao: ["curso", "livro", "material escolar", "mensalidade", "faculdade", "pos", "apostila", "xerox"],
  lazer: ["cinema", "show", "viagem", "passeio", "bar", "cerveja", "festa", "parque", "ingresso", "hotel"],
  familia: ["filho", "filha", "mae", "pai", "familia", "mesada", "presente", "aniversario", "pensao", "escola do"],
  dividas: ["fatura", "cartao", "emprestimo", "parcela do", "divida", "acordo"],
  impostos_taxas: ["imposto", "iptu", "ipva", "darf", "taxa", "tarifa", "multa", "das ", "inss"],
  trabalho: ["impressao", "impressora", "papel", "toner", "material de aula", "escritorio", "software", "dominio"],
  assinaturas: ["netflix", "spotify", "assinatura", "icloud", "chatgpt", "youtube premium", "prime", "disney", "globoplay", "google one", "canva"],
};
const INC_WORDS: Record<string, string[]> = {
  salario: ["salario", "13o", "13º", "decimo terceiro", "ferias", "pagamento da escola", "pagamento do ceja", "pagamento da legacy", "pagamento do mater", "contracheque"],
  aulas_particulares: ["aula particular", "aulas particulares", "particular"],
  aulas_extras: ["aula extra", "aulas extras", "reforco", "plantao"],
  freelance_projetos: ["freela", "projeto", "consultoria", "palestra", "correcao de redacao", "material vendido"],
  reembolsos: ["reembolso", "estorno", "devolucao", "me devolveu"],
  rendimentos: ["rendimento", "juros", "dividendo", "cdb", "tesouro"],
};
const INCOME_HINT = /\b(recebi|recebido|recebimento|ganhei|entrou|entrada|pagaram|me pagou|me pagaram|deposito|depositaram|caiu|salario|rendimento|reembolso)\b/;
const METHOD: [RegExp, string][] = [
  [/\bpix\b/, "pix"], [/\b(cartao de credito|no credito|credito)\b/, "credito"], [/\b(debito|no debito|cartao de debito)\b/, "debito"],
  [/\b(dinheiro|especie|em maos)\b/, "dinheiro"], [/\bboleto\b/, "boleto"], [/\b(transferencia|ted|doc)\b/, "transferencia"],
];

function findAmount(raw: string): { value: number | null; text: string; words?: number } {
  const s = raw.replace(/r\$\s*/gi, "R$ ");
  // 1.234,56 | 1234,56 | 45.90 | 45 | 2 mil | 1,5 mil
  const re = /(?<![\d/:])(\d{1,3}(?:\.\d{3})+(?:,\d{1,2})?|\d+(?:[.,]\d{1,2})?)(?![\d/:])\s*(mil\b|k\b)?(?:\s*(?:reais|real|conto|contos|pila))?(?:\s+e\s+(\d{1,2})\s*centavos)?/gi;
  let m: RegExpExecArray | null; let best: { value: number; text: string; score: number } | null = null;
  while ((m = re.exec(s))) {
    let n = m[1].includes(".") && m[1].includes(",") ? Number(m[1].replace(/\./g, "").replace(",", "."))
      : /^\d{1,3}(\.\d{3})+$/.test(m[1]) ? Number(m[1].replace(/\./g, "")) : Number(m[1].replace(",", "."));
    if (m[2]) n *= 1000;
    if (m[3]) n += Number(m[3]) / 100;
    const before = s.slice(Math.max(0, m.index - 4), m.index).toLowerCase();
    const after = s.slice(m.index + m[0].length, m.index + m[0].length + 8).toLowerCase();
    if (/(dia|às|as)\s*$/.test(before) || /^\s*(h\b|horas|x\b|vezes|kg|g\b|un)/.test(after)) continue; // data, hora, parcelas, peso
    const score = (/R\$\s*$/.test(s.slice(0, m.index)) ? 3 : 0) + (/reais|real|conto/.test(m[0]) ? 2 : 0) + (m[1].includes(",") ? 1 : 0);
    if (!best || score > best.score) best = { value: Math.round(n * 100) / 100, text: m[0], score };
  }
  if (best) return { value: best.value, text: best.text };
  // por extenso: "cinquenta reais", "trinta e cinco e meio"
  const w = plain(s).match(/((?:[a-z]+\s+){0,5}[a-z]+)\s+(?:reais|real|conto|contos)\b/);
  if (w) {
    const toks = w[1].split(/\s+/);
    for (let k = Math.min(6, toks.length); k >= 1; k--) {
      const v = numberFromTokens(toks.slice(toks.length - k));
      if (v != null) return { value: v, text: w[0], words: k };
    }
  }
  return { value: null, text: "" };
}

export type FinItem = { type: "expense" | "income"; amount: number | null; category: string; method: string | null; date: string; description: string; scope: "personal" | "professional"; installments: number | null; raw: string };

export function parseMoney(text: string, now = new Date()): FinItem[] {
  const base = todayBR(now);
  const segs = String(text || "").replace(/\r/g, "").split(/\s*(?:\n|;|,(?=\s*[a-zà-ú])|\s+depois\s+|\s+tambem\s+)\s*/i).map((x) => x.trim()).filter(Boolean);
  return segs.map((raw) => {
    const p = plain(raw);
    const amt = findAmount(raw);
    const income = INCOME_HINT.test(p);
    let category = income ? "outras_entradas" : "outros_gastos";
    const words = income ? INC_WORDS : CAT_WORDS;
    outer: for (const [slug, ws] of Object.entries(words)) for (const w of ws) if (new RegExp(`(^|\\W)${plain(w)}`).test(p)) { category = slug; break outer; }
    if (!income && category === "outros_gastos") { for (const [slug, ws] of Object.entries(INC_WORDS)) for (const w of ws) if (p.includes(plain(w))) { /* gasto ligado a aula */ } }
    const method = (METHOD.find(([re]) => re.test(p)) || [null, null])[1] as string | null;
    const { date } = findDate(p, base, false);
    const inst = p.match(/\b(?:em\s+)?(\d{1,2})\s*(?:x|vezes)\b/);
    let desc = (amt.words ? raw.replace(new RegExp(`(\\S+\\s+){${amt.words}}(reais|real|contos?)\\b`, "i"), " ") : raw.replace(amt.text, " ")).replace(/\bR\$\s*/gi, " ")
      .replace(/\b(no|na|via|pelo|pela|com)?\s*(pix|cartão de crédito|cartao de credito|crédito|credito|débito|debito|dinheiro|boleto|transferência|transferencia)\b/gi, " ")
      .replace(/\b(hoje|ontem|anteontem|gastei|paguei|comprei|recebi|ganhei|entrou|de|do|da|no|na|em)\b\s*$/gi, "")
      .replace(/^\s*(gastei|paguei|comprei|recebi|ganhei|entrou|foi|deu|um|uma)\b\s*/gi, "")
      .replace(/\b(em\s+)?\d{1,2}\s*(x|vezes)\b/gi, " ").replace(/\s{2,}/g, " ").replace(/^[\s,.:-]+|[\s,.:-]+$/g, "");
    desc = desc.replace(/\bdia \d{1,2}\b|\b\d{1,2}\/\d{1,2}(\/\d{2,4})?\b/gi, " ")
      .replace(/(^|\s)(na |no |nesta |neste |ultima |último |última |ultimo )?(segunda|terça|terca|quarta|quinta|sexta|sábado|sabado|domingo)(-feira)?(?=\s|$)/gi, " ")
      .replace(/\s{2,}/g, " ").trim();
    desc = desc.replace(/^(no|na|de|do|da|com|em|o|a|os|as)\s+/i, "");
    if (!desc) desc = income ? "Entrada" : "Gasto";
    desc = desc.charAt(0).toUpperCase() + desc.slice(1);
    const scope: "personal" | "professional" = /aulas_|freelance|trabalho/.test(category) ? "professional" : "personal";
    return { type: income ? "income" : "expense", amount: amt.value, category, method, date: iso(date || base), description: desc.slice(0, 140), scope, installments: inst ? Number(inst[1]) : null, raw };
  });
}

// ---------------- tarefas ----------------
export function parseTasks(text: string, now = new Date()) {
  const base = todayBR(now);
  return String(text || "").replace(/\r/g, "").split(/\s*(?:\n|;)\s*/).map((x) => x.trim()).filter(Boolean).map((raw) => {
    const p = plain(raw);
    const { date, used } = findDate(p, base, true);
    const hm = p.match(/\b(?:as|às|a partir das)\s*(\d{1,2})(?:[:h](\d{2}))?\s*(?:h|horas)?\b|\b(\d{1,2})h(\d{2})?\b/);
    let due: string | null = null;
    if (date || hm) {
      const d = date || base;
      const H = hm ? Number(hm[1] ?? hm[3]) : 9; const M = hm ? Number(hm[2] ?? hm[4] ?? 0) : 0;
      due = `${iso(d)}T${String(Math.min(H, 23)).padStart(2, "0")}:${String(Math.min(M, 59)).padStart(2, "0")}:00${TZ}`;
    }
    const priority = /\b(urgente|urgencia|prioridade maxima)\b/.test(p) ? 4 : /\b(importante|prioridade)\b/.test(p) ? 3 : 2;
    let title = raw;
    for (const u of used) title = title.replace(new RegExp(u.replace(/[a]/g, "[aã]").replace(/e/g, "[eé]"), "i"), " ");
    title = title.replace(/(^|\s)(às|as|a partir das)\s*\d{1,2}([:h]\d{2})?\s*(h|horas)?(?=\s|$)/gi, " ").replace(/\b\d{1,2}h(\d{2})?\b/gi, " ")
      .replace(/\b(urgente|importante|prioridade)\b/gi, " ").replace(/\s{2,}/g, " ").replace(/^[\s,.:-]+|[\s,.:-]+$/g, "");
    title = title.charAt(0).toUpperCase() + title.slice(1);
    return { title: title.slice(0, 200) || raw.slice(0, 200), due, priority, raw };
  });
}

// ---------------- listas ----------------
export function parseListItems(text: string) {
  return String(text || "").replace(/\r/g, "").split(/\s*(?:\n|;|,|\s+e\s+(?=\d|[a-zà-ú]{3,}))\s*/i).map((x) => x.trim()).filter(Boolean).map((raw) => {
    const m = raw.match(/^(\d+(?:[.,]\d+)?\s*(?:kg|g|l|ml|un|unidades?|pacotes?|caixas?|latas?|duzias?|dúzias?)?)\s+(?:de\s+)?(.+)$/i);
    const t = (m ? m[2] : raw).trim();
    return { text: t.charAt(0).toUpperCase() + t.slice(1), qty: m ? m[1].trim() : null };
  });
}

// ---------------- operações ----------------
async function catMap(sql: Sql, owner: string) {
  const rows = await sql`select id, kind, slug, name, icon from jair_os.finance_categories where owner_id=${owner}::uuid and enabled is not false`;
  return new Map<string, any>(rows.map((r: any) => [String(r.slug), r]));
}
function monthRange(month?: string) {
  const b = todayBR();
  const [y, m] = month && /^\d{4}-\d{2}$/.test(month) ? month.split("-").map(Number) : [b.getUTCFullYear(), b.getUTCMonth() + 1];
  const start = `${y}-${String(m).padStart(2, "0")}-01`;
  const ny = m === 12 ? y + 1 : y, nm = m === 12 ? 1 : m + 1;
  return { start, end: `${ny}-${String(nm).padStart(2, "0")}-01`, label: `${String(m).padStart(2, "0")}/${y}`, key: `${y}-${String(m).padStart(2, "0")}` };
}

export async function hubOp(sql: Sql, w: Who, op: string, a: any): Promise<unknown | undefined> {
  switch (op) {
    case "fin_parse": {
      const cats = await catMap(sql, w.owner);
      const items = parseMoney(String(a.text || ""));
      if (!items.length) throw new HubError(400, "nao_entendi_nenhum_valor");
      return { ok: true, itens: items.map((i) => ({ ...i, cat: cats.get(i.category) ? { name: cats.get(i.category).name, icon: cats.get(i.category).icon } : null })),
        categorias: [...cats.values()].filter((c: any) => c.kind === "expense" || c.kind === "income").map((c: any) => ({ slug: c.slug, kind: c.kind, name: c.name, icon: c.icon })) };
    }
    case "fin_add": {
      const cats = await catMap(sql, w.owner);
      const items: any[] = Array.isArray(a.items) ? a.items.slice(0, 30) : [];
      if (!items.length) throw new HubError(400, "nada_para_salvar");
      const ids: string[] = [];
      for (const i of items) {
        const amount = Number(i.amount);
        if (!Number.isFinite(amount) || amount <= 0 || amount > 1_000_000) throw new HubError(400, `valor_invalido: ${i.description || ""}`);
        const type = i.type === "income" ? "income" : "expense";
        const cat = cats.get(String(i.category)) || cats.get(type === "income" ? "outras_entradas" : "outros_gastos");
        const day = /^\d{4}-\d{2}-\d{2}$/.test(String(i.date)) ? String(i.date) : iso(todayBR());
        const [r] = await sql`insert into jair_os.finance_transactions(owner_id,category_id,transaction_type,status,amount,currency,occurred_at,paid_at,description,payment_method,source_channel,financial_scope,installment_total,metadata)
          values(${w.owner}::uuid,${cat ? cat.id : null},${type},'cleared',${amount},'BRL',${day + "T12:00:00" + TZ}::timestamptz,${day + "T12:00:00" + TZ}::timestamptz,
            ${String(i.description || (type === "income" ? "Entrada" : "Gasto")).slice(0, 200)},${i.method || null},${a.channel === "telegram_chat" ? "telegram_chat" : "telegram_miniapp"},${i.scope === "professional" ? "professional" : "personal"},
            ${i.installments ? Number(i.installments) : null},${sql.json({ raw: String(i.raw || "").slice(0, 300), telegram_user_id: w.tgUser })}) returning id`;
        ids.push(String(r.id));
      }
      return { ok: true, salvos: ids.length, ids, resumo: await finSummary(sql, w.owner) };
    }
    case "fin_summary": return { ok: true, ...(await finSummary(sql, w.owner, a.month)) };
    case "fin_delete": {
      const [r] = await sql`update jair_os.finance_transactions set status='cancelled', updated_at=now() where owner_id=${w.owner}::uuid and id=${String(a.id)}::uuid and status<>'cancelled' returning id`;
      if (!r) throw new HubError(404, "lancamento_nao_encontrado");
      return { ok: true };
    }
    case "task_list": {
      const rows = await sql`select id, title, status, priority, due_at, source_type, created_at from jair_os.tasks
        where owner_id=${w.owner}::uuid and status in ('inbox','planned','in_progress','waiting')
        order by (due_at is null), due_at, priority desc nulls last, created_at desc limit 80`;
      const [c] = await sql`select count(*) filter (where status in ('inbox','planned','in_progress','waiting'))::int abertas,
          count(*) filter (where status='done' and updated_at > now() - interval '7 days')::int feitas_7d,
          count(*) filter (where status in ('inbox','planned','in_progress','waiting') and due_at < now())::int atrasadas
        from jair_os.tasks where owner_id=${w.owner}::uuid`;
      return { ok: true, tarefas: rows, contagem: c };
    }
    case "task_add": {
      const items = parseTasks(String(a.text || ""));
      if (!items.length) throw new HubError(400, "escreva_a_tarefa");
      const out = [];
      for (const t of items.slice(0, 20)) {
        const [r] = await sql`insert into jair_os.tasks(owner_id,title,description,status,priority,due_at,source_type,source_ref,metadata)
          values(${w.owner}::uuid,${t.title},${t.raw !== t.title ? t.raw : null},'inbox',${t.priority},${t.due}::timestamptz,${a.channel === "telegram_chat" ? "telegram_chat" : "telegram_miniapp"},'telegram',${sql.json({ created_via: a.channel === "telegram_chat" ? "telegram_chat" : "telegram_miniapp" })})
          returning id, title, due_at, priority`;
        out.push(r);
      }
      return { ok: true, criadas: out };
    }
    case "task_set": {
      const st = ["done", "cancelled", "in_progress", "inbox", "waiting"].includes(String(a.status)) ? String(a.status) : null;
      let due: string | null = null;
      if (a.due_text) { const t = parseTasks(String(a.due_text))[0]; due = t ? t.due : null; }
      const [r] = await sql`update jair_os.tasks set status=coalesce(${st},status), due_at=coalesce(${due}::timestamptz,due_at), updated_at=now()
        where owner_id=${w.owner}::uuid and id=${String(a.id)}::uuid returning id, status, due_at`;
      if (!r) throw new HubError(404, "tarefa_nao_encontrada");
      return { ok: true, tarefa: r };
    }
    case "lists": {
      const rows = await sql`select l.id, l.name, l.icon, (select count(*)::int from jair_os.user_list_items i where i.list_id=l.id and not i.done) abertos,
          (select count(*)::int from jair_os.user_list_items i where i.list_id=l.id and i.done) feitos
        from jair_os.user_lists l where l.owner_id=${w.owner}::uuid and not l.archived order by l.sort_order, l.name`;
      return { ok: true, listas: rows };
    }
    case "list_create": {
      const name = String(a.name || "").trim().slice(0, 60);
      if (!name) throw new HubError(400, "de_um_nome_para_a_lista");
      const [r] = await sql`insert into jair_os.user_lists(owner_id,name,icon,sort_order) values(${w.owner}::uuid,${name},${a.icon ? String(a.icon).slice(0, 8) : "📝"},
          (select coalesce(max(sort_order),0)+1 from jair_os.user_lists where owner_id=${w.owner}::uuid))
        on conflict (owner_id,name) do update set archived=false, updated_at=now() returning id, name, icon`;
      return { ok: true, lista: r };
    }
    case "list_items": {
      const [l] = await sql`select id, name, icon from jair_os.user_lists where owner_id=${w.owner}::uuid and id=${String(a.list_id)}::uuid`;
      if (!l) throw new HubError(404, "lista_nao_encontrada");
      const items = await sql`(select id, text, qty, done, created_at from jair_os.user_list_items where list_id=${l.id}::uuid and not done order by created_at)
        union all (select id, text, qty, done, created_at from jair_os.user_list_items where list_id=${l.id}::uuid and done order by done_at desc nulls last limit 25)`;
      return { ok: true, lista: l, itens: items };
    }
    case "list_add": {
      const [l] = await sql`select id from jair_os.user_lists where owner_id=${w.owner}::uuid and id=${String(a.list_id)}::uuid`;
      if (!l) throw new HubError(404, "lista_nao_encontrada");
      const items = parseListItems(String(a.text || ""));
      if (!items.length) throw new HubError(400, "escreva_os_itens");
      const ids: string[] = [];
      for (const i of items.slice(0, 50)) {
        const [r] = await sql`insert into jair_os.user_list_items(list_id,owner_id,text,qty) values(${l.id}::uuid,${w.owner}::uuid,${i.text.slice(0, 160)},${i.qty}) returning id`;
        ids.push(String(r.id));
      }
      await sql`update jair_os.user_lists set updated_at=now() where id=${l.id}::uuid`;
      return { ok: true, adicionados: ids.length, ids };
    }
    case "list_toggle": {
      const [r] = await sql`update jair_os.user_list_items set done = not done, done_at = case when done then null else now() end
        where owner_id=${w.owner}::uuid and id=${String(a.item_id)}::uuid returning id, done`;
      if (!r) throw new HubError(404, "item_nao_encontrado");
      return { ok: true, item: r };
    }
    case "list_clear_done": {
      const r = await sql`delete from jair_os.user_list_items where owner_id=${w.owner}::uuid and list_id=${String(a.list_id)}::uuid and done returning id`;
      return { ok: true, removidos: r.length };
    }
  }
  return undefined;
}

async function finSummary(sql: Sql, owner: string, month?: string) {
  const r = monthRange(month);
  const by = await sql`select t.transaction_type, coalesce(c.slug,'sem_categoria') slug, coalesce(c.name,'Sem categoria') name, coalesce(c.icon,'•') icon,
      sum(t.amount)::numeric(14,2) total, count(*)::int n
    from jair_os.finance_transactions t left join jair_os.finance_categories c on c.id=t.category_id
    where t.owner_id=${owner}::uuid and t.status<>'cancelled' and t.occurred_at >= ${r.start + "T00:00:00" + TZ}::timestamptz and t.occurred_at < ${r.end + "T00:00:00" + TZ}::timestamptz
      and t.transaction_type in ('income','expense')
    group by 1,2,3,4 order by total desc`;
  const last = await sql`select t.id, t.transaction_type, t.amount, t.description, t.payment_method, (t.occurred_at at time zone 'America/Sao_Paulo')::date dia, c.name categoria, c.icon
    from jair_os.finance_transactions t left join jair_os.finance_categories c on c.id=t.category_id
    where t.owner_id=${owner}::uuid and t.status<>'cancelled' and t.occurred_at >= ${r.start + "T00:00:00" + TZ}::timestamptz and t.occurred_at < ${r.end + "T00:00:00" + TZ}::timestamptz
    order by t.occurred_at desc, t.created_at desc limit 40`;
  const sum = (k: string) => by.filter((x: any) => x.transaction_type === k).reduce((s: number, x: any) => s + Number(x.total), 0);
  const receitas = Math.round(sum("income") * 100) / 100, despesas = Math.round(sum("expense") * 100) / 100;
  return { mes: r.key, mes_label: r.label, receitas, despesas, saldo: Math.round((receitas - despesas) * 100) / 100,
    por_categoria: by.map((x: any) => ({ tipo: x.transaction_type, slug: x.slug, nome: x.name, icone: x.icon, total: Number(x.total), n: x.n })), ultimos: last };
}
