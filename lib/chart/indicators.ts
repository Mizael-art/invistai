/** Catálogo de indicadores do gráfico do TRADEON. São contas públicas e conhecidas; nenhuma regra dos robôs mora aqui.
 *  Cada um devolve colunas do tamanho das velas; `ProChart` só desenha. Sem limite de quantos o usuário liga ao mesmo tempo. */
import type { Candle } from "@/lib/futures/market";
import { add, chg, cum, div, ema, highest, hma, lag, line, linreg, lowest, meanDev, mul, nan, pivots, rma, rsi, slope, sma, stdev, stoch, sub, sum, win, wma, type Nums } from "./math";

export type Kind = "line" | "bar" | "dot";
export interface Col { k: string; t: string; c?: string; as?: Kind; /** barras verdes acima de zero e vermelhas abaixo */ sign?: boolean; dash?: boolean }
export interface Fill { a: string; b: string; up: string; dn?: string }
/** Marcas que não são linha: zonas (FVG), rótulos (BOS), perfil de volume. O desenho fica em features/chart/special.ts. */
export type Special = "volume" | "profile" | "fvg" | "structure" | "sessions" | "zigzag" | "patterns" | "blocks";
export interface Ind { id: string; n: string; cat: Cat; main?: boolean; p: [string, number][]; cols: Col[] | ((p: number[]) => Col[]); hl?: number[]; min?: number; max?: number; fill?: Fill[]; special?: Special; tip?: string; f: (d: Candle[], p: number[]) => Record<string, Nums> }
export const CATS = ["Médias", "Bandas e canais", "Tendência", "Osciladores", "Volume", "Volatilidade", "Estrutura e SMC"] as const;
export type Cat = (typeof CATS)[number];

const O = (d: Candle[]) => d.map((x) => x.o), H = (d: Candle[]) => d.map((x) => x.h), L = (d: Candle[]) => d.map((x) => x.l), C = (d: Candle[]) => d.map((x) => x.c), V = (d: Candle[]) => d.map((x) => x.v);
const hl2 = (d: Candle[]) => d.map((x) => (x.h + x.l) / 2), hlc3 = (d: Candle[]) => d.map((x) => (x.h + x.l + x.c) / 3);
export const trueRange = (d: Candle[]): Nums => d.map((x, i) => (i ? Math.max(x.h - x.l, Math.abs(x.h - d[i - 1].c), Math.abs(x.l - d[i - 1].c)) : x.h - x.l));
const atr = (d: Candle[], n: number) => rma(trueRange(d), n);
const B = "#2962FF", R = "#FF6474", G = "#20C997", Y = "#F5A623", U = "#C084FC", W = "#22D3EE", K = "#F472B6", X = "#9CA3AF";
const one = (t: string, c = B): Col[] => [{ k: "v", t, c }];
const ma = (id: string, n: string, len: number, f: (d: Candle[], p: number[]) => Nums, c = B, p: [string, number][] = [["Período", len]]): Ind => ({ id, n, cat: "Médias", main: true, p, cols: one(id, c), f: (d, q) => ({ v: f(d, q) }) });
const dayKey = (t: number, kind: number) => { const x = new Date(t); return kind === 2 ? `${x.getUTCFullYear()}-${x.getUTCMonth()}` : kind === 1 ? `${Math.floor((Math.floor(t / 864e5) + 3) / 7)}` : `${Math.floor(t / 864e5)}`; };

function adx(d: Candle[], n: number, m: number) {
  const up = chg(H(d)), dn = mul(chg(L(d)), -1), tr = trueRange(d); tr[0] = NaN;
  const pd = rma(up.map((x, i) => (Number.isNaN(x) ? NaN : x > dn[i] && x > 0 ? x : 0)), n), md = rma(dn.map((x, i) => (Number.isNaN(x) ? NaN : x > up[i] && x > 0 ? x : 0)), n), a = rma(tr, n);
  const p = mul(div(pd, a), 100), q = mul(div(md, a), 100); return { p, q, a: rma(mul(div(sub(p, q).map(Math.abs), add(p, q)), 100), m) };
}
export function supertrend(d: Candle[], n: number, k: number) {
  const a = atr(d, n), up = nan(d.length), dn = nan(d.length); let ub = NaN, lb = NaN, dir = 1;
  for (let i = 0; i < d.length; i++) { if (Number.isNaN(a[i])) continue; const m = (d[i].h + d[i].l) / 2, u = m + k * a[i], l = m - k * a[i], pc = d[i - 1]?.c ?? d[i].c;
    const nu = Number.isNaN(ub) || u < ub || pc > ub ? u : ub, nl = Number.isNaN(lb) || l > lb || pc < lb ? l : lb;
    if (!Number.isNaN(ub)) dir = dir > 0 ? (d[i].c < nl ? -1 : 1) : d[i].c > nu ? 1 : -1; ub = nu; lb = nl; if (dir > 0) up[i] = lb; else dn[i] = ub; }
  return { up, dn };
}
function psar(d: Candle[], step: number, max: number): Nums {
  const out = nan(d.length); if (d.length < 2) return out; let up = d[1].c >= d[0].c, s = up ? d[0].l : d[0].h, ep = up ? d[1].h : d[1].l, af = step; out[1] = s;
  for (let i = 2; i < d.length; i++) { s += af * (ep - s); if (up) { s = Math.min(s, d[i - 1].l, d[i - 2].l); if (d[i].l < s) { up = false; s = ep; ep = d[i].l; af = step; } else if (d[i].h > ep) { ep = d[i].h; af = Math.min(max, af + step); } }
    else { s = Math.max(s, d[i - 1].h, d[i - 2].h); if (d[i].h > s) { up = true; s = ep; ep = d[i].h; af = step; } else if (d[i].l < ep) { ep = d[i].l; af = Math.min(max, af + step); } } out[i] = s; }
  return out;
}
/** VWAP com reinício por dia (0), semana (1) ou mês (2), no horário UTC, e desvio ponderado pelo volume. */
export function vwap(d: Candle[], kind: number) {
  const v = nan(d.length), s = nan(d.length); let key = "", pv = 0, vv = 0, p2 = 0;
  d.forEach((x, i) => { const k = dayKey(x.t, kind); if (k !== key) { key = k; pv = vv = p2 = 0; } const p = (x.h + x.l + x.c) / 3; pv += p * x.v; vv += x.v; p2 += p * p * x.v; if (vv > 0) { v[i] = pv / vv; s[i] = Math.sqrt(Math.max(0, p2 / vv - v[i] ** 2)); } });
  return { v, s };
}
/** Máxima, mínima e fechamento do período anterior inteiro, por vela. */
function prev(d: Candle[], kind: number) {
  const h = nan(d.length), l = nan(d.length), c = nan(d.length); let key = "", a = { h: NaN, l: NaN, c: NaN }, cur = { h: -Infinity, l: Infinity, c: NaN }, n = 0;
  d.forEach((x, i) => { const k = dayKey(x.t, kind); if (k !== key) { if (key && n > 1) a = cur; key = k; n++; cur = { h: -Infinity, l: Infinity, c: NaN }; } cur = { h: Math.max(cur.h, x.h), l: Math.min(cur.l, x.l), c: x.c }; h[i] = a.h; l[i] = a.l; c[i] = a.c; });
  return { h, l, c };
}
const mfv = (d: Candle[]) => d.map((x) => (x.h === x.l ? 0 : ((x.c - x.l - (x.h - x.c)) / (x.h - x.l)) * x.v));
const obv = (d: Candle[]) => cum(d.map((x, i) => (i ? Math.sign(x.c - d[i - 1].c) * x.v : 0)));
const swma = (a: Nums) => win(a, 4, (f) => (a[f] + 2 * a[f + 1] + 2 * a[f + 2] + a[f + 3]) / 6);
const rate = (a: Nums, n: number) => mul(div(chg(a, n), lag(a, n)), 100);

export const INDICATORS: Ind[] = [
  // ---------- Médias ----------
  ma("SMA", "Média móvel simples (SMA)", 20, (d, [n]) => sma(C(d), n), Y),
  ma("EMA", "Média móvel exponencial (EMA)", 21, (d, [n]) => ema(C(d), n), B),
  ma("WMA", "Média ponderada (WMA)", 20, (d, [n]) => wma(C(d), n), W),
  ma("RMA", "Média suavizada de Wilder (RMA/SMMA)", 14, (d, [n]) => rma(C(d), n), U),
  ma("HMA", "Média de Hull (HMA)", 21, (d, [n]) => hma(C(d), n), G),
  ma("DEMA", "Média exponencial dupla (DEMA)", 21, (d, [n]) => { const e = ema(C(d), n); return sub(mul(e, 2), ema(e, n)); }, K),
  ma("TEMA", "Média exponencial tripla (TEMA)", 21, (d, [n]) => { const a = ema(C(d), n), b = ema(a, n), c = ema(b, n); return a.map((x, i) => 3 * x - 3 * b[i] + c[i]); }, R),
  ma("VWMA", "Média ponderada por volume (VWMA)", 20, (d, [n]) => div(sum(d.map((x) => x.c * x.v), n), sum(V(d), n)), Y),
  ma("LSMA", "Média de mínimos quadrados (LSMA)", 25, (d, [n]) => linreg(C(d), n), W),
  ma("ALMA", "Média de Arnaud Legoux (ALMA)", 9, (d, [n, o, s]) => { const c = C(d), m = o * (n - 1), q = n / s, w = Array.from({ length: n }, (_, i) => Math.exp(-((i - m) ** 2) / (2 * q * q))), t = w.reduce((a, b) => a + b, 0); return win(c, n, (f) => w.reduce((a, b, i) => a + b * c[f + i], 0) / t); }, U, [["Período", 9], ["Deslocamento", 0.85], ["Sigma", 6]]),
  ma("KAMA", "Média adaptativa de Kaufman (KAMA)", 10, (d, [n, f, s]) => { const c = C(d), mv = chg(c, n), vol = sum(chg(c).map(Math.abs), n), out = nan(c.length); let k = NaN; for (let i = 0; i < c.length; i++) { if (Number.isNaN(vol[i])) continue; const er = vol[i] === 0 ? 0 : Math.abs(mv[i]) / vol[i], a = (er * (2 / (f + 1) - 2 / (s + 1)) + 2 / (s + 1)) ** 2; k = Number.isNaN(k) ? c[i] : k + a * (c[i] - k); out[i] = k; } return out; }, G, [["Período", 10], ["Rápida", 2], ["Lenta", 30]]),
  ma("ZLEMA", "Média sem atraso (ZLEMA)", 21, (d, [n]) => { const c = C(d), g = Math.floor((n - 1) / 2); return ema(c.map((x, i) => (i < g ? NaN : 2 * x - c[i - g])), n); }, K),
  ma("TRIMA", "Média triangular (TRIMA)", 20, (d, [n]) => sma(sma(C(d), Math.ceil(n / 2)), Math.floor(n / 2) + 1), Y),
  ma("MCG", "Média dinâmica de McGinley", 14, (d, [n]) => { const c = C(d), s = ema(c, n); let m = NaN; return s.map((x, i) => { if (Number.isNaN(x)) return NaN; m = Number.isNaN(m) ? x : m + (c[i] - m) / (n * (c[i] / m) ** 4); return m; }); }, R),
  { id: "MA4", n: "Quatro EMAs juntas", cat: "Médias", main: true, p: [["EMA 1", 9], ["EMA 2", 21], ["EMA 3", 50], ["EMA 4", 200]], cols: (p) => p.map((n, i) => ({ k: `e${i}`, t: `EMA${n}`, c: [Y, B, U, "#8A94A6"][i] })), f: (d, p) => Object.fromEntries(p.map((n, i) => [`e${i}`, ema(C(d), n)])) },
  { id: "GMMA", n: "Leque de médias de Guppy (GMMA)", cat: "Médias", main: true, p: [], cols: [3, 5, 8, 10, 12, 15, 30, 35, 40, 45, 50, 60].map((n, i) => ({ k: `e${n}`, t: `${n}`, c: i < 6 ? "rgba(41,98,255,.75)" : "rgba(255,100,116,.75)" })), f: (d) => Object.fromEntries([3, 5, 8, 10, 12, 15, 30, 35, 40, 45, 50, 60].map((n) => [`e${n}`, ema(C(d), n)])) },
  // ---------- Bandas e canais ----------
  { id: "BB", n: "Bandas de Bollinger", cat: "Bandas e canais", main: true, p: [["Período", 20], ["Desvios", 2]], cols: [{ k: "m", t: "Meio", c: Y }, { k: "u", t: "Topo", c: B }, { k: "l", t: "Base", c: B }], fill: [{ a: "u", b: "l", up: "rgba(41,98,255,.07)" }], f: (d, [n, k]) => { const c = C(d), m = sma(c, n), s = mul(stdev(c, n), k); return { m, u: add(m, s), l: sub(m, s) }; } },
  { id: "KC", n: "Canal de Keltner", cat: "Bandas e canais", main: true, p: [["Período", 20], ["Multiplicador", 2], ["ATR", 10]], cols: [{ k: "m", t: "Meio", c: Y }, { k: "u", t: "Topo", c: W }, { k: "l", t: "Base", c: W }], fill: [{ a: "u", b: "l", up: "rgba(34,211,238,.06)" }], f: (d, [n, k, a]) => { const m = ema(C(d), n), s = mul(atr(d, a), k); return { m, u: add(m, s), l: sub(m, s) }; } },
  { id: "DC", n: "Canal de Donchian", cat: "Bandas e canais", main: true, p: [["Período", 20]], cols: [{ k: "m", t: "Meio", c: Y }, { k: "u", t: "Topo", c: B }, { k: "l", t: "Base", c: B }], fill: [{ a: "u", b: "l", up: "rgba(41,98,255,.06)" }], f: (d, [n]) => { const u = highest(H(d), n), l = lowest(L(d), n); return { u, l, m: mul(add(u, l), 0.5) }; } },
  { id: "ENV", n: "Envelope de média", cat: "Bandas e canais", main: true, p: [["Período", 20], ["Distância %", 5]], cols: [{ k: "m", t: "Meio", c: Y }, { k: "u", t: "Topo", c: G }, { k: "l", t: "Base", c: R }], f: (d, [n, k]) => { const m = sma(C(d), n); return { m, u: mul(m, 1 + k / 100), l: mul(m, 1 - k / 100) }; } },
  { id: "LRC", n: "Canal de regressão linear", cat: "Bandas e canais", main: true, p: [["Velas", 100], ["Desvios", 2]], cols: [{ k: "m", t: "Meio", c: Y }, { k: "u", t: "Topo", c: B }, { k: "l", t: "Base", c: R }], fill: [{ a: "u", b: "l", up: "rgba(41,98,255,.07)" }], tip: "Reta calculada nas últimas velas; muda a cada vela nova.", f: (d, [n, k]) => { const c = C(d), m = nan(c.length), u = nan(c.length), l = nan(c.length), t = c.length - 1, f = Math.max(0, t - n + 1); if (t < 1) return { m, u, l }; const [a, b] = line(c, f, t); let s = 0; for (let i = f; i <= t; i++) { m[i] = b + a * (i - f); s += (c[i] - m[i]) ** 2; } s = Math.sqrt(s / (t - f + 1)) * k; for (let i = f; i <= t; i++) { u[i] = m[i] + s; l[i] = m[i] - s; } return { m, u, l }; } },
  { id: "BBW", n: "Largura das Bandas de Bollinger", cat: "Bandas e canais", p: [["Período", 20], ["Desvios", 2]], cols: one("BBW"), f: (d, [n, k]) => { const c = C(d); return { v: mul(div(mul(stdev(c, n), 2 * k), sma(c, n)), 100) }; } },
  { id: "BBP", n: "Bollinger %B", cat: "Bandas e canais", p: [["Período", 20], ["Desvios", 2]], cols: one("%B"), hl: [0, 0.5, 1], f: (d, [n, k]) => { const c = C(d), m = sma(c, n), s = mul(stdev(c, n), k); return { v: c.map((x, i) => (Number.isNaN(s[i]) ? NaN : s[i] === 0 ? 0.5 : (x - m[i] + s[i]) / (2 * s[i]))) }; } },
  // ---------- Tendência ----------
  { id: "ST", n: "SuperTrend", cat: "Tendência", main: true, p: [["ATR", 10], ["Multiplicador", 3]], cols: [{ k: "up", t: "Alta", c: G }, { k: "dn", t: "Baixa", c: R }], f: (d, [n, k]) => supertrend(d, n, k) },
  { id: "PSAR", n: "SAR parabólico", cat: "Tendência", main: true, p: [["Passo", 0.02], ["Máximo", 0.2]], cols: [{ k: "v", t: "SAR", c: W, as: "dot" }], f: (d, [s, m]) => ({ v: psar(d, s, m) }) },
  { id: "ICHI", n: "Nuvem de Ichimoku", cat: "Tendência", main: true, p: [["Conversão", 9], ["Base", 26], ["Span B", 52], ["Avanço", 26]], cols: [{ k: "t", t: "Conversão", c: B }, { k: "k", t: "Base", c: R }, { k: "a", t: "Span A", c: G }, { k: "b", t: "Span B", c: K }, { k: "c", t: "Atraso", c: X }], fill: [{ a: "a", b: "b", up: "rgba(32,201,151,.12)", dn: "rgba(255,100,116,.12)" }], tip: "A nuvem aparece até a última vela; a parte à frente dela não é desenhada.", f: (d, [n, m, s, g]) => { const mid = (q: number) => mul(add(highest(H(d), q), lowest(L(d), q)), 0.5), t = mid(n), k = mid(m), z = Math.max(0, g - 1), c = C(d); return { t, k, a: lag(mul(add(t, k), 0.5), z), b: lag(mid(s), z), c: c.map((_, i) => c[i + z] ?? NaN) }; } },
  { id: "ALLI", n: "Alligator de Williams", cat: "Tendência", main: true, p: [["Mandíbula", 13], ["Dentes", 8], ["Lábios", 5]], cols: [{ k: "j", t: "Mandíbula", c: B }, { k: "t", t: "Dentes", c: R }, { k: "l", t: "Lábios", c: G }], f: (d, [a, b, c]) => { const m = hl2(d); return { j: lag(rma(m, a), 8), t: lag(rma(m, b), 5), l: lag(rma(m, c), 3) }; } },
  { id: "CE", n: "Chandelier Exit", cat: "Tendência", main: true, p: [["Período", 22], ["Multiplicador", 3]], cols: [{ k: "l", t: "Stop de compra", c: G }, { k: "s", t: "Stop de venda", c: R }], f: (d, [n, k]) => { const a = mul(atr(d, n), k); return { l: sub(highest(H(d), n), a), s: add(lowest(L(d), n), a) }; } },
  { id: "ADX", n: "ADX e DMI", cat: "Tendência", p: [["DI", 14], ["ADX", 14]], cols: [{ k: "a", t: "ADX", c: Y }, { k: "p", t: "+DI", c: G }, { k: "q", t: "−DI", c: R }], hl: [25], f: (d, [n, m]) => adx(d, n, m) },
  { id: "AROON", n: "Aroon", cat: "Tendência", p: [["Período", 14]], cols: [{ k: "u", t: "Alta", c: G }, { k: "d", t: "Baixa", c: R }], hl: [30, 70], min: 0, max: 100, f: (d, [n]) => { const h = H(d), l = L(d), at = (a: Nums, s: number) => win(a, n + 1, (f, t) => { let b = f; for (let i = f; i <= t; i++) if (s * a[i] >= s * a[b]) b = i; return (100 * (b - f)) / n; }); return { u: at(h, 1), d: at(l, -1) }; } },
  { id: "VI", n: "Vortex", cat: "Tendência", p: [["Período", 14]], cols: [{ k: "p", t: "VI+", c: B }, { k: "m", t: "VI−", c: R }], hl: [1], f: (d, [n]) => { const t = trueRange(d); t[0] = NaN; const s = sum(t, n); return { p: div(sum(d.map((x, i) => (i ? Math.abs(x.h - d[i - 1].l) : NaN)), n), s), m: div(sum(d.map((x, i) => (i ? Math.abs(x.l - d[i - 1].h) : NaN)), n), s) }; } },
  { id: "TRIX", n: "TRIX", cat: "Tendência", p: [["Período", 18]], cols: one("TRIX", R), hl: [0], f: (d, [n]) => ({ v: mul(chg(ema(ema(ema(C(d).map(Math.log), n), n), n)), 10000) }) },
  { id: "MASS", n: "Índice de massa", cat: "Tendência", p: [["Período", 25]], cols: one("Massa"), hl: [26.5, 27], f: (d, [n]) => { const e = ema(d.map((x) => x.h - x.l), 9); return { v: sum(div(e, ema(e, 9)), n) }; } },
  { id: "LRS", n: "Inclinação da regressão linear", cat: "Tendência", p: [["Período", 14]], cols: [{ k: "v", t: "Inclinação", as: "bar", sign: true }], hl: [0], f: (d, [n]) => ({ v: slope(C(d), n) }) },
  { id: "CHOP", n: "Índice de lateralização (Choppiness)", cat: "Tendência", p: [["Período", 14]], cols: one("CHOP", U), hl: [38.2, 61.8], min: 0, max: 100, f: (d, [n]) => { const s = sum(trueRange(d), n), h = highest(H(d), n), l = lowest(L(d), n); return { v: s.map((x, i) => (h[i] === l[i] ? 100 : (100 * Math.log10(x / (h[i] - l[i]))) / Math.log10(n))) }; } },
  { id: "ZZ", n: "ZigZag", cat: "Tendência", main: true, p: [["Velas de cada lado", 10]], cols: [], special: "zigzag", tip: "Liga topos e fundos já confirmados; o último ponto aparece com atraso.", f: () => ({}) },
  // ---------- Osciladores ----------
  { id: "RSI", n: "Índice de força relativa (RSI)", cat: "Osciladores", p: [["Período", 14], ["Média", 14]], cols: [{ k: "v", t: "RSI", c: U }, { k: "m", t: "Média", c: Y }], hl: [30, 50, 70], min: 0, max: 100, f: (d, [n, m]) => { const v = rsi(C(d), n); return { v, m: sma(v, m) }; } },
  { id: "MACD", n: "MACD", cat: "Osciladores", p: [["Rápida", 12], ["Lenta", 26], ["Sinal", 9]], cols: [{ k: "h", t: "Hist.", as: "bar", sign: true }, { k: "m", t: "MACD", c: B }, { k: "s", t: "Sinal", c: Y }], hl: [0], f: (d, [a, b, s]) => { const c = C(d), m = sub(ema(c, a), ema(c, b)), g = ema(m, s); return { m, s: g, h: sub(m, g) }; } },
  { id: "STOCH", n: "Estocástico", cat: "Osciladores", p: [["%K", 14], ["Suavização", 1], ["%D", 3]], cols: [{ k: "k", t: "%K", c: B }, { k: "d", t: "%D", c: Y }], hl: [20, 80], min: 0, max: 100, f: (d, [n, s, m]) => { const k = sma(stoch(C(d), H(d), L(d), n), s); return { k, d: sma(k, m) }; } },
  { id: "SRSI", n: "RSI estocástico", cat: "Osciladores", p: [["%K", 3], ["%D", 3], ["RSI", 14], ["Estocástico", 14]], cols: [{ k: "k", t: "%K", c: B }, { k: "d", t: "%D", c: Y }], hl: [20, 80], min: 0, max: 100, f: (d, [a, b, n, m]) => { const r = rsi(C(d), n), k = sma(stoch(r, r, r, m), a); return { k, d: sma(k, b) }; } },
  { id: "CCI", n: "CCI", cat: "Osciladores", p: [["Período", 20]], cols: one("CCI"), hl: [-100, 0, 100], f: (d, [n]) => { const p = hlc3(d); return { v: div(sub(p, sma(p, n)), mul(meanDev(p, n), 0.015)) }; } },
  { id: "WR", n: "Williams %R", cat: "Osciladores", p: [["Período", 14]], cols: one("%R", U), hl: [-80, -20], min: -100, max: 0, f: (d, [n]) => ({ v: stoch(C(d), H(d), L(d), n).map((x) => x - 100) }) },
  { id: "MOM", n: "Momentum", cat: "Osciladores", p: [["Período", 10]], cols: one("MOM"), hl: [0], f: (d, [n]) => ({ v: chg(C(d), n) }) },
  { id: "ROC", n: "Taxa de variação (ROC)", cat: "Osciladores", p: [["Período", 9]], cols: one("ROC %"), hl: [0], f: (d, [n]) => ({ v: rate(C(d), n) }) },
  { id: "AO", n: "Awesome Oscillator", cat: "Osciladores", p: [["Rápida", 5], ["Lenta", 34]], cols: [{ k: "v", t: "AO", as: "bar", sign: true }], hl: [0], f: (d, [a, b]) => ({ v: sub(sma(hl2(d), a), sma(hl2(d), b)) }) },
  { id: "AC", n: "Acelerador de Williams (AC)", cat: "Osciladores", p: [], cols: [{ k: "v", t: "AC", as: "bar", sign: true }], hl: [0], f: (d) => { const a = sub(sma(hl2(d), 5), sma(hl2(d), 34)); return { v: sub(a, sma(a, 5)) }; } },
  { id: "UO", n: "Ultimate Oscillator", cat: "Osciladores", p: [["Curto", 7], ["Médio", 14], ["Longo", 28]], cols: one("UO", R), hl: [30, 70], f: (d, [a, b, c]) => { const bp = d.map((x, i) => (i ? x.c - Math.min(x.l, d[i - 1].c) : NaN)), tr = trueRange(d); tr[0] = NaN; const q = (n: number) => div(sum(bp, n), sum(tr, n)), x = q(a), y = q(b), z = q(c); return { v: x.map((m, i) => (100 * (4 * m + 2 * y[i] + z[i])) / 7) }; } },
  { id: "TSI", n: "True Strength Index (TSI)", cat: "Osciladores", p: [["Longo", 25], ["Curto", 13], ["Sinal", 13]], cols: [{ k: "v", t: "TSI", c: B }, { k: "s", t: "Sinal", c: R }], hl: [0], f: (d, [a, b, s]) => { const m = chg(C(d)), v = mul(div(ema(ema(m, a), b), ema(ema(m.map(Math.abs), a), b)), 100); return { v, s: ema(v, s) }; } },
  { id: "SMIE", n: "SMI ergódico", cat: "Osciladores", p: [["Curto", 5], ["Longo", 20], ["Sinal", 5]], cols: [{ k: "h", t: "Hist.", as: "bar", sign: true }, { k: "v", t: "SMI", c: B }, { k: "s", t: "Sinal", c: Y }], hl: [0], f: (d, [a, b, s]) => { const m = chg(C(d)), v = div(ema(ema(m, b), a), ema(ema(m.map(Math.abs), b), a)), g = ema(v, s); return { v, s: g, h: sub(v, g) }; } },
  { id: "DPO", n: "Oscilador sem tendência (DPO)", cat: "Osciladores", p: [["Período", 21]], cols: one("DPO", G), hl: [0], f: (d, [n]) => { const c = C(d); return { v: sub(c, lag(sma(c, n), Math.floor(n / 2) + 1)) }; } },
  { id: "KST", n: "Know Sure Thing (KST)", cat: "Osciladores", p: [["Sinal", 9]], cols: [{ k: "v", t: "KST", c: G }, { k: "s", t: "Sinal", c: R }], hl: [0], f: (d, [s]) => { const c = C(d), a = sma(rate(c, 10), 10), b = sma(rate(c, 15), 10), e = sma(rate(c, 20), 10), g = sma(rate(c, 30), 15), v = a.map((x, i) => x + 2 * b[i] + 3 * e[i] + 4 * g[i]); return { v, s: sma(v, s) }; } },
  { id: "CMO", n: "Oscilador de Chande (CMO)", cat: "Osciladores", p: [["Período", 9]], cols: one("CMO"), hl: [-50, 0, 50], min: -100, max: 100, f: (d, [n]) => { const m = chg(C(d)); return { v: mul(div(sum(m, n), sum(m.map(Math.abs), n)), 100) }; } },
  { id: "FISH", n: "Transformada de Fisher", cat: "Osciladores", p: [["Período", 9]], cols: [{ k: "v", t: "Fisher", c: B }, { k: "s", t: "Gatilho", c: Y }], hl: [-1.5, 0, 1.5], f: (d, [n]) => { const m = hl2(d), r = stoch(m, m, m, n), v = nan(m.length); let x = 0, y = 0; r.forEach((q, i) => { if (Number.isNaN(q)) return; x = Math.max(-0.999, Math.min(0.999, 0.66 * (q / 100 - 0.5) + 0.67 * x)); y = 0.5 * Math.log((1 + x) / (1 - x)) + 0.5 * y; v[i] = y; }); return { v, s: lag(v) }; } },
  { id: "COPP", n: "Curva de Coppock", cat: "Osciladores", p: [["WMA", 10], ["ROC longo", 14], ["ROC curto", 11]], cols: one("Coppock"), hl: [0], f: (d, [n, a, b]) => ({ v: wma(add(rate(C(d), a), rate(C(d), b)), n) }) },
  { id: "CRSI", n: "RSI de Connors", cat: "Osciladores", p: [["RSI", 3], ["Sequência", 2], ["Posição", 100]], cols: one("CRSI"), hl: [30, 70], min: 0, max: 100, f: (d, [a, b, n]) => { const c = C(d); let s = 0; const k = c.map((x, i) => (s = i === 0 || x === c[i - 1] ? 0 : x > c[i - 1] ? (s > 0 ? s + 1 : 1) : s < 0 ? s - 1 : -1)), r = rate(c, 1), pr = win(r, n + 1, (f, t) => { let q = 0; for (let i = f; i < t; i++) if (r[i] <= r[t]) q++; return (100 * q) / n; }), x = rsi(c, a), y = rsi(k, b); return { v: x.map((v, i) => (v + y[i] + pr[i]) / 3) }; } },
  { id: "RVGI", n: "Índice de vigor relativo (RVGI)", cat: "Osciladores", p: [["Período", 10]], cols: [{ k: "v", t: "RVGI", c: G }, { k: "s", t: "Sinal", c: R }], hl: [0], f: (d, [n]) => { const v = div(sum(swma(d.map((x) => x.c - x.o)), n), sum(swma(d.map((x) => x.h - x.l)), n)); return { v, s: swma(v) }; } },
  { id: "WT", n: "Wave Trend", cat: "Osciladores", p: [["Canal", 10], ["Média", 21]], cols: [{ k: "a", t: "WT1", c: G }, { k: "b", t: "WT2", c: R }], hl: [-60, 0, 60], f: (d, [n, m]) => { const p = hlc3(d), e = ema(p, n), w = ema(div(sub(p, e), mul(ema(sub(p, e).map(Math.abs), n), 0.015)), m); return { a: w, b: sma(w, 4) }; } },
  { id: "SQZ", n: "Compressão com momento (Squeeze)", cat: "Osciladores", p: [["Período", 20], ["Bollinger", 2], ["Keltner", 1.5]], cols: [{ k: "v", t: "Momento", as: "bar", sign: true }, { k: "on", t: "Comprimido", c: R, as: "dot" }, { k: "off", t: "Solto", c: G, as: "dot" }], hl: [0], tip: "Ponto vermelho = Bollinger dentro do Keltner (mercado comprimido).", f: (d, [n, b, k]) => { const c = C(d), s = mul(stdev(c, n), b), r = mul(sma(trueRange(d), n), k), mid = mul(add(mul(add(highest(H(d), n), lowest(L(d), n)), 0.5), sma(c, n)), 0.5), on = s.map((x, i) => (Number.isNaN(x) || Number.isNaN(r[i]) ? NaN : x < r[i] ? 1 : 0)); return { v: linreg(sub(c, mid), n), on: on.map((x) => (x === 1 ? 0 : NaN)), off: on.map((x) => (x === 0 ? 0 : NaN)) }; } },
  { id: "STC", n: "Ciclo de tendência de Schaff (STC)", cat: "Osciladores", p: [["Ciclo", 10], ["Rápida", 23], ["Lenta", 50]], cols: one("STC", W), hl: [25, 75], min: 0, max: 100, f: (d, [n, a, b]) => { const c = C(d), half = (x: Nums) => { let e = NaN; return x.map((v) => (Number.isNaN(v) ? NaN : (e = Number.isNaN(e) ? v : e + 0.5 * (v - e)))); }, m = sub(ema(c, a), ema(c, b)), k = half(stoch(m, m, m, n)); return { v: half(stoch(k, k, k, n)) }; } },
  { id: "PPO", n: "Oscilador percentual de preço (PPO)", cat: "Osciladores", p: [["Rápida", 12], ["Lenta", 26], ["Sinal", 9]], cols: [{ k: "h", t: "Hist.", as: "bar", sign: true }, { k: "v", t: "PPO", c: B }, { k: "s", t: "Sinal", c: Y }], hl: [0], f: (d, [a, b, s]) => { const c = C(d), e = ema(c, b), v = mul(div(sub(ema(c, a), e), e), 100), g = ema(v, s); return { v, s: g, h: sub(v, g) }; } },
  { id: "BOP", n: "Balanço de poder (BOP)", cat: "Osciladores", p: [["Média", 14]], cols: [{ k: "v", t: "BOP", as: "bar", sign: true }], hl: [0], f: (d, [n]) => ({ v: sma(d.map((x) => (x.h === x.l ? 0 : (x.c - x.o) / (x.h - x.l))), n) }) },
  { id: "ERAY", n: "Força de touros e ursos (Elder Ray)", cat: "Osciladores", p: [["Período", 13]], cols: [{ k: "u", t: "Touros", c: G }, { k: "d", t: "Ursos", c: R }], hl: [0], f: (d, [n]) => { const e = ema(C(d), n); return { u: sub(H(d), e), d: sub(L(d), e) }; } },
  { id: "BIAS", n: "Distância da média (%)", cat: "Osciladores", p: [["Período", 20]], cols: one("Dist. %"), hl: [0], f: (d, [n]) => { const m = sma(C(d), n); return { v: mul(div(sub(C(d), m), m), 100) }; } },
  { id: "PSY", n: "Linha psicológica", cat: "Osciladores", p: [["Período", 12]], cols: one("PSY"), hl: [25, 75], min: 0, max: 100, f: (d, [n]) => ({ v: mul(sma(chg(C(d)).map((x) => (Number.isNaN(x) ? NaN : x > 0 ? 1 : 0)), n), 100) }) },
  { id: "QST", n: "QStick", cat: "Osciladores", p: [["Período", 14]], cols: one("QStick"), hl: [0], f: (d, [n]) => ({ v: sma(sub(C(d), O(d)), n) }) },
  { id: "ZSC", n: "Z-Score do preço", cat: "Osciladores", p: [["Período", 20]], cols: one("Z"), hl: [-2, 0, 2], f: (d, [n]) => { const c = C(d); return { v: div(sub(c, sma(c, n)), stdev(c, n)) }; } },
  // ---------- Volume ----------
  { id: "VOL", n: "Volume com média", cat: "Volume", p: [["Média", 20]], cols: [{ k: "v", t: "Vol", as: "bar" }, { k: "m", t: "Média", c: Y }], special: "volume", min: 0, f: (d, [n]) => ({ v: V(d), m: sma(V(d), n) }) },
  { id: "VWAP", n: "VWAP com bandas", cat: "Volume", main: true, p: [["Reinício (0 dia, 1 semana, 2 mês)", 0], ["Desvios", 1]], cols: [{ k: "v", t: "VWAP", c: B }, { k: "u", t: "Topo", c: G, dash: true }, { k: "l", t: "Base", c: G, dash: true }], f: (d, [r, k]) => { const { v, s } = vwap(d, r); return { v, u: add(v, mul(s, k)), l: sub(v, mul(s, k)) }; } },
  { id: "VP", n: "Perfil de volume da tela", cat: "Volume", main: true, p: [["Faixas", 40], ["Área de valor %", 70]], cols: [], special: "profile", tip: "Volume por preço das velas visíveis. A linha é o preço mais negociado (POC). Estimado pelas velas, não negócio a negócio.", f: () => ({}) },
  { id: "OBV", n: "Saldo de volume (OBV)", cat: "Volume", p: [["Média", 20]], cols: [{ k: "v", t: "OBV", c: B }, { k: "m", t: "Média", c: Y }], f: (d, [n]) => { const v = obv(d); return { v, m: sma(v, n) }; } },
  { id: "CMF", n: "Fluxo de dinheiro de Chaikin (CMF)", cat: "Volume", p: [["Período", 20]], cols: one("CMF", G), hl: [0], f: (d, [n]) => ({ v: div(sum(mfv(d), n), sum(V(d), n)) }) },
  { id: "MFI", n: "Índice de fluxo de dinheiro (MFI)", cat: "Volume", p: [["Período", 14]], cols: one("MFI", U), hl: [20, 80], min: 0, max: 100, f: (d, [n]) => { const p = hlc3(d), g = chg(p), r = d.map((x, i) => p[i] * x.v), a = sum(r.map((x, i) => (Number.isNaN(g[i]) ? NaN : g[i] > 0 ? x : 0)), n), b = sum(r.map((x, i) => (Number.isNaN(g[i]) ? NaN : g[i] < 0 ? x : 0)), n); return { v: a.map((x, i) => (x + b[i] === 0 ? 50 : (100 * x) / (x + b[i]))) }; } },
  { id: "ADL", n: "Acumulação e distribuição", cat: "Volume", p: [], cols: one("A/D", G), f: (d) => ({ v: cum(mfv(d)) }) },
  { id: "CHO", n: "Oscilador de Chaikin", cat: "Volume", p: [["Rápida", 3], ["Lenta", 10]], cols: one("Chaikin", R), hl: [0], f: (d, [a, b]) => { const v = cum(mfv(d)); return { v: sub(ema(v, a), ema(v, b)) }; } },
  { id: "EFI", n: "Índice de força de Elder", cat: "Volume", p: [["Período", 13]], cols: one("Força", R), hl: [0], f: (d, [n]) => ({ v: ema(chg(C(d)).map((x, i) => x * d[i].v), n) }) },
  { id: "EOM", n: "Facilidade de movimento (EOM)", cat: "Volume", p: [["Período", 14]], cols: one("EOM", G), hl: [0], f: (d, [n]) => ({ v: sma(chg(hl2(d)).map((x, i) => (d[i].v === 0 ? (Number.isNaN(x) ? NaN : 0) : (10000 * x * (d[i].h - d[i].l)) / d[i].v)), n) }) },
  { id: "PVT", n: "Tendência de preço e volume (PVT)", cat: "Volume", p: [], cols: one("PVT"), f: (d) => ({ v: cum(d.map((x, i) => (i ? ((x.c - d[i - 1].c) / d[i - 1].c) * x.v : 0))) }) },
  { id: "NVI", n: "Índice de volume negativo e positivo", cat: "Volume", p: [["Média", 255]], cols: [{ k: "n", t: "NVI", c: R }, { k: "p", t: "PVI", c: G }, { k: "m", t: "Média NVI", c: Y }], f: (d, [m]) => { let a = 1000, b = 1000; const n: Nums = [], p: Nums = []; d.forEach((x, i) => { if (i) { const r = x.c / d[i - 1].c; if (x.v < d[i - 1].v) a *= r; else if (x.v > d[i - 1].v) b *= r; } n.push(a); p.push(b); }); return { n, p, m: ema(n, m) }; } },
  { id: "PVO", n: "Oscilador percentual de volume (PVO)", cat: "Volume", p: [["Rápida", 12], ["Lenta", 26], ["Sinal", 9]], cols: [{ k: "h", t: "Hist.", as: "bar", sign: true }, { k: "v", t: "PVO", c: B }, { k: "s", t: "Sinal", c: Y }], hl: [0], f: (d, [a, b, s]) => { const x = V(d), e = ema(x, b), v = mul(div(sub(ema(x, a), e), e), 100), g = ema(v, s); return { v, s: g, h: sub(v, g) }; } },
  { id: "RVOL", n: "Volume relativo à média", cat: "Volume", p: [["Período", 20]], cols: [{ k: "v", t: "RVOL", as: "bar", c: B }], hl: [1], min: 0, f: (d, [n]) => ({ v: div(V(d), lag(sma(V(d), n))) }) },
  { id: "KVO", n: "Oscilador de Klinger", cat: "Volume", p: [["Rápida", 34], ["Lenta", 55], ["Sinal", 13]], cols: [{ k: "v", t: "Klinger", c: B }, { k: "s", t: "Sinal", c: G }], hl: [0], f: (d, [a, b, s]) => { const p = chg(hlc3(d)), x = p.map((q, i) => (Number.isNaN(q) ? NaN : (q >= 0 ? 1 : -1) * d[i].v)), v = sub(ema(x, a), ema(x, b)); return { v, s: ema(v, s) }; } },
  // ---------- Volatilidade ----------
  { id: "ATR", n: "Amplitude média (ATR)", cat: "Volatilidade", p: [["Período", 14]], cols: one("ATR", R), min: 0, f: (d, [n]) => ({ v: atr(d, n) }) },
  { id: "NATR", n: "ATR em % do preço", cat: "Volatilidade", p: [["Período", 14]], cols: one("ATR %", R), min: 0, f: (d, [n]) => ({ v: mul(div(atr(d, n), C(d)), 100) }) },
  { id: "SD", n: "Desvio-padrão", cat: "Volatilidade", p: [["Período", 20]], cols: one("Desvio"), min: 0, f: (d, [n]) => ({ v: stdev(C(d), n) }) },
  { id: "HV", n: "Volatilidade histórica (% ao ano)", cat: "Volatilidade", p: [["Período", 20]], cols: one("HV %"), min: 0, tip: "Anualizada para mercado aberto 24 horas, todos os dias.", f: (d, [n]) => { const r = chg(C(d).map(Math.log)); let step = 864e5; for (let i = 1; i < d.length; i++) step = i === 1 ? d[1].t - d[0].t : Math.min(step, d[i].t - d[i - 1].t); return { v: mul(stdev(r, n), Math.sqrt((365 * 864e5) / step) * Math.sqrt(n / Math.max(1, n - 1)) * 100) }; } },
  { id: "CHV", n: "Volatilidade de Chaikin", cat: "Volatilidade", p: [["EMA", 10], ["ROC", 10]], cols: one("Chaikin V"), hl: [0], f: (d, [n, m]) => ({ v: rate(ema(d.map((x) => x.h - x.l), n), m) }) },
  { id: "ULC", n: "Índice Ulcer", cat: "Volatilidade", p: [["Período", 14]], cols: one("Ulcer", R), min: 0, f: (d, [n]) => { const c = C(d), q = div(sub(c, highest(c, n)), highest(c, n)).map((x) => (100 * x) ** 2); return { v: sma(q, n).map(Math.sqrt) }; } },
  { id: "RVIV", n: "Índice de volatilidade relativa", cat: "Volatilidade", p: [["Período", 10]], cols: one("RVI", U), hl: [20, 50, 80], min: 0, max: 100, f: (d, [n]) => { const c = C(d), s = stdev(c, n), g = chg(c), a = ema(s.map((x, i) => (Number.isNaN(x) || Number.isNaN(g[i]) ? NaN : g[i] > 0 ? x : 0)), 14), b = ema(s.map((x, i) => (Number.isNaN(x) || Number.isNaN(g[i]) ? NaN : g[i] <= 0 ? x : 0)), 14); return { v: mul(div(a, add(a, b)), 100) }; } },
  // ---------- Estrutura e SMC ----------
  { id: "SMC", n: "Estrutura: BOS e CHoCH", cat: "Estrutura e SMC", main: true, p: [["Velas de cada lado", 5]], cols: [], special: "structure", tip: "Marca quando uma vela FECHA além do último topo ou fundo confirmado. CHoCH é a primeira quebra contra a direção.", f: () => ({}) },
  { id: "FVG", n: "Fair Value Gap (FVG)", cat: "Estrutura e SMC", main: true, p: [["Tamanho mínimo (ATR)", 0.25], ["Máximo na tela", 30]], cols: [], special: "fvg", tip: "Vazio entre a 1ª e a 3ª vela. A caixa some quando o preço preenche tudo.", f: () => ({}) },
  { id: "OB", n: "Order Block (OB)", cat: "Estrutura e SMC", main: true, p: [["Velas de cada lado", 5], ["Máximo na tela", 10]], cols: [], special: "blocks", tip: "Última vela contrária antes do movimento que quebrou a estrutura. A caixa some quando uma vela fecha além dela.", f: () => ({}) },
  { id: "FRAC", n: "Fractais de Williams", cat: "Estrutura e SMC", main: true, p: [["Velas de cada lado", 2]], cols: [{ k: "h", t: "Topo", c: G, as: "dot" }, { k: "l", t: "Fundo", c: R, as: "dot" }], tip: "Só aparece depois de confirmado pelas velas seguintes.", f: (d, [n]) => { const h = nan(d.length), l = nan(d.length); for (const x of pivots(H(d), L(d), n)) (x.k === "h" ? h : l)[x.i] = x.p; return { h, l }; } },
  { id: "PIVOT", n: "Pontos de pivô", cat: "Estrutura e SMC", main: true, p: [["Período (0 dia, 1 semana, 2 mês)", 0]], cols: [["p", "P", Y], ["r1", "R1", R], ["s1", "S1", G], ["r2", "R2", R], ["s2", "S2", G], ["r3", "R3", R], ["s3", "S3", G]].map(([k, t, c]) => ({ k, t, c, dash: k !== "p" })), f: (d, [k]) => { const { h, l, c } = prev(d, k), p = h.map((x, i) => (x + l[i] + c[i]) / 3), g = sub(h, l); return { p, r1: sub(mul(p, 2), l), s1: sub(mul(p, 2), h), r2: add(p, g), s2: sub(p, g), r3: h.map((x, i) => x + 2 * (p[i] - l[i])), s3: l.map((x, i) => x - 2 * (h[i] - p[i])) }; } },
  { id: "PHL", n: "Máxima e mínima anteriores", cat: "Estrutura e SMC", main: true, p: [["Período (0 dia, 1 semana, 2 mês)", 0]], cols: [{ k: "h", t: "Máx. ant.", c: G, dash: true }, { k: "l", t: "Mín. ant.", c: R, dash: true }], f: (d, [k]) => { const { h, l } = prev(d, k); return { h, l }; } },
  { id: "SESS", n: "Sessões: Ásia, Londres e Nova York", cat: "Estrutura e SMC", main: true, p: [], cols: [], special: "sessions", tip: "Faixas de fundo em horário UTC: Ásia 0h–8h, Londres 8h–13h, Nova York 13h–21h. Só em tempos de até 1 hora.", f: () => ({}) },
  { id: "PAT", n: "Padrões de velas", cat: "Estrutura e SMC", main: true, p: [], cols: [], special: "patterns", tip: "Engolfo (E), martelo (M), estrela cadente (C) e doji (D).", f: () => ({}) },
];
export const IND = new Map(INDICATORS.map((x) => [x.id, x]));
export const colsOf = (x: Ind, p: number[]) => (typeof x.cols === "function" ? x.cols(p) : x.cols);
/** Período inteiro de 1 a 1000 e demais valores entre 0 e 1000: impede travar a página com um número absurdo. */
export const cleanParams = (x: Ind, p: number[]) => x.p.map(([label, def], i) => { const v = Number(p[i]); if (!Number.isFinite(v)) return def; const whole = Number.isInteger(def) && !/desvio|mult|distância|%$|bollinger|keltner|sigma/i.test(label) || /^%[KD]$/.test(label); const zero = /^(Reinício|Período \(0)/.test(label); return zero ? Math.min(2, Math.max(0, Math.round(v))) : whole ? Math.min(1000, Math.max(1, Math.round(v))) : Math.min(1000, Math.max(0, v)); });

// ---------- marcas da estrutura (sem olhar o futuro) ----------
export interface Break { from: number; at: number; p: number; up: boolean; choch: boolean }
export function structure(d: Candle[], n: number): Break[] {
  const pv = pivots(H(d), L(d), n), out: Break[] = []; let k = 0, dir = 0, top: { i: number; p: number } | null = null, bot: { i: number; p: number } | null = null;
  for (let i = 0; i < d.length; i++) {
    if (top && d[i].c > top.p) { out.push({ from: top.i, at: i, p: top.p, up: true, choch: dir < 0 }); dir = 1; top = null; }
    if (bot && d[i].c < bot.p) { out.push({ from: bot.i, at: i, p: bot.p, up: false, choch: dir > 0 }); dir = -1; bot = null; }
    // o pivô confirmado no fechamento de i só vale a partir da vela seguinte
    for (; k < pv.length && pv[k].at <= i; k++) { if (pv[k].k === "h") top = pv[k]; else bot = pv[k]; }
  }
  return out;
}
export interface Gap { i: number; end: number | null; hi: number; lo: number; up: boolean }
export function gaps(d: Candle[], minAtr: number): Gap[] {
  const a = atr(d, 14), out: Gap[] = [], open: Gap[] = [];
  for (let i = 2; i < d.length; i++) {
    for (let j = open.length - 1; j >= 0; j--) { const g = open[j]; if (g.up ? d[i].l <= g.lo : d[i].h >= g.hi) { g.end = i; open.splice(j, 1); } }
    const up = d[i].l - d[i - 2].h, dn = d[i - 2].l - d[i].h, m = (Number.isNaN(a[i]) ? 0 : a[i]) * minAtr;
    if (up > 0 && up >= m) { const g = { i: i - 1, end: null, hi: d[i].l, lo: d[i - 2].h, up: true }; out.push(g); open.push(g); }
    else if (dn > 0 && dn >= m) { const g = { i: i - 1, end: null, hi: d[i - 2].l, lo: d[i].h, up: false }; out.push(g); open.push(g); }
  }
  return out;
}
/** ZigZag: alterna topo e fundo; entre dois iguais seguidos fica o mais extremo. */
export function zigzag(d: Candle[], n: number) { const z: { i: number; p: number; k: "h" | "l" }[] = []; for (const x of pivots(H(d), L(d), n)) { const last = z.at(-1); if (last?.k === x.k) { if (x.k === "h" ? x.p > last.p : x.p < last.p) z[z.length - 1] = x; } else z.push(x); } return z; }
export function patterns(d: Candle[]): { i: number; t: "E" | "M" | "C" | "D"; up: boolean | null }[] {
  const out: { i: number; t: "E" | "M" | "C" | "D"; up: boolean | null }[] = [];
  for (let i = 1; i < d.length; i++) { const x = d[i], y = d[i - 1], b = Math.abs(x.c - x.o), r = x.h - x.l; if (r <= 0) continue; const top = x.h - Math.max(x.c, x.o), bot = Math.min(x.c, x.o) - x.l;
    if (x.c > x.o && y.c < y.o && x.c >= y.o && x.o <= y.c && b > Math.abs(y.c - y.o)) out.push({ i, t: "E", up: true });
    else if (x.c < x.o && y.c > y.o && x.c <= y.o && x.o >= y.c && b > Math.abs(y.c - y.o)) out.push({ i, t: "E", up: false });
    else if (b / r < 0.08) out.push({ i, t: "D", up: null });
    else if (bot >= 2 * b && top <= 0.35 * b) out.push({ i, t: "M", up: true }); else if (top >= 2 * b && bot <= 0.35 * b) out.push({ i, t: "C", up: false }); }
  return out;
}
/** Volume por faixa de preço, espalhando o volume de cada vela pela faixa que ela percorreu. */
export function profile(d: Candle[], rows: number, valuePct: number) {
  let hi = -Infinity, lo = Infinity; for (const x of d) { if (x.h > hi) hi = x.h; if (x.l < lo) lo = x.l; } if (!(hi > lo)) return null;
  const n = Math.max(5, Math.min(200, Math.round(rows))), st = (hi - lo) / n, up = new Array<number>(n).fill(0), dn = new Array<number>(n).fill(0);
  for (const x of d) { const a = Math.max(0, Math.min(n - 1, Math.floor((x.l - lo) / st))), b = Math.max(a, Math.min(n - 1, Math.floor((x.h - lo) / st))), v = x.v / (b - a + 1), t = x.c >= x.o ? up : dn; for (let i = a; i <= b; i++) t[i] += v; }
  const tot = up.map((x, i) => x + dn[i]), all = tot.reduce((a, b) => a + b, 0); let poc = 0; tot.forEach((x, i) => { if (x > tot[poc]) poc = i; });
  let a = poc, b = poc, acc = tot[poc]; while (acc < (all * Math.min(100, valuePct)) / 100 && (a > 0 || b < n - 1)) { const l = a > 0 ? tot[a - 1] : -1, r = b < n - 1 ? tot[b + 1] : -1; if (r >= l) acc += tot[++b]; else acc += tot[--a]; }
  return { lo, st, up, dn, tot, max: tot[poc], poc, from: a, to: b };
}
export const heikin = (d: Candle[]): Candle[] => { let o = 0, c = 0; return d.map((x, i) => { const nc = (x.o + x.h + x.l + x.c) / 4, no = i ? (o + c) / 2 : (x.o + x.c) / 2; o = no; c = nc; return { ...x, o: no, c: nc, h: Math.max(x.h, no, nc), l: Math.min(x.l, no, nc) }; }); };
/** Order block: última vela contrária na origem do movimento que quebrou a estrutura. Vale da vela seguinte à quebra até um fechamento além dela. */
export interface Block { i: number; from: number; end: number | null; hi: number; lo: number; up: boolean }
export function blocks(d: Candle[], n: number): Block[] {
  const out: Block[] = [];
  for (const b of structure(d, n)) {
    let x = b.from; for (let j = b.from; j <= b.at; j++) if (b.up ? d[j].l < d[x].l : d[j].h > d[x].h) x = j;
    let k = x; while (k > 0 && x - k < 5 && !(b.up ? d[k].c < d[k].o : d[k].c > d[k].o)) k--; if (!(b.up ? d[k].c < d[k].o : d[k].c > d[k].o)) k = x;
    if (out.some((o) => o.i === k && o.up === b.up)) continue; const o: Block = { i: k, from: b.at + 1, end: null, hi: d[k].h, lo: d[k].l, up: b.up };
    for (let j = b.at + 1; j < d.length; j++) if (b.up ? d[j].c < o.lo : d[j].c > o.hi) { o.end = j; break; } out.push(o);
  }
  return out;
}
