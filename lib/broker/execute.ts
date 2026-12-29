import { bybitCancel, bybitCancelById, bybitClose, bybitIsolate, bybitMark, bybitPlace, bybitQuery, bybitRules } from "./bybit";
import { binanceCancel, binanceCancelById, binanceClose, binanceIsolate, binanceMark, binancePlace, binanceQuery, binanceRules } from "./binance";
import { validateKey } from "./index";
import { demoCancel, demoCancelById, demoClose, demoCloseLimit, demoLeverage, demoIsolate, demoMark, demoPlace, demoQuery, demoRules, demoTpSl, demoTrailing } from "./demo";
import { bybitCloseLimit, bybitLeverage, bybitMargin, bybitTpSl, bybitTrailing } from "./bybit";
import { binanceCloseLimit, binanceLeverage, binanceMargin, binanceTpSl, binanceTrailing } from "./binance";
import { BrokerError, ExchangeReject, IsolatedBlocked, type Creds, type Exchange, type OrderReq, type OrderResult, type SymbolRules } from "./types";

/** Execução de ordens (futuros perpétuos USDT, modo de posição única). Regras fixas, que nenhum pedido muda:
 *  - margem SEMPRE isolada: a abertura nunca vai em cruzada; - stop-loss, se houver, do lado certo do preço;
 *  - perda estimada (no stop, ou a margem inteira sem stop, com taxas e slippage) ≤ limite da conexão;
 *  - alavancagem ≤ limite da conexão e da corretora; - quantidade/preço arredondados às regras da corretora (sempre para menos risco);
 *  - a chave precisa ter negociação de futuros e NÃO pode ter saque (revalidado na hora). */
const A = {
  bybit: { close: bybitClose, cancelById: bybitCancelById, rules: bybitRules, mark: bybitMark, place: bybitPlace, query: bybitQuery, cancel: bybitCancel, isolate: (c: Creds, _s: string, dry: boolean) => bybitIsolate(c, dry), fee: 0.00055 },
  binance: { close: binanceClose, cancelById: binanceCancelById, rules: binanceRules, mark: binanceMark, place: binancePlace, query: binanceQuery, cancel: binanceCancel, isolate: binanceIsolate, fee: 0.0005 },
  demo: { close: demoClose, cancelById: demoCancelById, rules: demoRules, mark: demoMark, place: demoPlace, query: demoQuery, cancel: demoCancel, isolate: demoIsolate as (c: Creds, s: string, dry: boolean) => Promise<void>, fee: 0.00055 },
} as const;
export const SLIP_PCT = 0.1;

const dec = (step: number) => { if (!(step > 0)) return 8; const t = step.toString(); const m = t.match(/e-(\d+)$/); if (m) return Math.min(12, +m[1] + ((t.split("e")[0].split(".")[1] ?? "").length)); return Math.min(12, (t.split(".")[1] ?? "").length); };
const floorTo = (v: number, step: number) => (step > 0 ? Math.floor(v / step + 1e-9) * step : v);
const roundTo = (v: number, step: number, mode: "floor" | "ceil" | "round") => (step > 0 ? Math[mode](v / step - (mode === "ceil" ? 1e-9 : mode === "floor" ? -1e-9 : 0)) * step : v);
/** Escreve o número para a corretora. Só tira zeros depois da vírgula: 73700 com lote de 100 tem de sair "73700", nunca "737". */
export const fmtNum = (v: number, step: number) => { const t = v.toFixed(dec(step)); return t.includes(".") ? t.replace(/\.?0+$/, "") : t; };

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
  if (o.type === "conditional" && (Math.abs(ref - mark) / mark > 0.3 || Math.abs(ref - mark) / mark < 0.0005)) return { ok: false, reason: "price_far" };
  // stop (opcional) arredondado no sentido de MENOS risco (para perto da entrada) e risco recalculado com o valor final
  const sl = o.stopLoss ? roundTo(o.stopLoss, rules.tickSize, long ? "ceil" : "floor") : null;
  if (sl !== null && (long ? !(sl < ref) : !(sl > ref))) return { ok: false, reason: o.type === "market" ? "stop_crossed" : "stop_wrong_side" };
  if (sl !== null && (long ? !(sl < mark) : !(sl > mark))) return { ok: false, reason: "stop_crossed" };
  const tp = o.takeProfit ? roundTo(o.takeProfit, rules.tickSize, long ? "floor" : "ceil") : null;
  if (tp !== null && (long ? !(tp > ref) : !(tp < ref))) return { ok: false, reason: "target_wrong_side" };
  const qty = floorTo(o.qty, rules.qtyStep);
  if (!(qty > 0) || qty < rules.minQty) return { ok: false, reason: "below_min_qty" };
  const notional = qty * ref; if (notional < rules.minNotional) return { ok: false, reason: "below_min_notional" };
  const fee = A[ex].fee;   // sem stop, a perda para na margem, porque a posição é isolada
  const estLoss = (sl !== null ? qty * Math.abs(ref - sl) : notional / o.leverage) + notional * fee * 2 + (o.type === "market" ? notional * SLIP_PCT / 100 : 0);
  if (estLoss > limits.maxRiskUsd * 1.02) return { ok: false, reason: "risk_limit" };
  if (!o.reduceOnly) try { await A[ex].isolate(c, o.symbol, true); } catch (e) { if (e instanceof IsolatedBlocked) return { ok: false, reason: "isolated_blocked" }; throw e; }
  const price = o.type !== "market" ? roundTo(ref, rules.tickSize, "round") : null;
  return { ok: true, plan: { req: { ...o, qty, stopLoss: sl, takeProfit: tp, price }, ref, mark, rules, qty, estLoss, notional,
    fmt: { qty: fmtNum(qty, rules.qtyStep), price: price !== null ? fmtNum(price, rules.tickSize) : null, sl: sl !== null ? fmtNum(sl, rules.tickSize) : null, tp: tp !== null ? fmtNum(tp, rules.tickSize) : null } } };
}

/** Envia. Em falha de rede/tempo esgotado consulta a ordem pelo nosso ID antes de concluir (sem duplicar). */
export async function send(ex: Exchange, c: Creds, plan: Plan): Promise<OrderResult> {
  try { return await A[ex].place(c, plan.req, plan.fmt); }
  catch (e) {
    if (e instanceof IsolatedBlocked) return { status: "rejected", exchangeOrderId: null, avgPrice: null, filledQty: null, error: e.reason.slice(0, 190), protection: null };   // parou antes de enviar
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

/* ---------------- Proteção da posição aberta (como na corretora) ---------------- */
type PosRef = { symbol: string; side: "long" | "short"; size: number };
/** Define/remover TP e SL da posição inteira. Confere lado e preço atual; null remove. */
export async function setPositionTpSl(ex: Exchange, c: Creds, p: PosRef, tp: number | null, sl: number | null): Promise<{ ok: true } | { ok: false; reason: string }> {
  const [rules, mark] = await Promise.all([A[ex].rules(c, p.symbol), A[ex].mark(c, p.symbol)]); if (!rules) return { ok: false, reason: "symbol_unavailable" }; if (!mark) return { ok: false, reason: "price_unavailable" };
  const L = p.side === "long"; const t = tp != null ? roundTo(tp, rules.tickSize, "round") : null; const s = sl != null ? roundTo(sl, rules.tickSize, "round") : null;
  if (t != null && (L ? !(t > mark) : !(t < mark))) return { ok: false, reason: "target_wrong_side" };
  if (s != null && (L ? !(s < mark) : !(s > mark))) return { ok: false, reason: "stop_crossed" };
  const ft = t != null ? fmtNum(t, rules.tickSize) : null, fs = s != null ? fmtNum(s, rules.tickSize) : null;
  try { if (ex === "bybit") await bybitTpSl(c, p.symbol, ft, fs); else if (ex === "binance") await binanceTpSl(c, p.symbol, p.side, ft, fs); else await demoTpSl(c, p.symbol, ft, fs); }
  catch (e) { if (e instanceof ExchangeReject) return { ok: false, reason: e.reason.slice(0, 190) }; throw e; }
  return { ok: true };
}
/** Trailing stop: distância em preço (ex.: 500 USDT no BTC), com preço de ativação opcional. null remove. Na Binance vira % de retorno (0,1–10%). */
export async function setPositionTrailing(ex: Exchange, c: Creds, p: PosRef, dist: number | null, activation: number | null): Promise<{ ok: true } | { ok: false; reason: string }> {
  const [rules, mark] = await Promise.all([A[ex].rules(c, p.symbol), A[ex].mark(c, p.symbol)]); if (!rules) return { ok: false, reason: "symbol_unavailable" }; if (!mark) return { ok: false, reason: "price_unavailable" };
  if (dist != null && !(dist > 0 && dist < mark * 0.5)) return { ok: false, reason: "invalid_price" };
  const L = p.side === "long"; if (activation != null && (L ? !(activation > mark) : !(activation < mark))) return { ok: false, reason: "target_wrong_side" };
  const fd = dist != null ? fmtNum(Math.max(rules.tickSize, roundTo(dist, rules.tickSize, "round")), rules.tickSize) : null; const fa = activation != null ? fmtNum(roundTo(activation, rules.tickSize, "round"), rules.tickSize) : null;
  try {
    if (ex === "bybit") await bybitTrailing(c, p.symbol, fd, fa);
    else if (ex === "binance") await binanceTrailing(c, p.symbol, p.side, fmtNum(floorTo(p.size, rules.qtyStep), rules.qtyStep), dist != null ? String(Math.min(10, Math.max(0.1, Math.round((dist / mark) * 1000) / 10))) : null, fa);
    else await demoTrailing(c, p.symbol, fd, fa);
  } catch (e) { if (e instanceof ExchangeReject) return { ok: false, reason: e.reason.slice(0, 190) }; throw e; }
  return { ok: true };
}
/** Fechamento a LIMITE (reduceOnly): fica no livro até o preço chegar. */
export async function closePositionLimit(ex: Exchange, c: Creds, p: PosRef, qty: number, price: number, clientId: string): Promise<OrderResult> {
  const rules = await A[ex].rules(c, p.symbol); if (!rules) return { status: "rejected", exchangeOrderId: null, avgPrice: null, filledQty: null, error: "symbol_unavailable", protection: null };
  const q = Math.min(p.size, floorTo(qty, rules.qtyStep)); if (!(q > 0)) return { status: "rejected", exchangeOrderId: null, avgPrice: null, filledQty: null, error: "below_min_qty", protection: null };
  const fq = fmtNum(q, rules.qtyStep), fp = fmtNum(roundTo(price, rules.tickSize, "round"), rules.tickSize);
  try { return ex === "bybit" ? await bybitCloseLimit(c, p.symbol, p.side, fq, fp, clientId) : ex === "binance" ? await binanceCloseLimit(c, p.symbol, p.side, fq, fp, clientId) : await demoCloseLimit(c, p.symbol, p.side, fq, fp, clientId); }
  catch (e) { if (e instanceof ExchangeReject) return { status: "rejected", exchangeOrderId: null, avgPrice: null, filledQty: null, error: e.reason.slice(0, 190), protection: null }; throw e; }
}

type Res = { ok: true } | { ok: false; reason: string };
const guard = async (f: () => Promise<void>): Promise<Res> => { try { await f(); return { ok: true }; } catch (e) { if (e instanceof ExchangeReject) return { ok: false, reason: e.reason.slice(0, 190) }; throw e; } };
/** Muda a alavancagem do contrato com posição aberta (limitada ao máximo da conexão e do contrato). */
export async function setPositionLeverage(ex: Exchange, c: Creds, p: PosRef, lev: number, maxLev: number): Promise<Res> {
  const rules = await A[ex].rules(c, p.symbol); if (!rules) return { ok: false, reason: "symbol_unavailable" };
  if (!(Number.isInteger(lev) && lev >= 1 && lev <= Math.min(maxLev, rules.maxLeverage))) return { ok: false, reason: "leverage_limit" };
  return guard(() => (ex === "bybit" ? bybitLeverage(c, p.symbol, lev) : ex === "binance" ? binanceLeverage(c, p.symbol, lev) : demoLeverage(c, p.symbol, lev)));
}
/** Adiciona (+) ou retira (−) margem de posição em margem ISOLADA. */
export async function adjustPositionMargin(ex: Exchange, c: Creds, p: PosRef & { marginMode?: string | null }, amount: number): Promise<Res> {
  if (ex === "demo" || p.marginMode !== "isolated") return { ok: false, reason: "not_isolated" };
  if (!(Math.abs(amount) >= 0.01 && Math.abs(amount) <= 1_000_000)) return { ok: false, reason: "invalid_price" };
  const v = (Math.round(amount * 100) / 100).toFixed(2);
  return guard(() => (ex === "bybit" ? bybitMargin(c, p.symbol, v) : binanceMargin(c, p.symbol, v)));
}
/** TP/SL PARCIAL: ordem condicional reduce-only (a mercado no gatilho) para uma parte da posição. */
export async function partialProtect(ex: Exchange, c: Creds, p: PosRef & { leverage?: number | null }, kind: "tp" | "sl", trigger: number, qty: number, clientId: string): Promise<OrderResult> {
  const [rules, mark] = await Promise.all([A[ex].rules(c, p.symbol), A[ex].mark(c, p.symbol)]);
  const fail = (e: string): OrderResult => ({ status: "rejected", exchangeOrderId: null, avgPrice: null, filledQty: null, error: e, protection: null });
  if (!rules) return fail("symbol_unavailable"); if (!mark) return fail("price_unavailable");
  const L = p.side === "long"; const t = roundTo(trigger, rules.tickSize, "round");
  if (kind === "tp" ? (L ? !(t > mark) : !(t < mark)) : (L ? !(t < mark) : !(t > mark))) return fail(kind === "tp" ? "target_wrong_side" : "stop_crossed");
  const q = Math.min(p.size, floorTo(qty, rules.qtyStep)); if (!(q >= rules.minQty)) return fail("below_min_qty");
  const req: OrderReq = { symbol: p.symbol, side: L ? "short" : "long", type: "conditional", qty: q, price: t, reduceOnly: true, stopLoss: null, takeProfit: null, leverage: Math.max(1, Math.round(p.leverage ?? 1)), clientId };
  try { return await A[ex].place(c, req, { qty: fmtNum(q, rules.qtyStep), price: fmtNum(t, rules.tickSize), sl: null, tp: null }); }
  catch (e) { if (e instanceof ExchangeReject) return fail(e.reason.slice(0, 190)); throw e; }
}
