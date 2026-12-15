// Banco de questões — carga dos manifestos gerados pelo motor (banco-questoes/bq.py sincronizar).
// POST {provas:[], estimulos:[], questoes:[]} com o cabeçalho x-banco-token; o hash SHA-256 do token
// precisa bater com banco.config.carga_token_sha256. Faz upsert (idempotente) nas tabelas do schema banco.
import postgres from "postgres";

const sql = postgres(Deno.env.get("SUPABASE_DB_URL")!, { prepare: false, max: 2, idle_timeout: 20, connect_timeout: 10 });
const COLS: Record<string, string[]> = {
  provas: ["id", "banca", "instituicao", "segmento", "orgao", "cargo", "nivel", "ano", "fase", "url_prova", "url_gabarito", "fonte_sha256", "paginas", "processado_em", "avisos"],
  estimulos: ["id", "prova_id", "tipo", "titulo", "disciplina", "alcance", "segmentos", "rotulo", "texto_ocr"],
  questoes: ["id", "prova_id", "numero", "disciplina", "assunto", "topicos", "tipo", "gabarito", "anulada", "estimulos", "dados", "segmentos", "rotulo", "texto_ocr"],
  resolucoes: ["questao_id", "resposta", "assunto", "nivel", "conceitos", "autor", "revisao", "arquivo", "conteudo_md"],
};
const CHAVE: Record<string, string> = { provas: "id", estimulos: "id", questoes: "id", resolucoes: "questao_id" };
const json = (status: number, body: unknown) =>
  new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json" } });

async function sha256(s: string) {
  const d = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(s));
  return [...new Uint8Array(d)].map((b) => b.toString(16).padStart(2, "0")).join("");
}

function iguais(a: string, b: string) {
  if (a.length !== b.length) return false;
  let r = 0;
  for (let i = 0; i < a.length; i++) r |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return r === 0;
}

Deno.serve(async (req) => {
  if (req.method !== "POST") return json(405, { ok: false, erro: "use POST" });
  const token = req.headers.get("x-banco-token") || "";
  const [cfg] = await sql`select valor from banco.config where chave = 'carga_token_sha256'`;
  if (!token || !cfg || !iguais(await sha256(token), String(cfg.valor))) return json(401, { ok: false, erro: "token inválido" });
  let body: Record<string, unknown[]>;
  try {
    body = await req.json();
  } catch {
    return json(400, { ok: false, erro: "JSON inválido" });
  }
  const contagem: Record<string, number> = {};
  try {
    await sql.begin(async (tx) => {
      for (const tab of ["provas", "estimulos", "questoes", "resolucoes"]) {
        const linhas = Array.isArray(body[tab]) ? body[tab] : [];
        if (!linhas.length) continue;
        const cols = COLS[tab];
        const lista = cols.join(",");
        const sets = cols.filter((c) => c !== CHAVE[tab]).map((c) => `${c}=excluded.${c}`).join(",") +
          (tab === "questoes" || tab === "resolucoes" ? ",atualizado_em=now()" : "");
        const r = await tx.unsafe(
          `insert into banco.${tab}(${lista}) select ${lista} from jsonb_populate_recordset(null::banco.${tab}, $1::jsonb) on conflict (${CHAVE[tab]}) do update set ${sets}`,
          [JSON.stringify(linhas)],
        );
        contagem[tab] = r.count;
      }
    });
  } catch (e) {
    return json(500, { ok: false, erro: String((e as Error).message || e) });
  }
  const [tot] = await sql`select (select count(*) from banco.provas)::int provas, (select count(*) from banco.questoes)::int questoes`;
  return json(200, { ok: true, gravados: contagem, total: tot });
});
