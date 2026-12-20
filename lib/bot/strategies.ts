import { adx, atr, donchian, ema, rsi, sma, stdev, supertrend, type C } from "./ind";

/** Estratégias públicas e conhecidas, escritas de forma determinística (sinal no FECHAMENTO da vela i, entrada na abertura da i+1).
 *  Cada uma devolve stop inicial, alvo opcional, trailing (múltiplo de ATR) e regra de saída opcional. */
export type Side = "long" | "short";
export interface Signal { side: Side; stop: number; target: number | null; trailAtr: number | null; maxBars: number }
export interface Ctx { atr: number[]; exit?: (i: number, side: Side) => boolean; signal: (i: number) => Signal | null; warmup: number }
export interface Strategy { id: string; name: string; style: "day" | "swing"; tf: "60" | "240" | "D"; desc: string; grid: Record<string, number>[]; prepare: (c: C[], p: Record<string, number>) => Ctx }

const closes = (c: C[]) => c.map((x) => x.c);
const lowest = (c: C[], i: number, n: number) => { let l = Infinity; for (let j = Math.max(0, i - n + 1); j <= i; j++) l = Math.min(l, c[j].l); return l; };
const highest = (c: C[], i: number, n: number) => { let h = -Infinity; for (let j = Math.max(0, i - n + 1); j <= i; j++) h = Math.max(h, c[j].h); return h; };

/** Pullback na tendência: EMA50 acima da EMA200, preço toca a EMA20 e fecha acima com RSI > 50. Stop abaixo da mínima de 5 velas, alvo em R. */
const trendPullback = (id: string, style: "day" | "swing", tf: Strategy["tf"]): Strategy => ({
  id, name: "Pullback na tendência (EMA 20/50/200)", style, tf, desc: "Compra recuos até a EMA20 quando a EMA50 está acima da EMA200 (e o inverso na venda). Stop além da mínima/máxima de 5 velas; alvo em múltiplos do risco.",
  grid: [{ rr: 1.5 }, { rr: 2 }, { rr: 3 }],
  prepare(c, p) {
    const v = closes(c), e20 = ema(v, 20), e50 = ema(v, 50), e200 = ema(v, 200), r = rsi(v, 14), a = atr(c, 14);
    return { atr: a, warmup: 210, signal(i) {
      const x = c[i]; if (!Number.isFinite(e200[i])) return null;
      if (e50[i] > e200[i] && x.c > e200[i] && x.l <= e20[i] && x.c > e20[i] && r[i] > 50) { const st = lowest(c, i, 5) - 0.2 * a[i]; const risk = x.c - st; return risk > 0 ? { side: "long", stop: st, target: x.c + p.rr * risk, trailAtr: null, maxBars: style === "day" ? 36 : 60 } : null; }
      if (e50[i] < e200[i] && x.c < e200[i] && x.h >= e20[i] && x.c < e20[i] && r[i] < 50) { const st = highest(c, i, 5) + 0.2 * a[i]; const risk = st - x.c; return risk > 0 ? { side: "short", stop: st, target: x.c - p.rr * risk, trailAtr: null, maxBars: style === "day" ? 36 : 60 } : null; }
      return null; } };
  },
});
/** Rompimento de Donchian com filtro de tendência (EMA200) e força (ADX). Stop e trailing em ATR. */
const donchianBreak = (id: string, style: "day" | "swing", tf: Strategy["tf"], ns: number[]): Strategy => ({
  id, name: "Rompimento de canal (Donchian + ADX)", style, tf, desc: "Entra quando o fechamento rompe a máxima/mínima das últimas N velas, a favor da EMA200 e com ADX > 20. Stop e saída móvel em ATR.",
  grid: ns.flatMap((n) => [2, 3].flatMap((k) => (style === "day" ? [200, 800] : [200]).map((f) => ({ n, k, f })))),
  prepare(c, p) {
    const v = closes(c), d = donchian(c, p.n), e200 = ema(v, p.f ?? 200), a = atr(c, 14), ax = adx(c, 14);
    return { atr: a, warmup: (p.f ?? 200) + 10, signal(i) {
      const x = c[i]; if (!Number.isFinite(e200[i]) || !(ax[i] > 20)) return null;
      if (x.c > d.hi[i] && x.c > e200[i]) return { side: "long", stop: x.c - p.k * a[i], target: null, trailAtr: p.k, maxBars: style === "day" ? 48 : 120 };
      if (x.c < d.lo[i] && x.c < e200[i]) return { side: "short", stop: x.c + p.k * a[i], target: null, trailAtr: p.k, maxBars: style === "day" ? 48 : 120 };
      return null; } };
  },
});
/** RSI(2) de Connors: compra excesso de queda curto dentro de tendência de alta; sai quando fecha acima da média de 5. */
const rsi2: Strategy = {
  id: "day_rsi2", name: "Reversão curta RSI(2) na tendência", style: "day", tf: "60", desc: "Com o preço acima da EMA200, compra quando o RSI(2) fica abaixo do limite; sai ao fechar acima da média de 5. Espelhado na venda. Stop de segurança em ATR.",
  grid: [{ th: 5, k: 2.5 }, { th: 10, k: 2.5 }, { th: 10, k: 3.5 }],
  prepare(c, p) {
    const v = closes(c), r = rsi(v, 2), e200 = ema(v, 200), s5 = sma(v, 5), a = atr(c, 14);
    return { atr: a, warmup: 210, exit: (i, side) => (side === "long" ? c[i].c > s5[i] : c[i].c < s5[i]), signal(i) {
      const x = c[i]; if (!Number.isFinite(e200[i])) return null;
      if (x.c > e200[i] && r[i] < p.th) return { side: "long", stop: x.c - p.k * a[i], target: null, trailAtr: null, maxBars: 24 };
      if (x.c < e200[i] && r[i] > 100 - p.th) return { side: "short", stop: x.c + p.k * a[i], target: null, trailAtr: null, maxBars: 24 };
      return null; } };
  },
};
/** Compressão de Bollinger: largura das bandas na mínima de 100 velas e fechamento fora da banda → rompimento. */
const squeeze: Strategy = {
  id: "day_squeeze", name: "Rompimento após compressão (Bollinger)", style: "day", tf: "60", desc: "Quando a largura das Bandas de Bollinger está entre as menores das últimas 100 velas e o preço fecha fora da banda, entra no rompimento. Stop na média; alvo em R.",
  grid: [{ rr: 1.5 }, { rr: 2 }, { rr: 3 }],
  prepare(c, p) {
    const v = closes(c), m = sma(v, 20), sd = stdev(v, 20), a = atr(c, 14); const bw = m.map((x, i) => (4 * sd[i]) / x);
    return { atr: a, warmup: 130, signal(i) {
      if (!Number.isFinite(bw[i])) return null; let lowCount = 0; for (let j = i - 100; j < i; j++) if (bw[j] < bw[i - 1]) lowCount++;
      if (lowCount > 10) return null; const x = c[i], up = m[i] + 2 * sd[i], dn = m[i] - 2 * sd[i];
      if (x.c > up) { const risk = x.c - m[i]; return risk > 0 ? { side: "long", stop: m[i], target: x.c + p.rr * risk, trailAtr: null, maxBars: 24 } : null; }
      if (x.c < dn) { const risk = m[i] - x.c; return risk > 0 ? { side: "short", stop: m[i], target: x.c - p.rr * risk, trailAtr: null, maxBars: 24 } : null; }
      return null; } };
  },
};
/** Cruzamento de EMAs com filtro da EMA200, trailing em ATR (seguidor de tendência clássico). */
const emaCross = (id: string, tf: Strategy["tf"]): Strategy => ({
  id, name: "Cruzamento de médias (EMA) com filtro", style: "swing", tf, desc: "Entra quando a EMA rápida cruza a lenta a favor da EMA200. Saída por stop móvel em ATR ou cruzamento contrário.",
  grid: [{ f: 9, s: 21, k: 3 }, { f: 20, s: 50, k: 3 }, { f: 20, s: 50, k: 4 }],
  prepare(c, p) {
    const v = closes(c), ef = ema(v, p.f), es = ema(v, p.s), e200 = ema(v, 200), a = atr(c, 14);
    return { atr: a, warmup: 210, exit: (i, side) => (side === "long" ? ef[i] < es[i] : ef[i] > es[i]), signal(i) {
      if (!Number.isFinite(e200[i])) return null; const x = c[i];
      if (ef[i] > es[i] && ef[i - 1] <= es[i - 1] && x.c > e200[i]) return { side: "long", stop: x.c - p.k * a[i], target: null, trailAtr: p.k, maxBars: 200 };
      if (ef[i] < es[i] && ef[i - 1] >= es[i - 1] && x.c < e200[i]) return { side: "short", stop: x.c + p.k * a[i], target: null, trailAtr: p.k, maxBars: 200 };
      return null; } };
  },
});
/** Supertrend: entra na virada de direção a favor da EMA200; sai na virada contrária. */
const superT = (id: string, tf: Strategy["tf"]): Strategy => ({
  id, name: "Supertrend com filtro de tendência", style: "swing", tf, desc: "Entra quando o Supertrend vira a favor da EMA200; o próprio Supertrend é o stop móvel; sai na virada contrária.",
  grid: [{ n: 10, m: 3 }, { n: 14, m: 2.5 }, { n: 10, m: 4 }],
  prepare(c, p) {
    const v = closes(c), st = supertrend(c, p.n, p.m), e200 = ema(v, 200), a = atr(c, 14);
    return { atr: a, warmup: 210, exit: (i, side) => (side === "long" ? st.dir[i] === -1 : st.dir[i] === 1), signal(i) {
      if (!Number.isFinite(e200[i])) return null; const x = c[i];
      if (st.dir[i] === 1 && st.dir[i - 1] === -1 && x.c > e200[i]) return { side: "long", stop: st.line[i], target: null, trailAtr: null, maxBars: 300 };
      if (st.dir[i] === -1 && st.dir[i - 1] === 1 && x.c < e200[i]) return { side: "short", stop: st.line[i], target: null, trailAtr: null, maxBars: 300 };
      return null; } };
  },
});
/** Tartaruga: rompimento de N velas, saída no rompimento contrário de M velas, stop 2 ATR. */
const turtle = (id: string, tf: Strategy["tf"]): Strategy => ({
  id, name: "Tartaruga (rompimento N / saída M)", style: "swing", tf, desc: "Sistema das Tartarugas: entra no rompimento da máxima/mínima de N velas, sai no rompimento contrário de M velas, stop inicial de 2 ATR.",
  grid: [{ n: 20, m: 10 }, { n: 55, m: 20 }],
  prepare(c, p) {
    const de = donchian(c, p.n), dx = donchian(c, p.m), a = atr(c, 20);
    return { atr: a, warmup: Math.max(p.n, 30) + 1, exit: (i, side) => (side === "long" ? c[i].c < dx.lo[i] : c[i].c > dx.hi[i]), signal(i) {
      const x = c[i]; if (!Number.isFinite(de.hi[i]) || !Number.isFinite(a[i])) return null;
      if (x.c > de.hi[i]) return { side: "long", stop: x.c - 2 * a[i], target: null, trailAtr: null, maxBars: 400 };
      if (x.c < de.lo[i]) return { side: "short", stop: x.c + 2 * a[i], target: null, trailAtr: null, maxBars: 400 };
      return null; } };
  },
});

/** Supertrend no 1h com filtro de tendência do 4h (EMA 800 no 1h ≈ EMA 200 do 4h); posição dura no máximo 2 dias. */
const superT1h: Strategy = {
  id: "day_supertrend_mtf", name: "Supertrend 1h a favor do 4h", style: "day", tf: "60", desc: "Entra na virada do Supertrend no 1h somente a favor da tendência do 4h (EMA 800 no 1h). Supertrend é o stop móvel; fecha em até 48h.",
  grid: [{ n: 10, m: 3 }, { n: 14, m: 3 }, { n: 10, m: 4 }],
  prepare(c, p) {
    const v = closes(c), st = supertrend(c, p.n, p.m), ef = ema(v, 800), a = atr(c, 14);
    return { atr: a, warmup: 810, exit: (i, side) => (side === "long" ? st.dir[i] === -1 : st.dir[i] === 1), signal(i) {
      if (!Number.isFinite(ef[i])) return null; const x = c[i];
      if (st.dir[i] === 1 && st.dir[i - 1] === -1 && x.c > ef[i]) return { side: "long", stop: st.line[i], target: null, trailAtr: null, maxBars: 48 };
      if (st.dir[i] === -1 && st.dir[i - 1] === 1 && x.c < ef[i]) return { side: "short", stop: st.line[i], target: null, trailAtr: null, maxBars: 48 };
      return null; } };
  },
};

export const STRATEGIES: Strategy[] = [
  trendPullback("day_pullback", "day", "60"), donchianBreak("day_donchian", "day", "60", [24, 48, 96]), superT1h, rsi2, squeeze,
  trendPullback("swing_pullback_4h", "swing", "240"), donchianBreak("swing_donchian_4h", "swing", "240", [30, 60]),
  emaCross("swing_ema_4h", "240"), superT("swing_supertrend_4h", "240"), turtle("swing_turtle_4h", "240"),
  emaCross("swing_ema_1d", "D"), superT("swing_supertrend_1d", "D"), turtle("swing_turtle_1d", "D"),
];
export const strategyById = (id: string) => STRATEGIES.find((s) => s.id === id) ?? null;
