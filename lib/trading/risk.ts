/** Calculadora de risco e tamanho de posição (linear, cotada em USDT).
 *  Tamanho = risco permitido ÷ perda por unidade até o stop, onde a perda por unidade inclui a distância até o stop,
 *  as taxas de entrada e saída e o slippage estimado. Margem ≠ risco: a alavancagem só muda a margem travada e a distância
 *  até a liquidação, não a perda no stop. */
export interface InstrumentRules { qtyStep: number; minQty: number; minNotional: number; tickSize: number; maxLeverage: number | null; verified: boolean }
export interface SizingIn {
  side: "long" | "short"; entry: number; stop: number; riskUsd: number; capitalUsd: number | null; maxLeverage: number;
  feeRate: number; slipPct: number; rules: InstrumentRules | null; market: "futures" | "spot";
}
export interface SizingOut {
  ok: boolean; reason: string | null; qty: number; notional: number; leverage: number; margin: number;
  lossAtStop: number; feesEst: number; slipEst: number; liqDistancePct: number | null; marginExceeds: boolean; riskOverLimit: boolean; notes: string[];
}
const floorStep = (v: number, step: number) => (step > 0 ? Math.floor(v / step + 1e-9) * step : v);
const dec = (step: number) => Math.max(0, Math.min(10, Math.round(-Math.log10(step)) || 0));

export function sizePosition(i: SizingIn): SizingOut {
  const notes: string[] = [];
  const dist = Math.abs(i.entry - i.stop);
  const bad = (reason: string): SizingOut => ({ ok: false, reason, qty: 0, notional: 0, leverage: 1, margin: 0, lossAtStop: 0, feesEst: 0, slipEst: 0, liqDistancePct: null, marginExceeds: false, riskOverLimit: false, notes });
  if (!(i.entry > 0) || !(i.stop > 0) || !(dist > 0)) return bad("Entrada e stop inválidos.");
  if ((i.side === "long" && i.stop >= i.entry) || (i.side === "short" && i.stop <= i.entry)) return bad("O stop precisa ficar do lado da perda.");
  if (!(i.riskUsd > 0)) return bad("Defina o risco máximo por operação.");
  if (i.market === "spot" && i.side === "short") return bad("No spot não há venda a descoberto (short).");
  const perUnit = dist + i.entry * i.feeRate * 2 + i.entry * (i.slipPct / 100);         // perda por unidade no stop, com custos
  let qty = i.riskUsd / perUnit;
  const step = i.rules?.qtyStep ?? 0;
  if (step > 0) qty = Number(floorStep(qty, step).toFixed(dec(step)));
  else { const m = 10 ** (3 - Math.floor(Math.log10(qty))); qty = Math.floor(qty * m) / m; }   // 4 algarismos, sempre para baixo (nunca passa do risco)
  if (!i.rules?.verified) notes.push("Regras de quantidade/preço da corretora não verificadas — a corretora pode ajustar ou recusar.");
  if (i.rules && qty < i.rules.minQty) return { ...bad(`Com esse risco a quantidade (${qty}) fica abaixo do mínimo da corretora (${i.rules.minQty}).`), qty };
  const notional = qty * i.entry;
  if (i.rules && i.rules.minNotional > 0 && notional < i.rules.minNotional) return { ...bad(`Valor da ordem (${notional.toFixed(2)} USDT) abaixo do mínimo da corretora (${i.rules.minNotional} USDT).`), qty };
  // alavancagem sugerida: a menor que cabe no capital, limitada pelo máximo do usuário e da corretora, mantendo a liquidação ≥ 2× a distância do stop
  const riskPct = dist / i.entry;
  const capLev = Math.min(i.maxLeverage, i.rules?.maxLeverage ?? i.maxLeverage, Math.max(1, Math.floor(0.5 / riskPct)));
  let leverage = 1;
  if (i.market === "futures") {
    const need = i.capitalUsd && i.capitalUsd > 0 ? Math.ceil(notional / (i.capitalUsd * 0.9)) : capLev;   // sem capital informado: a maior alavancagem segura do estilo (menos margem presa)
    leverage = Math.max(1, Math.min(capLev, need));
    if (need > capLev) notes.push(`Para caber no capital seria preciso ${need}x; o limite aplicado é ${capLev}x.`);
  }
  const margin = i.market === "futures" ? notional / leverage : notional;
  const marginExceeds = i.capitalUsd !== null && i.capitalUsd > 0 && margin > i.capitalUsd;
  if (marginExceeds) notes.push("A margem estimada passa do capital informado — reduza o risco ou aumente a distância permitida.");
  const feesEst = notional * i.feeRate * 2, slipEst = notional * (i.slipPct / 100);
  const lossAtStop = qty * dist + feesEst + slipEst;
  const liqDistancePct = i.market === "futures" ? (1 / leverage) * 100 * 0.9 : null;   // aproximação (margem isolada, sem manutenção)
  if (liqDistancePct !== null && liqDistancePct < riskPct * 100 * 1.5) notes.push("A liquidação estimada fica perto do stop — reduza a alavancagem.");
  const riskOverLimit = lossAtStop > i.riskUsd * 1.02;
  return { ok: true, reason: null, qty, notional, leverage, margin, lossAtStop, feesEst, slipEst, liqDistancePct, marginExceeds, riskOverLimit, notes };
}
