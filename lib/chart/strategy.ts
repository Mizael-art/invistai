/** Estratégias montadas pelo usuário: uma lista de condições que precisam valer juntas. A mesma conta marca o gráfico e procura nas moedas.
 *  Tudo é decidido na vela fechada, só com o que já existia nela. São conceitos públicos; nenhuma regra dos robôs do TRADEON mora aqui. */
import type { Candle } from "@/lib/futures/market";
import { atr14, MORE_CONDS } from "./conds";
import { PATTERN_CONDS } from "./conds2";
import { isIv, ivOf, type Iv } from "./intervals";
import { blocks, cleanParams, colsOf, gaps, IND, patterns, structure, supertrend, trueRange, vwap } from "./indicators";
import { ema, highest, lag, lowest, pivots, rma, rsi, sma, stdev, sub } from "./math";

export type Dir = "long" | "short";
/** `n` = número que o usuário pode mudar (velas, nível etc.). */
export interface Cond { id: string; n: string; group: string; help: string; num?: { label: string; def: number; min: number; max: number }; f: (d: Candle[], up: boolean, n: number) => boolean[] }
/** Valor usado numa comparação: número, preço da vela ou uma linha de indicador. */
export type Expr = { k: "n"; v: number } | { k: "p"; f: "o" | "h" | "l" | "c" | "v" } | { k: "i"; id: string; p: number[]; col: string };
export type Op = ">" | "<" | "xa" | "xb" | "in" | "out";
export const OPS: Record<Op, string> = { ">": "maior que", "<": "menor que", xa: "cruzou para cima de", xb: "cruzou para baixo de", in: "entre", out: "fora de" };
/** Uma condição do catálogo (`c`), uma comparação (`c: "cmp"`) ou um grupo (`c: "any"` = OU, `c: "all"` = E). `tf` avalia no tempo maior, só com vela fechada. */
export interface Rule { c: string; n?: number; not?: boolean; tf?: Iv; a?: Expr; op?: Op; b?: Expr; b2?: Expr; of?: Rule[] }
/** Saídas. stop: `atr` = N ATR, `pct` = N %, `swing` = além do último fundo/topo confirmado, com N ATR de folga. */
export interface Exit { stop: { t: "atr" | "pct" | "swing"; v: number }; tp: { t: "r" | "pct" | "atr" | "none"; v: number }; /** stop móvel, em ATR */ trail?: number; /** leva o stop à entrada depois de N R */ be?: number; /** realiza parte em N R */ part?: { r: number; pct: number }; /** sai depois de N velas */ bars?: number }
export const DEF_EXIT: Exit = { stop: { t: "atr", v: 1.5 }, tp: { t: "r", v: 2 } };
/** `rules` valem para compra e, espelhadas, para venda; com `short` a venda tem as próprias regras. */
export interface Strategy { id: string; name: string; dir: Dir | "both"; rules: Rule[]; short?: Rule[]; exit?: Exit; note?: string }

const falses = (d: Candle[]) => new Array<boolean>(d.length).fill(false);
/** Vale na vela do acontecimento e nas n seguintes. */
const recent = (d: Candle[], at: number[], n: number) => { const o = falses(d); for (const a of at) for (let i = a; i <= Math.min(d.length - 1, a + n); i++) o[i] = true; return o; };
const C = (d: Candle[]) => d.map((x) => x.c), H = (d: Candle[]) => d.map((x) => x.h), L = (d: Candle[]) => d.map((x) => x.l);
const cross = (a: number[], b: number[], up: boolean) => a.flatMap((x, i) => (i && (up ? a[i - 1] <= b[i - 1] && x > b[i] : a[i - 1] >= b[i - 1] && x < b[i]) ? [i] : []));
const within = { label: "nas últimas (velas)", min: 0, max: 100 };
/** Vela que toca a zona e não fecha além dela. */
const touch = (x: Candle, z: { hi: number; lo: number }, up: boolean) => (up ? x.l <= z.hi && x.c >= z.lo : x.h >= z.lo && x.c <= z.hi);

const BASE: Cond[] = [
  { id: "trend", n: "Tendência a favor", group: "Tendência", help: "Preço e EMA 50 do lado certo da EMA 200.", f: (d) => falses(d) },
  { id: "ema200", n: "Preço do lado certo da média", group: "Tendência", help: "Compra acima da EMA, venda abaixo.", num: { label: "EMA de", def: 200, min: 2, max: 400 }, f: (d, up, n) => { const e = ema(C(d), n); return d.map((x, i) => (up ? x.c > e[i] : x.c < e[i])); } },
  { id: "stSide", n: "SuperTrend a favor", group: "Tendência", help: "SuperTrend 10 e 3 na direção do trade.", f: (d, up) => { const s = supertrend(d, 10, 3); return d.map((_, i) => !Number.isNaN((up ? s.up : s.dn)[i])); } },
  { id: "adx", n: "Tendência forte (ADX)", group: "Tendência", help: "ADX 14 acima do nível, com o DI do lado certo.", num: { label: "ADX acima de", def: 25, min: 5, max: 80 }, f: (d, up, n) => { const a = dmi(d); return d.map((_, i) => a.a[i] > n && (up ? a.p[i] > a.q[i] : a.q[i] > a.p[i])); } },
  { id: "bos", n: "BOS recente", group: "Estrutura e SMC", help: "Fechou além do último topo (compra) ou fundo (venda), a favor da direção que já vinha.", num: { ...within, def: 15 }, f: (d, up, n) => recent(d, structure(d, 5).filter((b) => b.up === up && !b.choch).map((b) => b.at), n) },
  { id: "choch", n: "CHoCH recente", group: "Estrutura e SMC", help: "Primeira quebra contra a direção anterior: possível virada.", num: { ...within, def: 15 }, f: (d, up, n) => recent(d, structure(d, 5).filter((b) => b.up === up && b.choch).map((b) => b.at), n) },
  { id: "fvg", n: "Preço dentro de um FVG", group: "Estrutura e SMC", help: "Voltou a um Fair Value Gap a favor que ainda não foi preenchido.", num: { label: "criado nas últimas (velas)", def: 50, min: 2, max: 300 }, f: (d, up, n) => { const o = falses(d); for (const g of gaps(d, 0.25)) { if (g.up !== up) continue; for (let i = g.i + 2; i < d.length && i <= g.i + 1 + n; i++) { if (touch(d[i], g, up)) o[i] = true; if (g.end !== null && i >= g.end) break; } } return o; } },
  { id: "newfvg", n: "FVG acabou de se formar", group: "Estrutura e SMC", help: "Um Fair Value Gap a favor nasceu agora.", num: { ...within, def: 2 }, f: (d, up, n) => recent(d, gaps(d, 0.25).filter((g) => g.up === up).map((g) => g.i + 1), n) },
  { id: "ob", n: "Preço dentro de um Order Block", group: "Estrutura e SMC", help: "Voltou à última vela contrária que deu origem à quebra.", num: { label: "criado nas últimas (velas)", def: 100, min: 2, max: 300 }, f: (d, up, n) => { const o = falses(d); for (const b of blocks(d, 5)) if (b.up === up) for (let i = b.from; i < (b.end ?? d.length) && i < b.from + n; i++) if (touch(d[i], b, up)) o[i] = true; return o; } },
  { id: "sweep", n: "Varredura de liquidez", group: "Estrutura e SMC", help: "O pavio passou do último fundo (compra) ou topo (venda) e a vela fechou de volta.", num: { ...within, def: 5 }, f: (d, up, n) => { const pv = pivots(H(d), L(d), 5), at: number[] = []; let k = 0, lv: number | null = null; for (let i = 0; i < d.length; i++) { if (lv !== null) { if (up ? d[i].l < lv : d[i].h > lv) { if (up ? d[i].c > lv : d[i].c < lv) at.push(i); lv = null; } } for (; k < pv.length && pv[k].at <= i; k++) if (pv[k].k === (up ? "l" : "h")) lv = pv[k].p; } return recent(d, at, n); } },
  { id: "fib", n: "Preço na zona de Fibonacci 0,5 a 0,786", group: "Estrutura e SMC", help: "Correção da última pernada confirmada, entre 50% e 78,6%.", f: (d, up) => { const pv = pivots(H(d), L(d), 5), o = falses(d); let k = 0, a: (typeof pv)[number] | null = null, b: (typeof pv)[number] | null = null; for (let i = 0; i < d.length; i++) { if (a && b && (up ? a.k === "l" && b.k === "h" : a.k === "h" && b.k === "l")) { const r = b.p - a.p, z = [b.p - 0.5 * r, b.p - 0.786 * r]; o[i] = touch(d[i], { hi: Math.max(...z), lo: Math.min(...z) }, up); } for (; k < pv.length && pv[k].at <= i; k++) { if (b && b.k !== pv[k].k) a = b; b = pv[k]; } } return o; } },
  { id: "break", n: "Rompimento de máxima ou mínima", group: "Preço", help: "Fechou além da máxima (compra) ou mínima (venda) das últimas velas.", num: { label: "das últimas (velas)", def: 20, min: 3, max: 300 }, f: (d, up, n) => { const v = lag(up ? highest(H(d), n) : lowest(L(d), n)); return d.map((x, i) => (up ? x.c > v[i] : x.c < v[i])); } },
  { id: "cross", n: "Cruzamento das EMAs 9 e 21", group: "Médias", help: "A EMA 9 cruzou a 21 na direção do trade.", num: { ...within, def: 3 }, f: (d, up, n) => recent(d, cross(ema(C(d), 9), ema(C(d), 21), up), n) },
  { id: "pull", n: "Toque na EMA e retomada", group: "Médias", help: "Encostou na média e fechou do lado certo.", num: { label: "EMA de", def: 21, min: 2, max: 400 }, f: (d, up, n) => { const e = ema(C(d), n); return d.map((x, i) => (up ? x.l <= e[i] && x.c > e[i] : x.h >= e[i] && x.c < e[i])); } },
  { id: "vwap", n: "Preço do lado certo da VWAP", group: "Volume", help: "VWAP que reinicia todo dia (UTC).", f: (d, up) => { const { v } = vwap(d, 0); return d.map((x, i) => (up ? x.c > v[i] : x.c < v[i])); } },
  { id: "vol", n: "Volume acima da média", group: "Volume", help: "Volume da vela contra a média de 20.", num: { label: "vezes a média", def: 1.5, min: 0.5, max: 20 }, f: (d, _u, n) => { const v = d.map((x) => x.v), m = lag(sma(v, 20)); return v.map((x, i) => x > n * m[i]); } },
  { id: "rsi", n: "RSI esticado", group: "Osciladores", help: "Compra com RSI abaixo do nível; venda com RSI acima do espelho (ex.: 30 e 70).", num: { label: "nível", def: 30, min: 5, max: 49 }, f: (d, up, n) => rsi(C(d), 14).map((x) => (up ? x < n : x > 100 - n)) },
  { id: "rsiBack", n: "RSI saindo do extremo", group: "Osciladores", help: "RSI voltou de sobrevendido (compra) ou sobrecomprado (venda).", num: { ...within, def: 3 }, f: (d, up, n) => { const r = rsi(C(d), 14), l = r.map(() => (up ? 30 : 70)); return recent(d, cross(r, l, up), n); } },
  { id: "macd", n: "MACD cruzou", group: "Osciladores", help: "MACD cruzou o sinal na direção do trade.", num: { ...within, def: 3 }, f: (d, up, n) => { const m = sub(ema(C(d), 12), ema(C(d), 26)); return recent(d, cross(m, ema(m, 9), up), n); } },
  { id: "bb", n: "Fora da Banda de Bollinger", group: "Osciladores", help: "Tocou a banda de baixo (compra) ou de cima (venda).", f: (d, up) => { const m = sma(C(d), 20), s = stdev(C(d), 20); return d.map((x, i) => (up ? x.l < m[i] - 2 * s[i] : x.h > m[i] + 2 * s[i])); } },
  { id: "engulf", n: "Engolfo", group: "Velas", help: "Vela que engole o corpo da anterior.", num: { ...within, def: 1 }, f: (d, up, n) => recent(d, patterns(d).filter((p) => p.t === "E" && p.up === up).map((p) => p.i), n) },
  { id: "pin", n: "Martelo ou estrela cadente", group: "Velas", help: "Pavio longo de rejeição.", num: { ...within, def: 1 }, f: (d, up, n) => recent(d, patterns(d).filter((p) => p.t === (up ? "M" : "C")).map((p) => p.i), n) },
];
BASE[0].f = (d, up) => { const c = C(d), a = ema(c, 50), b = ema(c, 200); return c.map((x, i) => (up ? x > b[i] && a[i] > b[i] : x < b[i] && a[i] < b[i])); };
function dmi(d: Candle[]) {
  const up = d.map((x, i) => (i ? x.h - d[i - 1].h : NaN)), dn = d.map((x, i) => (i ? d[i - 1].l - x.l : NaN)), t = trueRange(d); t[0] = NaN; const a = rma(t, 14);
  const p = rma(up.map((x, i) => (Number.isNaN(x) ? NaN : x > dn[i] && x > 0 ? x : 0)), 14).map((x, i) => (100 * x) / a[i]), q = rma(dn.map((x, i) => (Number.isNaN(x) ? NaN : x > up[i] && x > 0 ? x : 0)), 14).map((x, i) => (100 * x) / a[i]);
  return { p, q, a: rma(p.map((x, i) => (x + q[i] === 0 ? 0 : (100 * Math.abs(x - q[i])) / (x + q[i]))), 14) };
}
export const CONDS: Cond[] = [...BASE, ...MORE_CONDS, ...PATTERN_CONDS];
export const COND = new Map(CONDS.map((c) => [c.id, c]));

const clampNum = (c: Cond, n: number | undefined) => (c.num ? Math.min(c.num.max, Math.max(c.num.min, Number.isFinite(n) ? (n as number) : c.num.def)) : 0);
const MAXR = 24, txt = (x: unknown, n: number) => (typeof x === "string" ? x.trim().slice(0, n) : "");
function cleanExpr(x: unknown): Expr | null {
  const e = x as Expr | null; if (!e || typeof e !== "object") return null; if (e.k === "n") return Number.isFinite(e.v) && Math.abs(e.v) < 1e12 ? { k: "n", v: e.v } : null; if (e.k === "p") return ["o", "h", "l", "c", "v"].includes(e.f) ? { k: "p", f: e.f } : null;
  if (e.k === "i") { const d = IND.get(String(e.id)); if (!d) return null; const p = cleanParams(d, Array.isArray(e.p) ? e.p : []), cols = colsOf(d, p); if (!cols.length) return null; return { k: "i", id: d.id, p, col: cols.some((c) => c.k === e.col) ? e.col : cols[0].k }; } return null;
}
function cleanRules(l: unknown, depth: number, left: { n: number }): Rule[] {
  if (!Array.isArray(l) || depth > 3) return []; const seen = new Set<string>();
  return l.flatMap((x): Rule[] => { const r = x as Partial<Rule> | null; if (!r || left.n <= 0) return []; const extra = { ...(r.not === true ? { not: true } : {}), ...(isIv(r.tf) ? { tf: r.tf } : {}) }, id = String(r.c);
    if (id === "any" || id === "all") { const of = cleanRules(r.of, depth + 1, left); return of.length ? [{ c: id, of, ...(r.not === true ? { not: true } : {}) }] : []; }
    if (id === "cmp") { const a = cleanExpr(r.a), b = cleanExpr(r.b), op = typeof r.op === "string" && Object.hasOwn(OPS, r.op) ? r.op : null, b2 = op === "in" || op === "out" ? cleanExpr(r.b2) : null; if (!a || !b || !op || ((op === "in" || op === "out") && !b2)) return []; left.n--; return [{ c: "cmp", a, op, b, ...(b2 ? { b2 } : {}), ...extra }]; }
    const c = COND.get(id), key = `${id}:${extra.tf ?? ""}:${!!extra.not}`; if (!c || seen.has(key)) return []; seen.add(key); left.n--; return [{ c: c.id, ...(c.num ? { n: clampNum(c, Number(r.n ?? NaN)) } : {}), ...extra }]; });
}
const lim = (v: unknown, a: number, b: number, d: number) => (Number.isFinite(Number(v)) && v !== null && v !== "" ? Math.min(b, Math.max(a, Number(v))) : d);
export function cleanExit(x: unknown): Exit | undefined {
  const e = x as Partial<Exit> | null; if (!e || typeof e !== "object" || !e.stop || !e.tp) return undefined; const st = (["atr", "pct", "swing"] as const).find((k) => k === e.stop!.t) ?? "atr", tt = (["r", "pct", "atr", "none"] as const).find((k) => k === e.tp!.t) ?? "r";
  return { stop: { t: st, v: lim(e.stop.v, st === "swing" ? 0 : 0.1, st === "pct" ? 50 : 20, st === "swing" ? 0.2 : 1.5) }, tp: { t: tt, v: tt === "none" ? 0 : lim(e.tp.v, 0.1, tt === "pct" ? 500 : 50, 2) }, ...(e.trail ? { trail: lim(e.trail, 0.2, 20, 2) } : {}), ...(e.be ? { be: lim(e.be, 0.2, 20, 1) } : {}), ...(e.part?.r && e.part.pct ? { part: { r: lim(e.part.r, 0.2, 20, 1), pct: lim(e.part.pct, 5, 95, 50) } } : {}), ...(e.bars ? { bars: Math.round(lim(e.bars, 1, 2000, 60)) } : {}) };
}
/** Aceita só o que existe no catálogo (vem do aparelho do usuário ou da IA). */
export function cleanStrategy(x: unknown): Strategy | null {
  const s = x as Partial<Strategy> | null; if (!s || typeof s.id !== "string" || typeof s.name !== "string" || !Array.isArray(s.rules)) return null; const left = { n: MAXR }, rules = cleanRules(s.rules, 0, left), short = Array.isArray(s.short) ? cleanRules(s.short, 0, left) : [], exit = cleanExit(s.exit), note = txt(s.note, 400);
  return { id: s.id.slice(0, 40), name: txt(s.name, 60) || "Minha estratégia", dir: s.dir === "long" || s.dir === "short" ? s.dir : "both", rules, ...(short.length ? { short } : {}), ...(exit ? { exit } : {}), ...(note ? { note } : {}) };
}
/** Junta velas em um tempo maior. Cada vela guarda até onde vai; a última pode estar incompleta. */
export function resample(d: Candle[], tf: Iv): Candle[] {
  const { ms } = ivOf(tf), out: Candle[] = [], start = (t: number) => (tf === "W" ? Math.floor((t - 3456e5) / ms) * ms + 3456e5 : tf === "M" ? Date.UTC(new Date(t).getUTCFullYear(), new Date(t).getUTCMonth()) : Math.floor(t / ms) * ms);
  for (const x of d) { const t = start(x.t), l = out[out.length - 1]; if (l && l.t === t) { l.h = Math.max(l.h, x.h); l.l = Math.min(l.l, x.l); l.c = x.c; l.v += x.v; } else out.push({ ...x, t }); } return out;
}
const endOf = (t: number, tf: Iv) => { if (tf !== "M") return t + ivOf(tf).ms; const x = new Date(t); return Date.UTC(x.getUTCFullYear(), x.getUTCMonth() + 1); };
/** Várias estratégias nas mesmas velas repetem condições: cada coluna é calculada uma vez só. */
interface Kept { cols: Map<string, boolean[]>; nums: Map<string, number[]>; hi: Map<Iv, { d: Candle[]; at: Int32Array }>; step: number }
const kept = new WeakMap<Candle[], Kept>();
function keep(d: Candle[]): Kept { let m = kept.get(d); if (!m) { let step = Infinity; for (let i = 1; i < Math.min(d.length, 60); i++) step = Math.min(step, d[i].t - d[i - 1].t); kept.set(d, (m = { cols: new Map(), nums: new Map(), hi: new Map(), step: Number.isFinite(step) ? step : 0 })); } return m; }
/** Velas do tempo maior e, para cada vela de `d`, o índice da última vela maior que JÁ FECHOU naquele instante (−1 = nenhuma). */
function higher(d: Candle[], tf: Iv) { const m = keep(d); let h = m.hi.get(tf); if (!h) { const r = resample(d, tf), at = new Int32Array(d.length).fill(-1); let k = -1; for (let i = 0; i < d.length; i++) { while (k + 1 < r.length && endOf(r[k + 1].t, tf) <= d[i].t + m.step) k++; at[i] = k; } m.hi.set(tf, (h = { d: r, at })); } return h; }
function values(d: Candle[], e: Expr): number[] { if (e.k === "n") return new Array<number>(d.length).fill(e.v); const m = keep(d), k = JSON.stringify(e); let v = m.nums.get(k); if (!v) { v = e.k === "p" ? d.map((x) => x[e.f]) : IND.get(e.id)!.f(d, e.p)[e.col] ?? d.map(() => NaN); m.nums.set(k, v); } return v; }
const FLIP: Record<Op, Op> = { ">": "<", "<": ">", xa: "xb", xb: "xa", in: "in", out: "out" };
/** Espelho de uma comparação para a venda: RSI > 60 vira RSI < 40; MACD > 0 vira MACD < 0. */
export function mirror(r: Rule): Rule { const pair = (n: Expr | undefined, o: Expr | undefined): Expr | undefined => { if (n?.k !== "n" || o?.k !== "i") return n; const d = IND.get(o.id); return { k: "n", v: d?.min === 0 && d.max === 100 ? 100 - n.v : d?.main || d?.cat === "Volume" || d?.cat === "Volatilidade" ? n.v : -n.v || 0 }; }; return { ...r, a: pair(r.a, r.b), op: FLIP[r.op!], b: pair(r.b, r.a), ...(r.b2 ? { b2: pair(r.b2, r.a) } : {}) }; }
function compare(d: Candle[], r: Rule): boolean[] { const a = values(d, r.a!), b = values(d, r.b!), z = r.b2 ? values(d, r.b2) : b; return d.map((_, i) => { const x = a[i], y = b[i]; if (Number.isNaN(x) || Number.isNaN(y) || Number.isNaN(z[i])) return false; switch (r.op) { case ">": return x > y; case "<": return x < y; case "xa": return i > 0 && a[i - 1] <= b[i - 1] && x > y; case "xb": return i > 0 && a[i - 1] >= b[i - 1] && x < y; case "in": return x >= Math.min(y, z[i]) && x <= Math.max(y, z[i]); default: return x < Math.min(y, z[i]) || x > Math.max(y, z[i]); } }); }
/** Coluna verdadeira/falsa de uma regra para compra (`up`) ou venda. `own` = a venda tem regras próprias, então nada é espelhado. */
export function column(d: Candle[], r: Rule, up: boolean, own = false): boolean[] {
  const m = keep(d), k = `${up}${own}${JSON.stringify(r)}`; let v = m.cols.get(k); if (v) return v;
  if (r.tf && ivOf(r.tf).ms > m.step) { const h = higher(d, r.tf), c = column(h.d, { ...r, tf: undefined, not: undefined }, up, own); v = d.map((_, i) => h.at[i] >= 0 && c[h.at[i]]); if (r.not) v = v.map((x, i) => h.at[i] >= 0 && !x); }
  else { if (r.c === "any" || r.c === "all") { const l = (r.of ?? []).map((x) => column(d, x, up, own)); v = d.map((_, i) => (r.c === "any" ? l.some((c) => c[i]) : l.every((c) => c[i]))); } else if (r.c === "cmp") v = compare(d, up || own ? r : mirror(r)); else { const c = COND.get(r.c); v = c ? c.f(d, up, clampNum(c, r.n)) : falses(d); } if (r.not) v = v.map((x) => !x); }
  m.cols.set(k, v); return v;
}
export const rulesOf = (s: Strategy, dir: Dir) => (dir === "short" && s.short?.length ? s.short : s.rules);
export interface Signal { i: number; dir: Dir; /** preços definidos por um script */ stop?: number; tp?: number }
/** Velas em que TODAS as condições passaram a valer juntas (só a primeira vela de cada vez). */
export function signals(d: Candle[], s: Strategy): Signal[] {
  if (d.length < 30) return []; const out: Signal[] = [];
  for (const dir of ["long", "short"] as const) { if (s.dir !== "both" && s.dir !== dir) continue; const rules = rulesOf(s, dir); if (!rules.length) continue; const own = dir === "short" && rules === s.short, cols = rules.map((r) => column(d, r, dir === "long", own));
    let was = false; for (let i = 0; i < d.length; i++) { const on = cols.every((c) => c[i]); if (on && !was) out.push({ i, dir }); was = on; } }
  return out.sort((a, b) => a.i - b.i);
}
/** Sinal mais novo, com até `max` velas fechadas depois dele. `d` deve conter só velas fechadas. */
export function lastSignal(d: Candle[], s: Strategy, max: number): (Signal & { ago: number }) | null { const x = signals(d, s).at(-1); if (!x) return null; const ago = d.length - 1 - x.i; return ago <= max ? { ...x, ago } : null; }
/** Situação de cada regra na última vela fechada: o que já vale e o que falta. */
export const explain = (d: Candle[], s: Strategy, dir: Dir) => rulesOf(s, dir).map((r) => ({ rule: r, ok: !!column(d, r, dir === "long", dir === "short" && !!s.short?.length).at(-1), text: ruleText(r) }));
export const exprText = (e: Expr | undefined): string => (!e ? "?" : e.k === "n" ? e.v.toLocaleString("pt-BR") : e.k === "p" ? { o: "Abertura", h: "Máxima", l: "Mínima", c: "Fechamento", v: "Volume" }[e.f] : `${e.id}${e.p.length ? ` ${e.p.join(", ")}` : ""}${colsOf(IND.get(e.id)!, e.p).length > 1 ? ` (${colsOf(IND.get(e.id)!, e.p).find((c) => c.k === e.col)?.t ?? e.col})` : ""}`);
export function ruleText(r: Rule): string { const no = r.not ? "NÃO " : "", at = r.tf ? ` no ${ivOf(r.tf).label}` : ""; if (r.c === "any" || r.c === "all") return `${no}(${(r.of ?? []).map(ruleText).join(r.c === "any" ? " OU " : " E ")})`; if (r.c === "cmp") return `${no}${exprText(r.a)} ${OPS[r.op!]} ${exprText(r.b)}${r.b2 ? ` e ${exprText(r.b2)}` : ""}${at}`; const c = COND.get(r.c); return `${no}${c?.n ?? r.c}${c?.num ? ` (${r.n ?? c.num.def})` : ""}${at}`; }
export const exitText = (e: Exit = DEF_EXIT) => { const f = (n: number) => n.toLocaleString("pt-BR"); return [e.stop.t === "atr" ? `stop a ${f(e.stop.v)} ATR` : e.stop.t === "pct" ? `stop a ${f(e.stop.v)}%` : `stop além do último fundo ou topo, com ${f(e.stop.v)} ATR de folga`, e.tp.t === "none" ? "sem alvo fixo" : `alvo de ${f(e.tp.v)}${e.tp.t === "r" ? "x o risco" : e.tp.t === "pct" ? "%" : " ATR"}`, ...(e.part ? [`realiza ${f(e.part.pct)}% em ${f(e.part.r)}R`] : []), ...(e.be ? [`stop na entrada depois de ${f(e.be)}R`] : []), ...(e.trail ? [`stop móvel de ${f(e.trail)} ATR`] : []), ...(e.bars ? [`sai em ${f(e.bars)} velas`] : [])].join(", "); };
/** Tempo maior que confirma a direção na busca. */
export const HIGHER: Partial<Record<Iv, Iv>> = { "1": "15", "3": "30", "5": "60", "15": "240", "30": "240", "60": "240", "120": "D", "240": "D", "360": "D", "720": "D", D: "W" };
/** A tendência (EMA 50 e 200) nas velas do tempo maior está a favor? Com poucas velas, usa só a EMA 50. */
export function trendOk(d: Candle[], dir: Dir): boolean { if (d.length < 60) return false; const up = dir === "long"; if (d.length >= 210) return column(d, { c: "trend" }, up).at(-1)!; return column(d, { c: "ema200", n: 50 }, up).at(-1)!; }
export interface Outcome { n: number; win: number; loss: number; flat: number; r: number }
export const FEE_PCT = 0.055;
/** O que aconteceu depois de cada sinal nas velas dadas: stop a 1,5 ATR e alvo no dobro do risco, até 60 velas, com taxa dos dois lados.
 *  Se stop e alvo cabem na mesma vela, conta stop. Sinais recentes demais para terem resultado ficam de fora. É passado, não promessa. */
export function outcomes(d: Candle[], sg: Signal[]): Outcome {
  const a = atr14(d), o: Outcome = { n: 0, win: 0, loss: 0, flat: 0, r: 0 };
  for (const x of sg) { const e = d[x.i].c, risk = 1.5 * a[x.i], s = x.dir === "long" ? 1 : -1; if (!(risk > 0)) continue; let r: number | null = null;
    for (let i = x.i + 1; i < d.length && i <= x.i + 60; i++) { const bad = s > 0 ? d[i].l <= e - risk : d[i].h >= e + risk, good = s > 0 ? d[i].h >= e + 2 * risk : d[i].l <= e - 2 * risk; if (bad) { r = -1; break; } if (good) { r = 2; break; } if (i === x.i + 60) r = (s * (d[i].c - e)) / risk; }
    if (r === null) continue; o.n++; if (r === 2) o.win++; else if (r === -1) o.loss++; else o.flat++; o.r += r - (2 * FEE_PCT * e) / 100 / risk; }
  return { ...o, r: o.n ? o.r / o.n : 0 };
}
