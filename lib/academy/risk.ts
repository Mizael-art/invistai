/** Calculadora didática de risco (sem dependências; testada em tests/unit/academy.test.ts).
 *  Liquidação: aproximação de margem isolada (entrada × (1 ∓ 1/alavancagem ± manutenção)), sem taxas — a corretora mostra o valor real. */
export interface RiskIn { capital: number; riskPct: number; entry: number; stop: number; target?: number; leverage: number; feePct?: number; mmPct?: number }
export interface RiskOut {
  side: "long" | "short"; riskMoney: number; stopDist: number; stopDistPct: number; qty: number; qtyNoFees: number; notional: number; margin: number;
  fees: number; rr: number | null; targetMoney: number | null; liq: number; liqDistPct: number; liqBeforeStop: boolean; liqTooClose: boolean; marginExceeds: boolean; effLeverage: number;
}
export function calcRisk(i: RiskIn): RiskOut | null {
  const { capital, riskPct, entry, stop, leverage } = i;
  if (!(capital > 0 && riskPct > 0 && entry > 0 && stop > 0 && leverage >= 1) || entry === stop) return null;
  const side = stop < entry ? "long" : "short"; const fee = (i.feePct ?? 0) / 100; const mm = (i.mmPct ?? 0.5) / 100;
  const riskMoney = capital * riskPct / 100; const stopDist = Math.abs(entry - stop);
  const qtyNoFees = riskMoney / stopDist; const qty = riskMoney / (stopDist + entry * fee + stop * fee);
  const notional = qty * entry; const margin = notional / leverage; const fees = qty * (entry + stop) * fee;
  const liq = side === "long" ? entry * (1 - 1 / leverage + mm) : entry * (1 + 1 / leverage - mm);
  const liqDist = Math.abs(entry - liq);
  const rr = i.target && i.target > 0 ? ((side === "long" ? i.target - entry : entry - i.target) / stopDist) : null;
  return {
    side, riskMoney, stopDist, stopDistPct: stopDist / entry * 100, qty, qtyNoFees, notional, margin, fees, rr: rr !== null && rr > 0 ? rr : rr,
    targetMoney: rr !== null ? rr * riskMoney : null, liq, liqDistPct: liqDist / entry * 100,
    liqBeforeStop: side === "long" ? liq >= stop : liq <= stop, liqTooClose: liqDist < 2 * stopDist, marginExceeds: margin > capital, effLeverage: notional / capital,
  };
}
/** Simula candle a candle (regra conservadora: stop primeiro quando stop e alvo cabem no mesmo candle). */
export function simulate(side: "long" | "short", entry: number, stop: number, tp: number, candles: { h: number; l: number }[]) {
  let filled = false;
  for (let i = 0; i < candles.length; i++) {
    const k = candles[i];
    if (!filled) { if (k.l <= entry && k.h >= entry) filled = true; else continue; }
    if (side === "long") { if (k.l <= stop) return { result: "stop" as const, r: -1, bar: i }; if (k.h >= tp) return { result: "alvo" as const, r: (tp - entry) / (entry - stop), bar: i }; }
    else { if (k.h >= stop) return { result: "stop" as const, r: -1, bar: i }; if (k.l <= tp) return { result: "alvo" as const, r: (entry - tp) / (stop - entry), bar: i }; }
  }
  return { result: filled ? ("aberta" as const) : ("nao_executada" as const), r: 0, bar: candles.length - 1 };
}
