import type { Candle } from "@/lib/futures/market";
import type { Side } from "@/lib/trading/chartRead";

/** Contexto da entrada no 4h: cinco condições medidas em velas reais de 2021 a 2026. Com 4 ou mais, a regra rendeu mais nos dois períodos do teste. */
export const CTX_MIN = 4, CTX = { volat: 0.0215, volume: 5.5, rsi: 77.6 } as const;
export type CtxKey = "calmo" | "rompeu" | "btc" | "volume" | "rsi";
export const CTX_TEXT: Record<CtxKey, [string, string]> = {
  calmo: ["mercado calmo", "mercado agitado demais"], rompeu: ["passou da máxima ou mínima de 24h", "ainda dentro da faixa de 24h"],
  btc: ["BTC andando junto", "BTC não acompanha"], volume: ["volume sem exagero", "volume exagerado"], rsi: ["RSI sem exagero", "RSI esticado"],
};
export interface Ctx { score: number; ok: CtxKey[]; no: CtxKey[] }
const atr = (c: Candle[]) => { const o = [c[0].h - c[0].l]; let a = o[0]; for (let i = 1; i < c.length; i++) { const r = Math.max(c[i].h, c[i - 1].c) - Math.min(c[i].l, c[i - 1].c); a += (Math.min(r, a * 6 || r) - a) / 14; o.push(a); } return o; };
const rsi = (c: Candle[]) => { let u = 0, d = 0; for (let i = 1; i < c.length; i++) { const v = c[i].c - c[i - 1].c; u += (Math.max(v, 0) - u) / 14; d += (Math.max(-v, 0) - d) / 14; } return u + d ? (100 * u) / (u + d) : 50; };
/** `c` e `btc`: velas de 4h; só entram as fechadas até `barT`. Sem velas suficientes devolve null, e a entrada segue as regras de sempre. */
export function contextOf(o: { symbol: string; side: Side; entry: number; barT: number; c: Candle[]; btc?: Candle[] }): Ctx | null {
  const c = o.c.filter((x) => x.t <= o.barT), b = (o.btc ?? []).filter((x) => x.t <= o.barT), i = c.length - 1, d = o.side === "long" ? 1 : -1, isBtc = o.symbol === "BTCUSDT";
  if (i < 210 || c[i].t !== o.barT || (!isBtc && (b.length < 60 || b[b.length - 1].t !== o.barT))) return null;
  const last = b[b.length - 1], day = c.slice(i - 6, i), vm = c.slice(i - 96, i).reduce((s, x) => s + x.v, 0) / 96, r = rsi(c);
  const v: Record<CtxKey, boolean> = { calmo: atr(c)[i] / o.entry < CTX.volat, rompeu: d > 0 ? o.entry > Math.max(...day.map((x) => x.h)) : o.entry < Math.min(...day.map((x) => x.l)), btc: isBtc || d * (last.c - last.o) > 0.5 * atr(b)[b.length - 1], volume: c[i].v < CTX.volume * vm, rsi: (d > 0 ? r : 100 - r) < CTX.rsi };
  const k = Object.keys(v) as CtxKey[], ok = k.filter((x) => v[x]); return { score: ok.length, ok, no: k.filter((x) => !v[x]) };
}
export const ctxBlock = (x: Ctx | null): string | null => (x && x.score < CTX_MIN ? `contexto fraco, ${x.score} de 5 condições: ${x.no.map((k) => CTX_TEXT[k][1]).join(", ")}` : null);
