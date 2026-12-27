import { createHmac } from "node:crypto";
import { BrokerError, ExchangeReject, IsolatedBlocked, iso, num, type OrderReq, type OrderResult, type OrderStatus, type SymbolRules, type AccountSnapshot, type Balance, type ClosedPnl, type Creds, type OpenOrder, type Permissions, type Position, type Trade } from "./types";

/** Bybit API v5. Assinatura: HMAC-SHA256(timestamp + apiKey + recvWindow + query|corpo JSON). Conta real ou testnet conforme a conexão. */
const base = (c?: Creds) => (c?.env === "testnet" ? process.env.BYBIT_TESTNET_URL || "https://api-testnet.bybit.com" : process.env.BYBIT_BASE_URL || "https://api.bybit.com").replace(/\/$/, "");
const RECV = "10000";
type BybitRes = { retCode?: number; retMsg?: string; result?: Record<string, unknown> };
async function raw(c: Creds, method: "GET" | "POST", path: string, params: Record<string, string> = {}, body?: Record<string, unknown>): Promise<BybitRes> {
  const qs = new URLSearchParams(params).toString(); const ts = String(Date.now()); const payload = method === "POST" ? JSON.stringify(body ?? {}) : qs;
  const sign = createHmac("sha256", c.apiSecret).update(ts + c.apiKey + RECV + payload).digest("hex");
  let res: Response;
  try { res = await fetch(`${base(c)}${path}${qs ? `?${qs}` : ""}`, { method, body: method === "POST" ? payload : undefined, headers: { "X-BAPI-API-KEY": c.apiKey, "X-BAPI-TIMESTAMP": ts, "X-BAPI-RECV-WINDOW": RECV, "X-BAPI-SIGN": sign, ...(method === "POST" ? { "content-type": "application/json" } : {}) }, cache: "no-store", signal: AbortSignal.timeout(10_000) }); }
  catch { throw new BrokerError("unavailable"); }
  if (res.status === 403) throw new BrokerError("ip_not_allowed");
  if (res.status === 429) throw new BrokerError("rate_limited");
  const j = (await res.json().catch(() => null)) as BybitRes | null;
  if (!j || typeof j.retCode !== "number") throw new BrokerError(res.ok ? "invalid_response" : "unavailable");
  if ([10003, 10004, 33004].includes(j.retCode)) throw new BrokerError("invalid_key");               // chave inválida / assinatura / expirada
  if (j.retCode === 10010) throw new BrokerError("ip_not_allowed");
  if (j.retCode === 10005) throw new BrokerError("permission_denied");
  if (j.retCode === 10006 || j.retCode === 10018) throw new BrokerError("rate_limited");
  return j;
}
async function get(c: Creds, path: string, params: Record<string, string> = {}): Promise<Record<string, unknown>> {
  const j = await raw(c, "GET", path, params); if (j.retCode === 0) return j.result ?? {};
  throw new BrokerError("unavailable", `bybit_${j.retCode}`);
}
const list = (r: Record<string, unknown>) => (Array.isArray(r.list) ? (r.list as Record<string, unknown>[]) : []);

export async function bybitPermissions(c: Creds): Promise<Permissions> {
  const r = await get(c, "/v5/user/query-api");
  const p = (r.permissions ?? {}) as Record<string, string[]>; const has = (k: string) => Array.isArray(p[k]) && p[k].length > 0;
  const wallet = Array.isArray(p.Wallet) ? p.Wallet : [];
  const ips = Array.isArray(r.ips) ? (r.ips as string[]) : [];
  return { read: true, spotTrade: r.readOnly === 0 && has("Spot"), futuresTrade: r.readOnly === 0 && (has("ContractTrade") || has("Derivatives")),
    withdraw: wallet.some((w) => /withdraw/i.test(w)), ipRestricted: ips.length > 0 && !ips.includes("*"), expiresAt: typeof r.expiredAt === "string" && r.expiredAt ? r.expiredAt : null };
}

const closedOf = (x: Record<string, unknown>): ClosedPnl => ({ symbol: String(x.symbol), side: x.side === "Sell" ? "long" : "short", qty: num(x.closedSize) ?? num(x.qty) ?? 0, entry: num(x.avgEntryPrice), exit: num(x.avgExitPrice), pnl: num(x.closedPnl) ?? 0, time: iso(x.updatedTime ?? x.createdTime), market: "Futuros USDT" });
/** Só leitura: trades fechados dos últimos `days` dias. A Bybit aceita 7 dias por consulta, então junta várias janelas, até 3 páginas em cada. */
export async function bybitClosed(c: Creds, days: number): Promise<{ rows: ClosedPnl[]; partial: boolean }> {
  const now = Date.now(), W = 7 * 864e5, from = now - days * 864e5; let partial = false; const wins: [number, number][] = []; for (let e = now; e > from; e -= W) wins.push([Math.max(from, e - W + 1), e]);
  const one = async ([a, b]: [number, number]) => { const out: ClosedPnl[] = []; let cursor = ""; for (let i = 0; i < 3; i++) { const r = await get(c, "/v5/position/closed-pnl", { category: "linear", startTime: String(a), endTime: String(b), limit: "100", ...(cursor ? { cursor } : {}) }), l = list(r); out.push(...l.map(closedOf)); cursor = typeof r.nextPageCursor === "string" ? r.nextPageCursor : ""; if (!cursor || l.length < 100) return out; } partial = true; return out; };
  const rows: ClosedPnl[] = []; for (let i = 0; i < wins.length; i += 4) rows.push(...(await Promise.all(wins.slice(i, i + 4).map(one))).flat()); return { rows, partial };
}
export async function bybitSnapshot(c: Creds, perms: Permissions): Promise<AccountSnapshot> {
  const errors: AccountSnapshot["errors"] = []; const take = async <T>(section: string, f: () => Promise<T>, fb: T): Promise<T> => { try { return await f(); } catch (e) { errors.push({ section, code: e instanceof BrokerError ? e.code : "unavailable" }); return fb; } };
  const since = String(Date.now() - 7 * 86_400_000);
  const [wallet, positions, orders, execLinear, execSpot, closed, info] = await Promise.all([
    take("balances", () => get(c, "/v5/account/wallet-balance", { accountType: "UNIFIED" }), null as Record<string, unknown> | null),
    take("positions", async () => list(await get(c, "/v5/position/list", { category: "linear", settleCoin: "USDT", limit: "200" })), []),
    take("orders", async () => list(await get(c, "/v5/order/realtime", { category: "linear", settleCoin: "USDT", limit: "50" })), []),
    take("trades", async () => list(await get(c, "/v5/execution/list", { category: "linear", limit: "50" })), []),
    take("trades", async () => list(await get(c, "/v5/execution/list", { category: "spot", limit: "50" })), []),
    take("closed_pnl", async () => list(await get(c, "/v5/position/closed-pnl", { category: "linear", startTime: since, limit: "100" })), []),
    get(c, "/v5/account/info", {}).catch(() => null) as Promise<Record<string, unknown> | null>,
  ]);
  // modo de margem da conta unificada: ISOLATED_MARGIN = isolada; REGULAR/PORTFOLIO = cruzada (posição antiga com tradeMode 1 também é isolada)
  const acctMode = info?.marginMode === "ISOLATED_MARGIN" ? "isolated" : info?.marginMode ? "cross" : null;
  const acct = wallet ? list(wallet)[0] : undefined;
  const balances: Balance[] = acct && Array.isArray(acct.coin) ? (acct.coin as Record<string, unknown>[]).map((x) => ({ asset: String(x.coin), total: num(x.walletBalance) ?? 0, free: num(x.availableToWithdraw) ?? num(x.walletBalance) ?? 0, usdValue: num(x.usdValue), account: "Unificada" }))
    .filter((b) => b.total !== 0).sort((a, b) => (b.usdValue ?? 0) - (a.usdValue ?? 0)) : [];
  const pos: Position[] = positions.filter((p) => (num(p.size) ?? 0) > 0).map((p) => {
    const entry = num(p.avgPrice) ?? 0, mark = num(p.markPrice), size = num(p.size) ?? 0, pnl = num(p.unrealisedPnl), lev = num(p.leverage);
    const margin = num(p.positionIM) || (entry && size && lev ? (entry * size) / lev : null);
    const marginMode = Number(p.tradeMode) === 1 ? "isolated" as const : acctMode;
    return { marginMode, margin, symbol: String(p.symbol), side: p.side === "Sell" ? "short" : "long", size, entry, mark, pnl, pnlPct: pnl !== null && margin ? (pnl / margin) * 100 : null, leverage: lev, liq: num(p.liqPrice) || null, tp: num(p.takeProfit) || null, sl: num(p.stopLoss) || null, trail: num(p.trailingStop) || null, value: num(p.positionValue), market: "Futuros USDT" };
  });
  const ord: OpenOrder[] = orders.map((o) => ({ id: String(o.orderId), symbol: String(o.symbol), side: o.side === "Sell" ? "sell" : "buy", type: String(o.orderType ?? ""), price: num(o.price) || num(o.triggerPrice), qty: num(o.qty) ?? 0, filled: num(o.cumExecQty) ?? 0, reduceOnly: o.reduceOnly === true, createdAt: iso(o.createdTime), market: "Futuros USDT" }));
  const tr = (rows: Record<string, unknown>[], market: string): Trade[] => rows.map((t) => ({ id: String(t.execId), symbol: String(t.symbol), side: t.side === "Sell" ? "sell" : "buy", price: num(t.execPrice) ?? 0, qty: num(t.execQty) ?? 0, fee: num(t.execFee), feeAsset: typeof t.feeCurrency === "string" ? t.feeCurrency : null, time: iso(t.execTime), market }));
  const cp: ClosedPnl[] = closed.map(closedOf);
  return { exchange: "bybit", fetchedAt: new Date().toISOString(), permissions: perms,
    equityUsd: acct ? num(acct.totalEquity) : null, availableUsd: freeUsdt(acct, acctMode), unrealizedPnlUsd: acct ? num(acct.totalPerpUPL) : pos.reduce((a, p) => a + (p.pnl ?? 0), 0),
    realizedPnl7dUsd: errors.some((e) => e.section === "closed_pnl") ? null : cp.reduce((a, x) => a + x.pnl, 0), realizedAllUsd: allTime(acct?.coin),
    balances, positions: pos, openOrders: ord, trades: [...tr(execLinear, "Futuros USDT"), ...tr(execSpot, "Spot")].sort((a, b) => b.time.localeCompare(a.time)).slice(0, 60), closedPnl: cp.sort((a, b) => b.time.localeCompare(a.time)), errors, isolated: acctMode === "isolated" };
}

// ------------------------------------------------------------------ negociação (futuros lineares USDT, modo de posição única)
const pub = async (c: Creds, path: string, params: Record<string, string>) => {
  let r: Response; try { r = await fetch(`${base(c)}${path}?${new URLSearchParams(params)}`, { cache: "no-store", signal: AbortSignal.timeout(8_000) }); } catch { throw new BrokerError("unavailable"); }
  const j = (await r.json().catch(() => null)) as BybitRes | null; if (!j || j.retCode !== 0) throw new BrokerError("unavailable"); return j.result ?? {};
};
export async function bybitRules(c: Creds, symbol: string): Promise<SymbolRules | null> {
  const x = list(await pub(c, "/v5/market/instruments-info", { category: "linear", symbol }))[0]; if (!x || x.status !== "Trading") return null;
  const lot = (x.lotSizeFilter ?? {}) as Record<string, unknown>, pf = (x.priceFilter ?? {}) as Record<string, unknown>, lf = (x.leverageFilter ?? {}) as Record<string, unknown>;
  return { qtyStep: num(lot.qtyStep) ?? 0, minQty: num(lot.minOrderQty) ?? 0, minNotional: num(lot.minNotionalValue) ?? 0, tickSize: num(pf.tickSize) ?? 0, maxLeverage: num(lf.maxLeverage) ?? 1 };
}
export async function bybitMark(c: Creds, symbol: string): Promise<number | null> {
  const x = list(await pub(c, "/v5/market/tickers", { category: "linear", symbol }))[0]; return x ? num(x.markPrice) ?? num(x.lastPrice) : null;
}
const BLOCK = "Sua conta está em margem cruzada e tem posição ou ordem aberta. O TRADEON só opera em margem isolada: feche ou cancele o que está aberto, ou mude para isolada na corretora, e tente de novo.";
/** Garante margem ISOLADA antes de abrir. Na conta unificada da Bybit o modo vale para a conta inteira, por isso só muda se não houver nada aberto.
 *  dry = só confere se dá, sem mudar. Se a corretora não responder, o erro sobe e nada é enviado. */
export async function bybitIsolate(c: Creds, dry = false): Promise<void> {
  const isolated = async () => (await get(c, "/v5/account/info")).marginMode === "ISOLATED_MARGIN";
  if (await isolated()) return;
  const [a, b, d, e, f] = await Promise.all([get(c, "/v5/position/list", { category: "linear", settleCoin: "USDT", limit: "200" }), get(c, "/v5/position/list", { category: "linear", settleCoin: "USDC", limit: "200" }), get(c, "/v5/position/list", { category: "inverse", limit: "200" }),
    get(c, "/v5/order/realtime", { category: "linear", settleCoin: "USDT", limit: "50" }), get(c, "/v5/order/realtime", { category: "linear", settleCoin: "USDC", limit: "50" })]);
  if ([a, b, d].some((r) => list(r).some((p) => (num(p.size) ?? 0) > 0)) || list(e).length || list(f).length) throw new IsolatedBlocked(BLOCK);
  if (dry) return;
  const r = await raw(c, "POST", "/v5/account/set-margin-mode", {}, { setMarginMode: "ISOLATED_MARGIN" });
  if (await isolated()) return;
  const why = (r.result?.reasons as { reasonMsg?: string }[] | undefined)?.[0]?.reasonMsg ?? r.retMsg ?? "";
  throw new IsolatedBlocked(`A Bybit não aceitou passar sua conta para margem isolada${why ? ` (${why.slice(0, 80)})` : ""}. Nada foi enviado.`);
}
const STATUS: Record<string, OrderStatus> = { New: "accepted", Untriggered: "accepted", PartiallyFilled: "partially_filled", Filled: "filled", Cancelled: "cancelled", PartiallyFilledCanceled: "filled", Deactivated: "cancelled", Rejected: "rejected" };
/** Situação da ordem pelo nosso ID (orderLinkId): abertas e, se já saiu delas, histórico. null = a corretora não conhece a ordem. */
export async function bybitQuery(c: Creds, symbol: string, clientId: string): Promise<OrderResult | null> {
  for (const path of ["/v5/order/realtime", "/v5/order/history"]) {
    const o = list(await get(c, path, { category: "linear", symbol, orderLinkId: clientId }))[0];
    if (o) return { status: STATUS[String(o.orderStatus)] ?? "unknown", exchangeOrderId: String(o.orderId), avgPrice: num(o.avgPrice) || null, filledQty: num(o.cumExecQty), error: o.orderStatus === "Rejected" ? String(o.rejectReason ?? "rejeitada") : null, protection: num(o.stopLoss) ? "attached" : null };
  }
  return null;
}
export async function bybitPlace(c: Creds, o: OrderReq, fmt: { qty: string; price: string | null; sl: string | null; tp: string | null }): Promise<OrderResult> {
  if (!o.reduceOnly) await bybitIsolate(c);
  const lev = await raw(c, "POST", "/v5/position/set-leverage", {}, { category: "linear", symbol: o.symbol, buyLeverage: String(o.leverage), sellLeverage: String(o.leverage) });
  if (lev.retCode !== 0 && lev.retCode !== 110043) throw new ExchangeReject(`alavancagem: ${lev.retMsg ?? lev.retCode}`);   // 110043 = já está nessa alavancagem
  const body: Record<string, unknown> = { category: "linear", symbol: o.symbol, side: o.side === "long" ? "Buy" : "Sell", orderType: o.type === "limit" ? "Limit" : "Market", qty: fmt.qty,
    timeInForce: o.type === "limit" ? "GTC" : "IOC", positionIdx: 0, orderLinkId: o.clientId, tpslMode: "Full" };
  if (o.type === "conditional" && fmt.price) {   // gatilho: sobe acima (1) ou cai abaixo (2) do preço atual
    const mk = await bybitMark(c, o.symbol); body.triggerPrice = fmt.price; body.triggerBy = "MarkPrice"; body.triggerDirection = mk != null && +fmt.price > mk ? 1 : 2; delete body.tpslMode;
    if (o.reduceOnly) { body.reduceOnly = true; body.closeOnTrigger = true; }
  }
  if (fmt.sl) { body.stopLoss = fmt.sl; body.slTriggerBy = "MarkPrice"; body.slOrderType = "Market"; }
  if (fmt.price && o.type === "limit") body.price = fmt.price; if (fmt.tp) { body.takeProfit = fmt.tp; body.tpTriggerBy = "MarkPrice"; body.tpOrderType = "Market"; }
  const r = await raw(c, "POST", "/v5/order/create", {}, body);
  if (r.retCode !== 0) throw new ExchangeReject(r.retCode === 10001 && /position idx/i.test(r.retMsg ?? "") ? "conta em modo hedge — mude para modo de posição única" : `${r.retMsg ?? "recusada"} (${r.retCode})`);
  const q = await bybitQuery(c, o.symbol, o.clientId).catch(() => null);
  return q ?? { status: "accepted", exchangeOrderId: String((r.result ?? {}).orderId ?? ""), avgPrice: null, filledQty: null, error: null, protection: fmt.sl || fmt.tp ? "attached" : null };
}
export async function bybitCancel(c: Creds, symbol: string, clientId: string): Promise<void> {
  const r = await raw(c, "POST", "/v5/order/cancel", {}, { category: "linear", symbol, orderLinkId: clientId });
  if (r.retCode !== 0 && r.retCode !== 110001) throw new ExchangeReject(`${r.retMsg ?? "cancelamento recusado"} (${r.retCode})`);   // 110001 = já não existe
}
/** Fecha (total ou parcial) uma posição com ordem a mercado reduceOnly — nunca abre nem aumenta posição. */
export async function bybitClose(c: Creds, symbol: string, posSide: "long" | "short", qty: string, clientId: string): Promise<OrderResult> {
  const r = await raw(c, "POST", "/v5/order/create", {}, { category: "linear", symbol, side: posSide === "long" ? "Sell" : "Buy", orderType: "Market", qty, reduceOnly: true, closeOnTrigger: false, positionIdx: 0, timeInForce: "IOC", orderLinkId: clientId });
  if (r.retCode !== 0) throw new ExchangeReject(`${r.retMsg ?? "recusada"} (${r.retCode})`);
  const q = await bybitQuery(c, symbol, clientId).catch(() => null);
  return q ?? { status: "accepted", exchangeOrderId: String((r.result ?? {}).orderId ?? ""), avgPrice: null, filledQty: null, error: null, protection: null };
}
/** Cancela uma ordem aberta pelo ID da corretora (inclui ordens criadas fora do TRADEON). */
export async function bybitCancelById(c: Creds, symbol: string, orderId: string): Promise<void> {
  const r = await raw(c, "POST", "/v5/order/cancel", {}, { category: "linear", symbol, orderId });
  if (r.retCode !== 0 && r.retCode !== 110001) throw new ExchangeReject(`${r.retMsg ?? "cancelamento recusado"} (${r.retCode})`);
}

/* ---------- Operações para robôs (grid, DCA, combo) ---------- */
import type { BotEx, BotOpenOrder, BotPosition } from "./bots";
export const bybitBot = (c: Creds): BotEx => ({
  isolate: (_symbol, dry) => bybitIsolate(c, dry),
  async setLeverage(symbol, lev) { const r = await raw(c, "POST", "/v5/position/set-leverage", {}, { category: "linear", symbol, buyLeverage: String(lev), sellLeverage: String(lev) }); if (r.retCode !== 0 && r.retCode !== 110043) throw new ExchangeReject(`alavancagem: ${r.retMsg ?? r.retCode}`); },
  async order(o) {
    const body: Record<string, unknown> = { category: "linear", symbol: o.symbol, side: o.side === "buy" ? "Buy" : "Sell", orderType: o.type === "market" ? "Market" : "Limit", qty: o.qty, positionIdx: 0, orderLinkId: o.clientId, timeInForce: o.type === "market" ? "IOC" : "GTC", reduceOnly: o.reduceOnly };
    if (o.price) body.price = o.price;
    const r = await raw(c, "POST", "/v5/order/create", {}, body); if (r.retCode !== 0) throw new ExchangeReject(`${r.retMsg ?? "recusada"} (${r.retCode})`);
    return String((r.result ?? {}).orderId ?? "");
  },
  async cancel(symbol, clientId) { const r = await raw(c, "POST", "/v5/order/cancel", {}, { category: "linear", symbol, orderLinkId: clientId }); if (r.retCode !== 0 && r.retCode !== 110001) throw new ExchangeReject(`${r.retMsg ?? "cancelamento recusado"} (${r.retCode})`); },
  async open(symbol) {
    const out: BotOpenOrder[] = []; let cursor = "";
    for (let i = 0; i < 5; i++) { const r = await get(c, "/v5/order/realtime", { category: "linear", symbol, limit: "50", ...(cursor ? { cursor } : {}) });
      for (const o of list(r)) out.push({ clientId: String(o.orderLinkId ?? ""), side: o.side === "Buy" ? "buy" : "sell", price: num(o.price), qty: num(o.qty) ?? 0, filled: num(o.cumExecQty) ?? 0, reduceOnly: !!o.reduceOnly });
      cursor = String(r.nextPageCursor ?? ""); if (!cursor) break; }
    return out;
  },
  async status(symbol, clientId) { const q = await bybitQuery(c, symbol, clientId); return q ? { status: q.status, filled: q.filledQty ?? 0, avg: q.avgPrice } : null; },
  async position(symbol): Promise<BotPosition | null> {
    const p = list(await get(c, "/v5/position/list", { category: "linear", symbol }))[0]; const size = num(p?.size) ?? 0;
    return p && size > 0 ? { side: p.side === "Sell" ? "short" : "long", size, avg: num(p.avgPrice) ?? 0, upnl: num(p.unrealisedPnl) ?? 0, liq: num(p.liqPrice) } : null;
  },
  async setStop(symbol, _side, price) {
    const r = await raw(c, "POST", "/v5/position/trading-stop", {}, { category: "linear", symbol, stopLoss: price ?? "0", slTriggerBy: "MarkPrice", tpslMode: "Full", slOrderType: "Market", positionIdx: 0 });
    if (r.retCode !== 0 && r.retCode !== 34040) throw new ExchangeReject(`stop: ${r.retMsg ?? r.retCode}`);   // 34040 = não mudou
  },
  mark: (symbol) => bybitMark(c, symbol), rules: (symbol) => bybitRules(c, symbol),
  async fills(symbol, since) {
    const r = await get(c, "/v5/execution/list", { category: "linear", symbol, startTime: String(since), limit: "100" });
    return list(r).filter((x) => x.execType === undefined || x.execType === "Trade").map((x) => ({ id: String(x.execId), clientId: String(x.orderLinkId ?? ""), side: x.side === "Sell" ? "sell" as const : "buy" as const, price: num(x.execPrice) ?? 0, qty: num(x.execQty) ?? 0, fee: num(x.execFee) ?? 0, time: Number(x.execTime) || 0 }));
  },
});

/* ---------- Proteção da posição (TP/SL, trailing) e fechamento a limite ---------- */
const tsOk = (r: { retCode?: number }) => r.retCode === 0 || r.retCode === 34040;   // 34040 = nada mudou
export async function bybitTpSl(c: Creds, symbol: string, tp: string | null, sl: string | null): Promise<void> {
  const r = await raw(c, "POST", "/v5/position/trading-stop", {}, { category: "linear", symbol, positionIdx: 0, tpslMode: "Full", takeProfit: tp ?? "0", stopLoss: sl ?? "0",
    tpTriggerBy: "MarkPrice", slTriggerBy: "MarkPrice", tpOrderType: "Market", slOrderType: "Market" });
  if (!tsOk(r)) throw new ExchangeReject(`${r.retMsg ?? "TP/SL recusado"} (${r.retCode})`);
}
export async function bybitTrailing(c: Creds, symbol: string, dist: string | null, activation: string | null): Promise<void> {
  const body: Record<string, unknown> = { category: "linear", symbol, positionIdx: 0, tpslMode: "Full", trailingStop: dist ?? "0" }; if (activation && dist) body.activePrice = activation;
  const r = await raw(c, "POST", "/v5/position/trading-stop", {}, body); if (!tsOk(r)) throw new ExchangeReject(`${r.retMsg ?? "trailing recusado"} (${r.retCode})`);
}
export async function bybitCloseLimit(c: Creds, symbol: string, posSide: "long" | "short", qty: string, price: string, clientId: string): Promise<OrderResult> {
  const r = await raw(c, "POST", "/v5/order/create", {}, { category: "linear", symbol, side: posSide === "long" ? "Sell" : "Buy", orderType: "Limit", qty, price, reduceOnly: true, positionIdx: 0, timeInForce: "GTC", orderLinkId: clientId });
  if (r.retCode !== 0) throw new ExchangeReject(`${r.retMsg ?? "recusada"} (${r.retCode})`);
  return (await bybitQuery(c, symbol, clientId).catch(() => null)) ?? { status: "accepted", exchangeOrderId: String((r.result ?? {}).orderId ?? ""), avgPrice: null, filledQty: null, error: null, protection: null };
}

/* ---------- Alavancagem e margem de posição aberta ---------- */
export async function bybitLeverage(c: Creds, symbol: string, lev: number): Promise<void> {
  const r = await raw(c, "POST", "/v5/position/set-leverage", {}, { category: "linear", symbol, buyLeverage: String(lev), sellLeverage: String(lev) });
  if (r.retCode !== 0 && r.retCode !== 110043) throw new ExchangeReject(`${r.retMsg ?? "alavancagem recusada"} (${r.retCode})`);
}
/** Margem isolada: valor positivo adiciona, negativo retira. */
export async function bybitMargin(c: Creds, symbol: string, amount: string): Promise<void> {
  const r = await raw(c, "POST", "/v5/position/add-margin", {}, { category: "linear", symbol, margin: amount, positionIdx: 0 });
  if (r.retCode !== 0) throw new ExchangeReject(`${r.retMsg ?? "margem recusada"} (${r.retCode})`);
}
/** Acumulado da conta inteira, como a Bybit informa por moeda. Só USDT e USDC, que valem dólar; sem nenhuma das duas, não há número. */
export function allTime(coins: unknown): number | null {
  const v = (Array.isArray(coins) ? (coins as Record<string, unknown>[]) : []).filter((x) => x.coin === "USDT" || x.coin === "USDC").map((x) => num(x.cumRealisedPnl)).filter((x): x is number => x !== null); return v.length ? v.reduce((a, x) => a + x, 0) : null;
}
/** Saldo livre para contratos. Na margem isolada os campos da conta inteira não valem (documentação da Bybit): é o USDT menos a margem de posições e ordens, o travado no spot e o bônus. */
export function freeUsdt(acct: Record<string, unknown> | undefined, mode: "isolated" | "cross" | null): number | null {
  if (!acct) return null; const geral = num(acct.totalAvailableBalance); if (mode !== "isolated" && geral !== null) return geral; if (!Array.isArray(acct.coin)) return null;
  const c = (acct.coin as Record<string, unknown>[]).find((x) => x.coin === "USDT"); if (!c) return 0; const w = num(c.walletBalance), p = num(c.totalPositionIM), o = num(c.totalOrderIM); if (w === null || p === null || o === null) return null;
  return Math.max(0, w - p - o - (num(c.locked) ?? 0) - (num(c.bonus) ?? 0));
}
