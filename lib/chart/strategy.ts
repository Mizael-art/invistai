/** Estratégias montadas pelo usuário: uma lista de condições que precisam valer juntas. A mesma conta marca o gráfico e procura nas moedas.
 *  Tudo é decidido na vela fechada, só com o que já existia nela. São conceitos públicos; nenhuma regra dos robôs do TRADEON mora aqui. */
import type { Candle } from "@/lib/futures/market";
import { blocks, gaps, patterns, structure, supertrend, trueRange, vwap } from "./indicators";
import { ema, highest, lag, lowest, pivots, rma, rsi, sma, stdev, sub } from "./math";

export type Dir = "long" | "short";
/** `n` = número que o usuário pode mudar (velas, nível etc.). */
export interface Cond { id: string; n: string; group: string; help: string; num?: { label: string; def: number; min: number; max: number }; f: (d: Candle[], up: boolean, n: number) => boolean[] }
export interface Rule { c: string; n?: number }
export interface Strategy { id: string; name: string; dir: Dir | "both"; rules: Rule[] }

const falses = (d: Candle[]) => new Array<boolean>(d.length).fill(false);
/** Vale na vela do acontecimento e nas n seguintes. */
const recent = (d: Candle[], at: number[], n: number) => { const o = falses(d); for (const a of at) for (let i = a; i <= Math.min(d.length - 1, a + n); i++) o[i] = true; return o; };
const C = (d: Candle[]) => d.map((x) => x.c), H = (d: Candle[]) => d.map((x) => x.h), L = (d: Candle[]) => d.map((x) => x.l);
const cross = (a: number[], b: number[], up: boolean) => a.flatMap((x, i) => (i && (up ? a[i - 1] <= b[i - 1] && x > b[i] : a[i - 1] >= b[i - 1] && x < b[i]) ? [i] : []));
const within = { label: "nas últimas (velas)", min: 0, max: 100 };
/** Vela que toca a zona e não fecha além dela. */
const touch = (x: Candle, z: { hi: number; lo: number }, up: boolean) => (up ? x.l <= z.hi && x.c >= z.lo : x.h >= z.lo && x.c <= z.hi);

export const CONDS: Cond[] = [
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
CONDS[0].f = (d, up) => { const c = C(d), a = ema(c, 50), b = ema(c, 200); return c.map((x, i) => (up ? x > b[i] && a[i] > b[i] : x < b[i] && a[i] < b[i])); };
function dmi(d: Candle[]) {
  const up = d.map((x, i) => (i ? x.h - d[i - 1].h : NaN)), dn = d.map((x, i) => (i ? d[i - 1].l - x.l : NaN)), t = trueRange(d); t[0] = NaN; const a = rma(t, 14);
  const p = rma(up.map((x, i) => (Number.isNaN(x) ? NaN : x > dn[i] && x > 0 ? x : 0)), 14).map((x, i) => (100 * x) / a[i]), q = rma(dn.map((x, i) => (Number.isNaN(x) ? NaN : x > up[i] && x > 0 ? x : 0)), 14).map((x, i) => (100 * x) / a[i]);
  return { p, q, a: rma(p.map((x, i) => (x + q[i] === 0 ? 0 : (100 * Math.abs(x - q[i])) / (x + q[i]))), 14) };
}
export const COND = new Map(CONDS.map((c) => [c.id, c]));

export const PRESETS: Strategy[] = [
  { id: "p-bosfvg", name: "BOS + FVG na tendência", dir: "both", rules: [{ c: "trend" }, { c: "bos", n: 20 }, { c: "fvg", n: 50 }] },
  { id: "p-chochob", name: "CHoCH + Order Block", dir: "both", rules: [{ c: "choch", n: 30 }, { c: "ob", n: 50 }] },
  { id: "p-sweep", name: "Varredura + CHoCH", dir: "both", rules: [{ c: "sweep", n: 20 }, { c: "choch", n: 5 }] },
  { id: "p-obfvg", name: "Order Block + FVG juntos", dir: "both", rules: [{ c: "ob", n: 100 }, { c: "fvg", n: 50 }] },
  { id: "p-fib", name: "Fibonacci + rejeição na tendência", dir: "both", rules: [{ c: "trend" }, { c: "fib" }, { c: "pin", n: 1 }] },
  { id: "p-break", name: "Rompimento com volume", dir: "both", rules: [{ c: "break", n: 20 }, { c: "vol", n: 2 }] },
  { id: "p-pull", name: "Volta à EMA 21 na tendência", dir: "both", rules: [{ c: "trend" }, { c: "pull", n: 21 }, { c: "adx", n: 25 }] },
  { id: "p-rsi", name: "RSI voltando do extremo + VWAP", dir: "both", rules: [{ c: "rsiBack", n: 3 }, { c: "vwap" }] },
];
const clampNum = (c: Cond, n: number | undefined) => (c.num ? Math.min(c.num.max, Math.max(c.num.min, Number.isFinite(n) ? (n as number) : c.num.def)) : 0);
/** Aceita só o que existe no catálogo (vem do aparelho do usuário). */
export function cleanStrategy(x: unknown): Strategy | null {
  const s = x as Partial<Strategy> | null; if (!s || typeof s.id !== "string" || typeof s.name !== "string" || !Array.isArray(s.rules)) return null;
  const seen = new Set<string>(), rules = s.rules.flatMap((r) => { const c = COND.get(String(r?.c)); if (!c || seen.has(c.id)) return []; seen.add(c.id); return [c.num ? { c: c.id, n: clampNum(c, Number(r.n ?? NaN)) } : { c: c.id }]; });
  return { id: s.id.slice(0, 40), name: s.name.trim().slice(0, 60) || "Minha estratégia", dir: s.dir === "long" || s.dir === "short" ? s.dir : "both", rules };
}
export interface Signal { i: number; dir: Dir }
/** Velas em que TODAS as condições passaram a valer juntas (só a primeira vela de cada vez). */
export function signals(d: Candle[], s: Strategy): Signal[] {
  if (!s.rules.length || d.length < 30) return []; const out: Signal[] = [];
  for (const dir of ["long", "short"] as const) { if (s.dir !== "both" && s.dir !== dir) continue;
    const cols = s.rules.map((r) => { const c = COND.get(r.c); return c ? c.f(d, dir === "long", clampNum(c, r.n)) : falses(d); });
    let was = false; for (let i = 0; i < d.length; i++) { const on = cols.every((c) => c[i]); if (on && !was) out.push({ i, dir }); was = on; } }
  return out.sort((a, b) => a.i - b.i);
}
/** Sinal mais novo, com até `max` velas fechadas depois dele. `d` deve conter só velas fechadas. */
export function lastSignal(d: Candle[], s: Strategy, max: number): (Signal & { ago: number }) | null { const x = signals(d, s).at(-1); if (!x) return null; const ago = d.length - 1 - x.i; return ago <= max ? { ...x, ago } : null; }
