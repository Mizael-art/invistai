/** Escada do robô de preço médio (DCA e Martingale), sem rede: onde cada compra entra, por quanto sai no alvo e quanto se perde no stop.
 *  Mesma conta do motor (dcaPlan): as distâncias e o stop são medidos a partir da PRIMEIRA entrada; o alvo, a partir do preço médio. */
import type { DcaParams } from "./engine";
export interface Step { n: number; pct: number; price: number; usd: number; totalUsd: number; margin: number; avg: number; target: number; profit: number }
export interface Ladder { steps: Step[]; stop: number; loss: number; stopEarly: boolean; cyclesToRecover: number | null; margin: number; totalUsd: number }
const TAKER = 0.00055, MAKER = 0.0002;
/** Entrada e stop a mercado; reforços e alvo em ordem limitada. Sem funding. */
export function ladder(p: Pick<DcaParams, "side" | "baseUsd" | "safetyCount" | "stepPct" | "stepScale" | "volScale" | "tpPct" | "slPct">, entry: number, leverage: number): Ladder | null {
  const ok = [p.baseUsd, p.stepPct, p.stepScale, p.volScale, p.tpPct, p.slPct, entry, leverage].every((v) => Number.isFinite(v) && v > 0) && p.safetyCount >= 0 && p.safetyCount <= 30; if (!ok) return null;
  const d = p.side === "long" ? 1 : -1, stop = entry * (1 - (d * p.slPct) / 100), steps: Step[] = []; let dev = 0, qty = 0, usd = 0, fee = 0, lossQty = 0, lossUsd = 0, lossFee = 0, early = false;
  for (let k = 0; k <= p.safetyCount; k++) {
    if (k) dev += (p.stepPct / 100) * p.stepScale ** (k - 1); const price = entry * (1 - d * dev), u = k ? p.baseUsd * p.volScale ** (k - 1) : p.baseUsd; if (!(price > 0)) break;
    qty += u / price; usd += u; fee += u * (k ? MAKER : TAKER); const avg = usd / qty, target = avg * (1 + (d * p.tpPct) / 100);
    if (k && d * (price - stop) <= 0) early = true; else { lossQty = qty; lossUsd = usd; lossFee = fee; }
    steps.push({ n: k + 1, pct: -d * dev * 100, price, usd: u, totalUsd: usd, margin: usd / leverage, avg, target, profit: d * qty * (target - avg) - fee - qty * target * MAKER });
  }
  const loss = d * (lossQty * stop - lossUsd) - lossFee - lossQty * stop * TAKER, first = steps[0].profit;
  return { steps, stop, loss, stopEarly: early, cyclesToRecover: first > 0 ? Math.ceil(-loss / first) : null, margin: usd / leverage, totalUsd: usd };
}
