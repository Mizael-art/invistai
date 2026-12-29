/** Contas das calls automáticas (sem rede): decide se entra e com que tamanho. O tamanho vem só da perda máxima escolhida pelo cliente. */
export interface AutoCall { id: string; symbol: string; direction: "long" | "short"; entry: number; stop: number; tp1: number | null; tp2: number | null; tp3: number | null; tp4: number | null; leverage: number | null; status: string; /** stop inicial, quando ele já andou */ stop0?: number | null }
export interface SizeIn { call: AutoCall; mark: number; available: number | null; maxRisk: number; maxLeverage: number; maxDrift?: number }
export type Size = { ok: true; qty: number; leverage: number; tp: number | null } | { ok: false; reason: string };
export const MAX_DRIFT = 0.35, COST = 0.0025;
export const lastTarget = (c: AutoCall) => [c.tp4, c.tp3, c.tp2, c.tp1].find((x): x is number => x !== null && x !== undefined) ?? null;
export const autoClientId = (call: string, conn: string, kind: "a" | "f", tag = "vip", /** call repostada: outro número, a corretora recusa repetido */ again?: string | null) => `${tag}${kind}${call.replace(/-/g, "").slice(0, 14)}${conn.replace(/-/g, "").slice(0, 14)}${again ? Math.floor(Date.parse(again) / 60_000).toString(36).slice(-4) : ""}`;
export function autoSize({ call: c, mark, available, maxRisk, maxLeverage, maxDrift = MAX_DRIFT }: SizeIn): Size {
  const d = c.direction === "long" ? 1 : -1, plan = Math.abs(c.entry - (c.stop0 ?? c.stop)), left = d * (mark - c.stop);
  if (!(plan > 0) || !(mark > 0)) return { ok: false, reason: "Preço indisponível na hora da call." };
  if (left <= 0) return { ok: false, reason: "O preço já tinha passado do stop." };
  if (Math.abs(mark - c.entry) > plan * maxDrift) return { ok: false, reason: "O preço já estava longe da entrada da call." };
  const tp = lastTarget(c); if (tp !== null && d * (tp - mark) <= 0) return { ok: false, reason: "O preço já tinha chegado ao alvo." };
  // alavancagem da call, nunca acima do contrato, e sempre com a liquidação bem depois do stop
  const dist = left / mark, leverage = Math.max(1, Math.floor(Math.min(c.leverage ?? 5, maxLeverage, 50, 0.7 / dist)));
  let qty = (maxRisk * 0.97) / (left + mark * COST);
  if (available !== null) qty = Math.min(qty, (available * 0.9 * leverage) / mark);
  return qty > 0 ? { ok: true, qty, leverage, tp } : { ok: false, reason: "Saldo insuficiente para esta call." };
}
