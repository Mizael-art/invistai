import { decimals } from "@/lib/futures/market";

/** Call rápida: o admin marca só stop e alvos no gráfico; direção, entrada e alavancagem saem daqui. */
export interface QuickLevels { entry: number | null; stop: number | null; tps: (number | null)[]; tick: number; maxLeverage: number; leverage: number | null; /** a saída é do método de origem: alvo opcional */ free?: boolean }
export interface QuickCall {
  direction: "long" | "short" | null; tps: number[]; stopPct: number | null; tpPct: number[]; rr: number[]; autoLeverage: number | null; leverage: number | null; issue: string | null;
}
/** Quanto da margem se perde no stop com a alavancagem automática, e o teto dela. */
export const RISK_AT_STOP = 20, LEV_CAP = 20;

export const toTick = (v: number, tick: number) => (tick > 0 ? Number((Math.round(v / tick) * tick).toFixed(decimals(tick))) : v);
/** Alavancagem em que o stop custa no máximo ~20% da margem (nunca acima de 20x nem do limite do contrato). */
export const autoLeverage = (stopPct: number, max: number) => Math.max(1, Math.min(LEV_CAP, Math.floor(max) || 1, Math.floor(RISK_AT_STOP / stopPct + 1e-9)));

export function quickCall(q: QuickLevels): QuickCall {
  const out: QuickCall = { direction: null, tps: [], stopPct: null, tpPct: [], rr: [], autoLeverage: null, leverage: q.leverage, issue: null };
  const { entry, stop } = q; const raw = q.tps.filter((x): x is number => x !== null);
  if (!entry) return { ...out, issue: "Aguardando o preço da moeda." };
  // o stop decide a direção; sem stop ainda, o primeiro alvo decide
  if (stop !== null && stop !== entry) out.direction = stop < entry ? "long" : "short"; else if (raw.length && raw[0] !== entry) out.direction = raw[0] > entry ? "long" : "short";
  const up = out.direction !== "short"; out.tps = [...new Set(raw)].sort((a, b) => (up ? a - b : b - a));
  out.tpPct = out.tps.map((t) => ((up ? 1 : -1) * (t - entry)) / entry * 100);
  if (stop === null) return { ...out, issue: "Marque o stop no gráfico." };
  if (stop === entry) return { ...out, issue: "O stop está igual à entrada." };
  const dist = Math.abs(entry - stop); out.stopPct = dist / entry * 100; out.rr = out.tps.map((t) => ((up ? 1 : -1) * (t - entry)) / dist);
  out.autoLeverage = autoLeverage(out.stopPct, q.maxLeverage); out.leverage = q.leverage ?? out.autoLeverage;
  if (!out.tps.length && !q.free) return { ...out, issue: "Marque pelo menos um alvo (TP)." };
  if (out.tpPct.some((p) => p <= 0)) return { ...out, issue: up ? "Stop abaixo do preço = LONG: os alvos precisam ficar acima da entrada." : "Stop acima do preço = SHORT: os alvos precisam ficar abaixo da entrada." };
  return out;
}
/** Alvo na relação risco/retorno pedida (ex.: 2 = o dobro da distância do stop). */
export const tpAtRR = (entry: number, stop: number, rr: number, tick: number) => toTick(entry + (entry - stop) * rr, tick);
