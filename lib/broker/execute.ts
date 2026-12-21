import { bybitCancel, bybitCancelById, bybitClose, bybitMark, bybitPlace, bybitQuery, bybitRules } from "./bybit";
import { binanceCancel, binanceCancelById, binanceClose, binanceMark, binancePlace, binanceQuery, binanceRules } from "./binance";
import { validateKey } from "./index";
import { demoCancel, demoCancelById, demoClose, demoMark, demoPlace, demoQuery, demoRules } from "./demo";
import { BrokerError, ExchangeReject, type Creds, type Exchange, type OrderReq, type OrderResult, type SymbolRules } from "./types";

/** Execução de ordens (futuros perpétuos USDT, modo de posição única). Regras fixas, que nenhum pedido muda:
 *  - stop-loss obrigatório e do lado certo do preço; - perda estimada no stop (com taxas e slippage) ≤ limite da conexão;
 *  - alavancagem ≤ limite da conexão e da corretora; - quantidade/preço arredondados às regras da corretora (sempre para menos risco);
 *  - a chave precisa ter negociação de futuros e NÃO pode ter saque (revalidado na hora). */
const A = {
  bybit: { close: bybitClose, cancelById: bybitCancelById, rules: bybitRules, mark: bybitMark, place: bybitPlace, query: bybitQuery, cancel: bybitCancel, fee: 0.00055 },
  binance: { close: binanceClose, cancelById: binanceCancelById, rules: binanceRules, mark: binanceMark, place: binancePlace, query: binanceQuery, cancel: binanceCancel, fee: 0.0005 },
  demo: { close: demoClose, cancelById: demoCancelById, rules: demoRules, mark: demoMark, place: demoPlace, query: demoQuery, cancel: demoCancel, fee: 0.00055 },
} as const;
export const SLIP_PCT = 0.1;

const dec = (step: number) => { if (!(step > 0)) return 8; const t = step.toString(); const m = t.match(/e-(\d+)$/); if (m) return Math.min(12, +m[1] + ((t.split("e")[0].split(".")[1] ?? "").length)); return Math.min(12, (t.split(".")[1] ?? "").length); };
const floorTo = (v: number, step: number) => (step > 0 ? Math.floor(v / step + 1e-9) * step : v);
const roundTo = (v: number, step: number, mode: "floor" | "ceil" | "round") => (step > 0 ? Math[mode](v / step - (mode === "ceil" ? 1e-9 : mode === "floor" ? -1e-9 : 0)) * step : v);
export const fmtNum = (v: number, step: number) => v.toFixed(dec(step)).replace(/\.?0+$/, "") || "0";

export interface Plan { req: OrderReq; ref: number; mark: number; rules: SymbolRules; qty: number; estLoss: number; notional: number; fmt: { qty: string; price: string | null; sl: string | null; tp: string | null } }
export type Check = { ok: true; plan: Plan } | { ok: false; reason: string };

/** Confere e normaliza a ordem com dados ao vivo da própria corretora (mesmo ambiente: real ou testnet). Não envia nada. */
export async function preflight(ex: Exchange, c: Creds, o: OrderReq, limits: { maxRiskUsd: number; maxLeverage: number }): Promise<Check> {
  const perms = await validateKey(ex, c);
  if (!perms.futuresTrade) return { ok: false, reason: "trade_permission_required" };
  const [rules, mark] = await Promise.all([A[ex].rules(c, o.symbol), A[ex].mark(c, o.symbol)]);
  if (!rules) return { ok: false, reason: "symbol_unavailable" };
  if (!mark || mark <= 0) return { ok: false, reason: "price_unavailable" };
  if (o.leverage < 1 || o.leverage > limits.maxLeverage || o.leverage > rules.maxLeverage) return { ok: false, reason: "leverage_limit" };
  const long = o.side === "long";
  const ref = o.type === "market" ? mark : o.price ?? 0; if (!(ref > 0)) return { ok: false, reason: "invalid_price" };
  if (o.type === "limit" && Math.abs(ref - mark) / mark > 0.15) return { ok: false, reason: "price_far" };
  // stop (opcional) arredondado no sentido de MENOS risco (para perto da entrada) e risco recalculado com o valor final
  const sl = o.stopLoss ? roundTo(o.stopLoss, rules.tickSize, long ? "ceil" : "floor") : null;
  if (sl !== null && (long ? !(sl < ref) : !(sl > ref))) return { ok: false, reason: o.type === "market" ? "stop_crossed" : "stop_wrong_side" };
  if (sl !== null && (long ? !(sl < mark) : !(sl > mark))) return { ok: false, reason: "stop_crossed" };
  const tp = o.takeProfit ? roundTo(o.takeProfit, rules.tickSize, long ? "floor" : "ceil") : null;
  if (tp !== null && (long ? !(tp > ref) : !(tp < ref))) return { ok: false, reason: "target_wrong_side" };
  const qty = floorTo(o.qty, rules.qtyStep);
  if (!(qty > 0) || qty < rules.minQty) return { ok: false, reason: "below_min_qty" };
  const notional = qty * ref; if (notional < rules.minNotional) return { ok: false, reason: "below_min_notional" };
  const fee = A[ex].fee; // sem stop, a perda máxima considerada é a margem inteira (liquidação)
  const estLoss = (sl !== null ? qty * Math.abs(ref - sl) : notional / o.leverage) + notional * fee * 2 + (o.type === "market" ? notional * SLIP_PCT / 100 : 0);
  if (estLoss > limits.maxRiskUsd * 1.02) return { ok: false, reason: "risk_limit" };
  const price = o.type === "limit" ? roundTo(ref, rules.tickSize, "round") : null;
  return { ok: true, plan: { req: { ...o, qty, stopLoss: sl, takeProfit: tp, price }, ref, mark, rules, qty, estLoss, notional,
    fmt: { qty: fmtNum(qty, rules.qtyStep), price: price !== null ? fmtNum(price, rules.tickSize) : null, sl: sl !== null ? fmtNum(sl, rules.tickSize) : null, tp: tp !== null ? fmtNum(tp, rules.tickSize) : null } } };
}

/** Envia. Em falha de rede/tempo esgotado consulta a ordem pelo nosso ID antes de concluir (sem duplicar). */
export async function send(ex: Exchange, c: Creds, plan: Plan): Promise<OrderResult> {
  try { return await A[ex].place(c, plan.req, plan.fmt); }
  catch (e) {
    if (e instanceof ExchangeReject) return { status: "rejected", exchangeOrderId: null, avgPrice: null, filledQty: null, error: e.reason.slice(0, 190), protection: null };
    const q = await A[ex].query(c, plan.req.symbol, plan.req.clientId).catch(() => undefined);
    if (q) return q;                                       // a corretora recebeu
    if (q === null) return { status: "rejected", exchangeOrderId: null, avgPrice: null, filledQty: null, error: e instanceof BrokerError ? e.code : "unavailable", protection: null };
    return { status: "unknown", exchangeOrderId: null, avgPrice: null, filledQty: null, error: "sem confirmação da corretora — confira antes de reenviar", protection: null };
  }
}
export const query = (ex: Exchange, c: Creds, symbol: string, clientId: string) => A[ex].query(c, symbol, clientId);
export const cancel = (ex: Exchange, c: Creds, symbol: string, clientId: string) => A[ex].cancel(c, symbol, clientId);

/** Fechamento reduceOnly. A quantidade é arredondada PARA BAIXO e limitada ao tamanho atual da posição. */
export async function closePosition(ex: Exchange, c: Creds, symbol: string, posSide: "long" | "short", qty: number, posSize: number, clientId: string): Promise<OrderResult> {
  const rules = await A[ex].rules(c, symbol); if (!rules) return { status: "rejected", exchangeOrderId: null, avgPrice: null, filledQty: null, error: "symbol_unavailable", protection: null };
  const q = Math.min(posSize, floorTo(qty, rules.qtyStep)); const full = qty >= posSize - 1e-12;
  const send = full ? posSize : q; if (!(send > 0)) return { status: "rejected", exchangeOrderId: null, avgPrice: null, filledQty: null, error: "below_min_qty", protection: null };
  try { return await A[ex].close(c, symbol, posSide, fmtNum(send, rules.qtyStep), clientId); }
  catch (e) {
    if (e instanceof ExchangeReject) return { status: "rejected", exchangeOrderId: null, avgPrice: null, filledQty: null, error: e.reason.slice(0, 190), protection: null };
    const r = await A[ex].query(c, symbol, clientId).catch(() => undefined); if (r) return r;
    return { status: "unknown", exchangeOrderId: null, avgPrice: null, filledQty: null, error: "sem confirmação da corretora — confira a posição antes de repetir", protection: null };
  }
}
export const cancelById = (ex: Exchange, c: Creds, symbol: string, orderId: string) => A[ex].cancelById(c, symbol, orderId);
