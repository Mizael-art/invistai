/** Regime do mercado em cada vela: direção (EMAs e ADX), volatilidade (percentil do ATR) e volume. Regras simples e explicadas; não é previsão. */
import type { Candle } from "@/lib/futures/market";
import { pctile } from "@/lib/chart/conds2";
import { IND } from "@/lib/chart/indicators";
import { ema, highest, lag, lowest, sma } from "@/lib/chart/math";
import type { Trade } from "./backtest";
export const REGIMES = { up: "Tendência de alta", down: "Tendência de baixa", range: "Lateral", accum: "Possível acumulação", dist: "Possível distribuição", capit: "Capitulação", expand: "Expansão" } as const;
export type Regime = keyof typeof REGIMES;
export interface RegimeRead { id: Regime; name: string; conf: number; vol: "alta" | "normal" | "baixa"; why: string[] }
const keep = new WeakMap<Candle[], { e50: number[]; e200: number[]; adx: number[]; p: number[]; vm: number[]; hi: number[]; lo: number[] }>();
const parts = (d: Candle[]) => { let k = keep.get(d); if (!k) { const c = d.map((x) => x.c), a = IND.get("ADX"), r = a ? a.f(d, a.p.map((q) => q[1])) : {}, col = r.a ?? r.adx ?? Object.values(r).at(-1) ?? c.map(() => NaN); keep.set(d, (k = { e50: ema(c, 50), e200: ema(c, 200), adx: col, p: pctile(d), vm: lag(sma(d.map((x) => x.v), 20)), hi: highest(d.map((x) => x.h), 50), lo: lowest(d.map((x) => x.l), 50) })); } return k; };
export function regimeAt(d: Candle[], i = d.length - 1): RegimeRead | null {
  if (i < 210) return null; const k = parts(d), x = d[i], up = x.c > k.e200[i] && k.e50[i] > k.e200[i], dn = x.c < k.e200[i] && k.e50[i] < k.e200[i], adx = k.adx[i], pc = k.p[i], rv = x.v / k.vm[i], place = (x.c - k.lo[i]) / Math.max(1e-12, k.hi[i] - k.lo[i]), chg = x.c / d[i - 24].c - 1, n = (v: number, q = 0) => v.toLocaleString("pt-BR", { maximumFractionDigits: q }), vol = pc > 80 ? "alta" : pc < 20 ? "baixa" : "normal", why = [`ADX em ${n(adx)} (acima de 25 é tendência)`, up ? "preço e EMA 50 acima da EMA 200" : dn ? "preço e EMA 50 abaixo da EMA 200" : "médias misturadas", `volatilidade no percentil ${n(pc)} das últimas 200 velas`, `volume ${n(rv, 1)}x a média`];
  const out = (id: Regime, conf: number): RegimeRead => ({ id, name: REGIMES[id], conf: Math.round(Math.min(95, Math.max(20, conf))), vol, why });
  if (pc > 95 && chg < -0.08 && rv > 2) return out("capit", 50 + rv * 6); if (adx >= 25 && (up || dn)) return out(up ? "up" : "down", 40 + (adx - 25) * 2 + (up === chg > 0 ? 15 : 0));
  if (pc > 90 && adx >= 18 && d[i - 14] && pc - k.p[i - 14] > 30) return out("expand", 45 + (pc - 90) * 2); if (adx < 22 && d[i - 100]) { const before = d[i - 50].c / d[Math.max(0, i - 150)].c - 1; if (before < -0.12 && place < 0.75) return out("accum", 35 + (22 - adx)); if (before > 0.12 && place > 0.25) return out("dist", 35 + (22 - adx)); }
  return out("range", 45 + (25 - Math.min(25, adx)) * 1.5);
}
/** Resultado dos trades por regime no momento da entrada. */
export function byRegime(d: Candle[], t: Trade[]) { const m = new Map<string, { n: number; w: number; r: number; pnl: number }>(); for (const x of t) { const g = regimeAt(d, Math.max(0, x.i - 1)), k = g ? `${g.name}${g.vol !== "normal" ? `, volatilidade ${g.vol}` : ""}` : "Sem histórico", v = m.get(k) ?? { n: 0, w: 0, r: 0, pnl: 0 }; v.n++; if (x.pnl > 0) v.w++; v.r += x.r; v.pnl += x.pnl; m.set(k, v); } return [...m].map(([k, v]) => ({ k, ...v })).sort((a, b) => b.n - a.n); }
