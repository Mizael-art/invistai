/** Tamanho dos robôs, sem rede: capital mínimo, perda no stop e preços do Grid. Usado no servidor e na tela. */
import type { ComboParams, DcaParams, GridParams } from "./engine";
import type { GridCfg } from "./idea";
import { ladder } from "./ladder";
export interface Lot { mark: number; qtyStep: number; minQty: number; minNotional: number }
const FEE = 0.00055;
/** Menor ordem aceita, com folga de um passo de quantidade porque o robô arredonda para baixo. */
const order = (l: Lot, price = l.mark) => Math.max((l.minNotional || 5) * (l.mark / price), l.minQty * l.mark) + l.qtyStep * l.mark;
export const weight = (p: Pick<DcaParams, "safetyCount" | "volScale">) => 1 + Array.from({ length: Math.max(0, Math.min(30, p.safetyCount)) }, (_, k) => p.volScale ** k).reduce((a, b) => a + b, 0);
/** Primeira compra que faz a escada inteira caber no capital. */
export const baseFor = (capital: number, lev: number, p: Pick<DcaParams, "safetyCount" | "volScale">) => Math.floor(((capital * lev) / weight(p)) * 100) / 100;
const sig = (v: number) => Number(v.toPrecision(7));
export function gridPrices(g: GridCfg, mark: number): GridParams { const at = (x: number) => sig(mark * (1 + x / 100)); return { lower: at(-g.half), upper: at(g.half), grids: g.grids, mode: "geo", direction: g.dir, stopLoss: at(g.dir === "short" ? g.sl : -g.sl), stopLossUpper: g.dir === "neutral" ? at(g.sl) : null, takeProfit: null }; }
type Bot = { type: "dca"; p: Omit<DcaParams, "baseUsd" | "cycles"> } | { type: "grid"; p: GridParams } | { type: "combo"; p: ComboParams };
/** Menor capital em US$ para todas as ordens passarem do mínimo da corretora. Null: valores inválidos. */
export function minCapital(b: Bot, lev: number, lots: Lot[]): number | null {
  if (!lots.length || lots.some((l) => !(l.mark > 0)) || !(lev >= 1)) return null; let v = NaN;
  if (b.type === "dca") v = (order(lots[0]) * weight(b.p)) / lev; else if (b.type === "grid") v = b.p.lower > 0 ? (b.p.grids * order(lots[0], b.p.lower)) / lev : NaN;
  else v = Math.max((10 * b.p.legs.length) / lev, ...b.p.legs.map((x, i) => (lots[i] && x.weight > 0 ? (order(lots[i]) * 100) / x.weight / lev : NaN)));
  return Number.isFinite(v) ? Math.max(5, Math.ceil(v * 1.02)) : null;
}
/** Perda se o preço chegar ao stop, em fração da posição completa (capital vezes alavancagem), com taxas e sem funding. */
export function lossAtStop(b: Bot, mark: number, lev: number): number | null {
  if (b.type === "dca") { const l = ladder({ ...b.p, baseUsd: 1 }, mark, 1); return l ? Math.max(0, -l.loss / l.totalUsd) : null; } if (b.type === "combo") return b.p.slPct / 100 / lev;
  const p = b.p, n = p.grids; if (!(p.lower > 0 && p.upper > p.lower && n >= 2 && mark > 0)) return null; const L = Array.from({ length: n + 1 }, (_, i) => (p.mode === "geo" ? p.lower * (p.upper / p.lower) ** (i / n) : p.lower + ((p.upper - p.lower) * i) / n)), q = 1 / n / mark, dn = L.filter((x) => x < mark), up = L.filter((x) => x > mark), S = (a: number[]) => a.reduce((x, y) => x + y, 0);
  const baixo = (st: number, extra: number) => q * (S(dn) + extra * mark - (dn.length + extra) * st) + q * (dn.length + extra) * 2 * st * FEE, alto = (st: number, extra: number) => q * ((up.length + extra) * st - S(up) - extra * mark) + q * (up.length + extra) * 2 * st * FEE;
  const r = p.direction === "long" ? baixo(p.stopLoss, up.length) : p.direction === "short" ? alto(p.stopLoss, dn.length) : Math.max(baixo(p.stopLoss, 0), alto(p.stopLossUpper || p.upper, 0)); return Number.isFinite(r) ? Math.max(0, r) : null;
}
