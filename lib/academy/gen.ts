/** Gerador determinístico de candles DEMONSTRATIVOS para as aulas e o Trading Lab.
 *  Não usa dados de mercado: cada gráfico nasce de uma "trilha" de pontos (waypoints) + ruído com semente fixa,
 *  então o mesmo cenário gera sempre os mesmos candles (necessário para corrigir as respostas no banco).
 *  Sem dependências e sem aliases: é importado pelo site e pelo script de seed (node --experimental-strip-types). */

export interface Candle { o: number; h: number; l: number; c: number; v: number }
export interface Waypoint { i: number; p: number }
/** Eventos pontuais: pavio forçado (varredura de liquidez), candle de força, gap. */
export interface CandleEvent { i: number; wickHigh?: number; wickLow?: number; close?: number; open?: number; vol?: number }
export interface GenSpec { seed: number; n: number; start: number; path: Waypoint[]; noise?: number; wick?: number; events?: CandleEvent[]; decimals?: number; baseVol?: number }

/** PRNG mulberry32 (rápido, determinístico). */
export function rng(seed: number) {
  let a = seed >>> 0;
  return () => { a = (a + 0x6d2b79f5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}

const round = (x: number, d: number) => { const k = 10 ** d; return Math.round(x * k) / k; };

/** Preço-alvo no índice i (interpolação linear entre waypoints, em % relativos ao preço inicial). */
function target(path: Waypoint[], i: number, start: number) {
  const pts = [...path].sort((a, b) => a.i - b.i);
  if (!pts.length) return start;
  if (i <= pts[0].i) return start * (1 + pts[0].p / 100);
  for (let k = 1; k < pts.length; k++) {
    const a = pts[k - 1], b = pts[k];
    if (i <= b.i) { const t = (i - a.i) / Math.max(b.i - a.i, 1); return start * (1 + (a.p + (b.p - a.p) * t) / 100); }
  }
  return start * (1 + pts[pts.length - 1].p / 100);
}

export function generate(spec: GenSpec): Candle[] {
  const r = rng(spec.seed); const d = spec.decimals ?? 2; const noise = spec.noise ?? 0.35; const wick = spec.wick ?? 0.35; const out: Candle[] = [];
  const ev = new Map((spec.events ?? []).map((e) => [e.i, e]));
  let prev = target(spec.path, 0, spec.start);
  for (let i = 0; i < spec.n; i++) {
    const tg = target(spec.path, i, spec.start); const scale = spec.start / 100;
    const e = ev.get(i);
    const o = e?.open !== undefined ? spec.start * (1 + e.open / 100) : prev;
    let c = e?.close !== undefined ? spec.start * (1 + e.close / 100) : tg + (r() - 0.5) * 2 * noise * scale;
    if (Math.abs(c - o) < scale * 0.02) c = o + (r() > 0.5 ? 1 : -1) * scale * 0.05;
    let h = Math.max(o, c) + r() * wick * scale; let l = Math.min(o, c) - r() * wick * scale;
    if (e?.wickHigh !== undefined) h = Math.max(h, spec.start * (1 + e.wickHigh / 100));
    if (e?.wickLow !== undefined) l = Math.min(l, spec.start * (1 + e.wickLow / 100));
    const body = Math.abs(c - o) / scale; const v = Math.round((spec.baseVol ?? 1000) * (0.6 + r() * 0.8) * (1 + body * 0.8) * (e?.vol ?? 1));
    out.push({ o: round(o, d), h: round(h, d), l: round(l, d), c: round(c, d), v });
    prev = c;
  }
  return out;
}

/** Médias e indicadores simples para as ilustrações (causais: usam só o passado). */
export function ema(values: number[], n: number): (number | null)[] {
  const k = 2 / (n + 1); let e: number | null = null; return values.map((v, i) => { e = e === null ? v : v * k + e * (1 - k); return i >= n - 1 ? e : null; });
}
export function sma(values: number[], n: number): (number | null)[] {
  return values.map((_, i) => (i < n - 1 ? null : values.slice(i - n + 1, i + 1).reduce((a, b) => a + b, 0) / n));
}
export function rsi(values: number[], n = 14): (number | null)[] {
  let g = 0, l = 0; const out: (number | null)[] = [null];
  for (let i = 1; i < values.length; i++) {
    const d = values[i] - values[i - 1]; const up = Math.max(d, 0), dn = Math.max(-d, 0);
    if (i <= n) { g += up; l += dn; out.push(i === n ? 100 - 100 / (1 + (g / n) / Math.max(l / n, 1e-9)) : null); if (i === n) { g /= n; l /= n; } continue; }
    g = (g * (n - 1) + up) / n; l = (l * (n - 1) + dn) / n; out.push(100 - 100 / (1 + g / Math.max(l, 1e-9)));
  }
  return out;
}
export function bollinger(values: number[], n = 20, k = 2) {
  const m = sma(values, n);
  return values.map((_, i) => { const mm = m[i]; if (mm === null) return null; const sl = values.slice(i - n + 1, i + 1); const sd = Math.sqrt(sl.reduce((a, b) => a + (b - mm) ** 2, 0) / n); return { mid: mm, up: mm + k * sd, dn: mm - k * sd }; });
}
export function macd(values: number[], f = 12, s = 26, sig = 9) {
  const a = ema(values, f), b = ema(values, s); const line = values.map((_, i) => (a[i] !== null && b[i] !== null ? (a[i] as number) - (b[i] as number) : null));
  const valid = line.map((x) => x ?? 0); const sg = ema(valid, sig); return line.map((x, i) => (x === null || i < s + sig ? null : { macd: x, signal: sg[i] as number, hist: x - (sg[i] as number) }));
}
export function atr(c: Candle[], n = 14): (number | null)[] {
  let a: number | null = null; return c.map((k, i) => { const tr = i === 0 ? k.h - k.l : Math.max(k.h - k.l, Math.abs(k.h - c[i - 1].c), Math.abs(k.l - c[i - 1].c)); a = a === null ? tr : (a * (n - 1) + tr) / n; return i >= n - 1 ? a : null; });
}
export function vwap(c: Candle[]): number[] {
  let pv = 0, vv = 0; return c.map((k) => { const tp = (k.h + k.l + k.c) / 3; pv += tp * k.v; vv += k.v; return pv / vv; });
}
