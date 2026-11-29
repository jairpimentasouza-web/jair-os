// Interpretador determinístico de ditado de notas em português (sem IA).
// Entende: "Sofia sete e meio; Ruan 8,5", "Yasmin oito vírgula dois", "3 - 2,5" (nº de chamada),
// "Ana nota 6", "Pedro faltou". Separadores: quebra de linha, ponto e vírgula, vírgula (não decimal), " / ".

export type ParsedGrade = { spoken: string; value: number | null; number: number | null; absent: boolean; raw: string };

const UNITS: Record<string, number> = {
  zero: 0, um: 1, uma: 1, dois: 2, duas: 2, tres: 3, quatro: 4, cinco: 5, seis: 6, sete: 7, oito: 8, nove: 9, dez: 10,
  onze: 11, doze: 12, treze: 13, quatorze: 14, catorze: 14, quinze: 15, dezesseis: 16, dezessete: 17, dezoito: 18, dezenove: 19,
};
const TENS: Record<string, number> = { vinte: 20, trinta: 30, quarenta: 40, cinquenta: 50, sessenta: 60, setenta: 70, oitenta: 80, noventa: 90 };
const FILLER = new Set(["nota", "tirou", "ficou", "com", "teve", "e", "de", "foi", "valor", "pontos", "ponto", "para", "pra", "vai", "passa", "agora"]);
const ABSENT = /\b(faltou|ausente|falta|nao fez|não fez|sem nota|nao veio|não veio)\b/i;

export const plain = (s: string) => s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();

// inteiro de 0 a 99 por extenso: "vinte e cinco", "sete"
function intWords(t: string[]): number | null {
  if (t.length === 1) return t[0] in UNITS ? UNITS[t[0]] : t[0] in TENS ? TENS[t[0]] : /^\d+$/.test(t[0]) ? Number(t[0]) : null;
  if (t.length === 3 && t[0] in TENS && t[1] === "e" && t[2] in UNITS && UNITS[t[2]] < 10) return TENS[t[0]] + UNITS[t[2]];
  return null;
}
function fraction(t: string[]): number | null {
  const n = intWords(t);
  if (n == null) return null;
  const digits = t.length === 1 && /^\d+$/.test(t[0]) ? t[0].length : n < 10 ? 1 : 2;
  return n / Math.pow(10, digits);
}

// tenta interpretar a sequência inteira de tokens como número
export function numberFromTokens(t: string[]): number | null {
  if (!t.length) return null;
  const joined = t.join(" ");
  if (/^\d+([.,]\d+)?$/.test(joined)) return Number(joined.replace(",", "."));
  if (joined === "meio" || joined === "meia") return 0.5;
  // "<int> e meio"
  if (t.length >= 3 && t[t.length - 2] === "e" && (t[t.length - 1] === "meio" || t[t.length - 1] === "meia")) {
    const i = intWords(t.slice(0, -2));
    return i == null ? null : i + 0.5;
  }
  // "<int> virgula|ponto <frac>"
  const sep = t.findIndex((x) => x === "virgula" || x === "ponto");
  if (sep > 0) {
    const i = intWords(t.slice(0, sep)), f = fraction(t.slice(sep + 1));
    return i == null || f == null ? null : i + f;
  }
  return intWords(t);
}

export function splitSegments(text: string): string[] {
  return String(text || "")
    .replace(/\r/g, "")
    .split(/\s*(?:\n|;|\s\/\s|,(?!\d))\s*/)
    .map((s) => s.trim())
    .filter(Boolean);
}

export function parseSegment(seg: string): ParsedGrade | null {
  const raw = seg.trim();
  if (!raw) return null;
  const absent = ABSENT.test(raw) || ABSENT.test(plain(raw));
  // "12 - 7,5" ou "12) 7,5": número de chamada + nota
  const byNumber = raw.match(/^(\d{1,3})\s*[-–:)]\s*(.+)$/);
  if (byNumber && !/[a-z]/i.test(plain(byNumber[2]).replace(/\b(virgula|ponto|e|meio|meia|zero|um|uma|dois|duas|tres|quatro|cinco|seis|sete|oito|nove|dez|vinte|trinta|quarenta|cinquenta|sessenta|setenta|oitenta|noventa|onze|doze|treze|quatorze|catorze|quinze|dezesseis|dezessete|dezoito|dezenove)\b/g, ""))) {
    const v = numberFromTokens(plain(byNumber[2]).replace(/[^\w\s,.]/g, " ").split(/\s+/).filter(Boolean));
    return { spoken: "", value: v, number: Number(byNumber[1]), absent: false, raw };
  }
  const origWords = raw.replace(/[:=–-]/g, " ").split(/\s+/).filter(Boolean);
  const normWords = origWords.map((w) => plain(w).replace(/[^\w,.]/g, ""));
  let value: number | null = null, cut = normWords.length;
  if (!absent) {
    for (let k = Math.min(6, normWords.length - 1); k >= 1; k--) {
      const v = numberFromTokens(normWords.slice(normWords.length - k));
      if (v != null) { value = v; cut = normWords.length - k; break; }
    }
  }
  let nameWords = origWords.slice(0, cut);
  // remove palavras de preenchimento no fim ("nota", "tirou", "com") e palavras de ausência
  while (nameWords.length && FILLER.has(plain(nameWords[nameWords.length - 1]))) nameWords = nameWords.slice(0, -1);
  if (absent) nameWords = nameWords.filter((w) => !ABSENT.test(plain(w)) && !["nao", "não", "fez", "veio", "sem"].includes(plain(w)));
  const spoken = nameWords.join(" ").replace(/[.,]+$/, "").trim();
  if (!spoken) return null;
  return { spoken, value, number: null, absent, raw };
}

export function parseGrades(text: string): ParsedGrade[] {
  return splitSegments(text).map(parseSegment).filter((x): x is ParsedGrade => x !== null);
}
