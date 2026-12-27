import { createHmac } from "node:crypto";
import { BrokerError, ExchangeReject, IsolatedBlocked, iso, num, type OrderReq, type OrderResult, type OrderStatus, type SymbolRules, type AccountSnapshot, type Balance, type ClosedPnl, type Creds, type OpenOrder, type Permissions, type Position, type Trade } from "./types";

/** Binance: spot (api) e futuros USDT-M (fapi). Assinatura HMAC-SHA256 da query com timestamp. Testnet: só futuros (testnet.binancefuture.com). */
const spotBase = () => (process.env.BINANCE_BASE_URL || "https://api.binance.com").replace(/\/$/, "");
const futBase = (c?: Creds) => (c?.env === "testnet" ? process.env.BINANCE_FAPI_TESTNET_URL || "https://testnet.binancefuture.com" : process.env.BINANCE_FAPI_BASE_URL || "https://fapi.binance.com").replace(/\/$/, "");
type BnErr = { code?: number; msg?: string };
async function call(c: Creds, method: "GET" | "POST" | "DELETE", baseUrl: string, path: string, params: Record<string, string> = {}, signed = true): Promise<{ ok: boolean; status: number; j: unknown }> {
  const q = new URLSearchParams({ ...params, ...(signed ? { recvWindow: "10000", timestamp: String(Date.now()) } : {}) });
  if (signed) q.set("signature", createHmac("sha256", c.apiSecret).update(q.toString()).digest("hex"));
  let res: Response;
  try { res = await fetch(`${baseUrl}${path}?${q}`, { method, headers: signed ? { "X-MBX-APIKEY": c.apiKey } : {}, cache: "no-store", signal: AbortSignal.timeout(10_000) }); }
  catch { throw new BrokerError("unavailable"); }
  const j = (await res.json().catch(() => null)) as BnErr | unknown[] | null;
  const code = j && !Array.isArray(j) ? (j as BnErr).code : undefined;
  if (res.status === 429 || res.status === 418) throw new BrokerError("rate_limited");
  if (code === -2015 || code === -2014 || code === -1022 || code === -2008) throw new BrokerError(code === -2015 ? "permission_denied" : "invalid_key");   // -2015: chave/IP/permissão
  if (res.status === 451 || res.status === 403) throw new BrokerError("ip_not_allowed");
  return { ok: res.ok && j !== null, status: res.status, j };
}
async function get(c: Creds, baseUrl: string, path: string, params: Record<string, string> = {}, signed = true): Promise<unknown> {
  const r = await call(c, "GET", baseUrl, path, params, signed); if (r.ok) return r.j;
  throw new BrokerError("unavailable", `binance_${(r.j as BnErr | null)?.code ?? r.status}`);
}
export async function binancePermissions(c: Creds): Promise<Permissions> {
  if (c.env === "testnet") { await get(c, futBase(c), "/fapi/v2/account"); return { read: true, spotTrade: false, futuresTrade: true, withdraw: false, ipRestricted: false, expiresAt: null }; }   // testnet não tem saque nem /sapi
  const r = (await get(c, spotBase(), "/sapi/v1/account/apiRestrictions")) as Record<string, unknown>;
  return { read: r.enableReading !== false, spotTrade: r.enableSpotAndMarginTrading === true, futuresTrade: r.enableFutures === true, withdraw: r.enableWithdrawals === true,
    ipRestricted: r.ipRestrict === true, expiresAt: num(r.tradingAuthorityExpirationTime) ? iso(r.tradingAuthorityExpirationTime) : null };
}
/** A Binance informa só o resultado de cada fechamento: sem lado, sem preços e sem as taxas. */
const closedOf = (x: Record<string, unknown>): ClosedPnl => ({ symbol: String(x.symbol), side: "long", qty: 0, entry: null, exit: null, pnl: num(x.income) ?? 0, time: iso(x.time), market: "Futuros USDT-M" });
/** Só leitura: resultados realizados dos últimos `days` dias (a API guarda cerca de 3 meses), em até 4 páginas de 1.000. */
export async function binanceClosed(c: Creds, days: number): Promise<{ rows: ClosedPnl[]; partial: boolean }> {
  const rows: ClosedPnl[] = []; let from = Date.now() - days * 864e5;
  for (let i = 0; i < 4; i++) { const l = (await get(c, futBase(c), "/fapi/v1/income", { incomeType: "REALIZED_PNL", startTime: String(from), limit: "1000" })) as Record<string, unknown>[]; rows.push(...l.map(closedOf)); if (l.length < 1000) return { rows, partial: false }; from = Number(l[l.length - 1].time) + 1; }
  return { rows, partial: true };
}
export async function binanceSnapshot(c: Creds, perms: Permissions): Promise<AccountSnapshot> {
  const errors: AccountSnapshot["errors"] = []; const take = async <T>(section: string, f: () => Promise<T>, fb: T): Promise<T> => { try { return await f(); } catch (e) { errors.push({ section, code: e instanceof BrokerError ? e.code : "unavailable" }); return fb; } };
  const since = String(Date.now() - 7 * 86_400_000);
  const [spot, prices, fAcct, fPos, fOrders, income] = await Promise.all([
    take("balances", async () => c.env === "testnet" ? null : (await get(c, spotBase(), "/api/v3/account", { omitZeroBalances: "true" })) as Record<string, unknown>, null as Record<string, unknown> | null),
    take("prices", async () => (await get(c, spotBase(), "/api/v3/ticker/price", {}, false)) as { symbol: string; price: string }[], [] as { symbol: string; price: string }[]),
    take("futures", async () => (await get(c, futBase(c), "/fapi/v2/account")) as Record<string, unknown>, null as Record<string, unknown> | null),
    take("positions", async () => (await get(c, futBase(c), "/fapi/v2/positionRisk")) as Record<string, unknown>[], [] as Record<string, unknown>[]),
    take("orders", async () => (await get(c, futBase(c), "/fapi/v1/openOrders")) as Record<string, unknown>[], [] as Record<string, unknown>[]),
    take("closed_pnl", async () => (await get(c, futBase(c), "/fapi/v1/income", { incomeType: "REALIZED_PNL", startTime: since, limit: "200" })) as Record<string, unknown>[], [] as Record<string, unknown>[]),
  ]);
  const px = new Map(prices.map((p) => [p.symbol, Number(p.price)]));
  const usd = (asset: string, qty: number) => (["USDT", "USDC", "FDUSD", "BUSD", "USD"].includes(asset) ? qty : px.get(`${asset}USDT`) ? qty * px.get(`${asset}USDT`)! : null);
  const balances: Balance[] = [];
  for (const b of (spot?.balances as Record<string, unknown>[] | undefined) ?? []) { const free = num(b.free) ?? 0, locked = num(b.locked) ?? 0; if (free + locked > 0) balances.push({ asset: String(b.asset), total: free + locked, free, usdValue: usd(String(b.asset), free + locked), account: "Spot" }); }
  for (const a of (fAcct?.assets as Record<string, unknown>[] | undefined) ?? []) { const w = num(a.walletBalance) ?? 0; if (w !== 0) balances.push({ asset: String(a.asset), total: w, free: num(a.availableBalance) ?? 0, usdValue: usd(String(a.asset), w), account: "Futuros USDT-M" }); }
  balances.sort((a, b) => (b.usdValue ?? 0) - (a.usdValue ?? 0));
  const pos: Position[] = fPos.filter((p) => (num(p.positionAmt) ?? 0) !== 0).map((p) => {
    const amt = num(p.positionAmt) ?? 0, entry = num(p.entryPrice) ?? 0, pnl = num(p.unRealizedProfit), lev = num(p.leverage); const size = Math.abs(amt);
    const iso = String(p.marginType ?? "").toLowerCase() === "isolated"; const margin = iso ? num(p.isolatedMargin) ?? num(p.isolatedWallet) : entry && lev ? (entry * size) / lev : null;
    return { marginMode: p.marginType ? (iso ? "isolated" as const : "cross" as const) : null, margin, symbol: String(p.symbol), side: amt < 0 ? "short" : "long", size, entry, mark: num(p.markPrice), pnl, pnlPct: pnl !== null && margin ? (pnl / margin) * 100 : null, leverage: lev, liq: num(p.liquidationPrice) || null, tp: null, sl: null, value: num(p.notional) !== null ? Math.abs(num(p.notional)!) : null, market: "Futuros USDT-M" };
  });
  const ord: OpenOrder[] = fOrders.map((o) => ({ id: String(o.orderId), symbol: String(o.symbol), side: o.side === "SELL" ? "sell" : "buy", type: String(o.type ?? ""), price: num(o.price) || num(o.stopPrice), qty: num(o.origQty) ?? 0, filled: num(o.executedQty) ?? 0, reduceOnly: o.reduceOnly === true, createdAt: iso(o.time), market: "Futuros USDT-M" }));
  // Histórico de execuções de futuros dos símbolos com P&L/posição recente (a API exige o símbolo).
  const symbols = [...new Set([...income.map((x) => String(x.symbol)), ...pos.map((p) => p.symbol)])].filter(Boolean).slice(0, 6);
  const trades: Trade[] = (await Promise.all(symbols.map((s) => take("trades", async () => (await get(c, futBase(c), "/fapi/v1/userTrades", { symbol: s, limit: "20" })) as Record<string, unknown>[], [] as Record<string, unknown>[]))))
    .flat().map((t) => ({ id: String(t.id), symbol: String(t.symbol), side: t.side === "SELL" ? "sell" : "buy", price: num(t.price) ?? 0, qty: num(t.qty) ?? 0, fee: num(t.commission), feeAsset: typeof t.commissionAsset === "string" ? t.commissionAsset : null, time: iso(t.time), market: "Futuros USDT-M" }));
  const cp: ClosedPnl[] = income.map(closedOf);
  const fEquity = fAcct ? num(fAcct.totalMarginBalance) : null; const spotUsd = balances.filter((b) => b.account === "Spot").reduce((a, b) => a + (b.usdValue ?? 0), 0);
  return { exchange: "binance", fetchedAt: new Date().toISOString(), permissions: perms,
    equityUsd: spot || fAcct ? spotUsd + (fEquity ?? 0) : null, availableUsd: fAcct ? num(fAcct.availableBalance) : null,
    unrealizedPnlUsd: fAcct ? num(fAcct.totalUnrealizedProfit) : null, realizedPnl7dUsd: errors.some((e) => e.section === "closed_pnl") ? null : cp.reduce((a, x) => a + x.pnl, 0),
    balances, positions: pos, openOrders: ord, trades: trades.sort((a, b) => b.time.localeCompare(a.time)).slice(0, 60), closedPnl: cp.sort((a, b) => b.time.localeCompare(a.time)), errors: errors.filter((e) => e.section !== "prices"), isolated: fPos.filter((p) => String(p.marginType ?? "").toLowerCase() === "isolated").map((p) => String(p.symbol)) };
}

// ------------------------------------------------------------------ negociação (futuros USDT-M, modo de posição única)
// Entrada em /fapi/v1/order; stop e alvo como ordens condicionais (Algo Service, /fapi/v1/algoOrder, closePosition).
let infoCache: { at: number; env: string; map: Map<string, SymbolRules> } | null = null;
export async function binanceRules(c: Creds, symbol: string): Promise<SymbolRules | null> {
  const env = c.env ?? "live";
  if (!infoCache || infoCache.env !== env || Date.now() - infoCache.at > 6 * 3600e3) {
    const j = (await get(c, futBase(c), "/fapi/v1/exchangeInfo", {}, false)) as { symbols?: Record<string, unknown>[] };
    const map = new Map<string, SymbolRules>();
    for (const x of j.symbols ?? []) {
      if (x.status !== "TRADING" || x.contractType !== "PERPETUAL") continue; const f = (t: string) => ((x.filters as Record<string, unknown>[]) ?? []).find((y) => y.filterType === t) ?? {};
      map.set(String(x.symbol), { qtyStep: num(f("MARKET_LOT_SIZE").stepSize) ?? num(f("LOT_SIZE").stepSize) ?? 0, minQty: num(f("LOT_SIZE").minQty) ?? 0, minNotional: num(f("MIN_NOTIONAL").notional) ?? 5, tickSize: num(f("PRICE_FILTER").tickSize) ?? 0, maxLeverage: 125 });
    }
    infoCache = { at: Date.now(), env, map };
  }
  return infoCache.map.get(symbol) ?? null;
}
export async function binanceMark(c: Creds, symbol: string): Promise<number | null> {
  const j = (await get(c, futBase(c), "/fapi/v1/premiumIndex", { symbol }, false)) as Record<string, unknown>; return num(j.markPrice);
}
const BST: Record<string, OrderStatus> = { NEW: "accepted", PARTIALLY_FILLED: "partially_filled", FILLED: "filled", CANCELED: "cancelled", EXPIRED: "cancelled", EXPIRED_IN_MATCH: "cancelled", REJECTED: "rejected" };
const toRes = (o: Record<string, unknown>): OrderResult => ({ status: BST[String(o.status)] ?? "unknown", exchangeOrderId: o.orderId !== undefined ? String(o.orderId) : null, avgPrice: num(o.avgPrice) || null, filledQty: num(o.executedQty), error: null, protection: null });
export async function binanceQuery(c: Creds, symbol: string, clientId: string): Promise<OrderResult | null> {
  const r = await call(c, "GET", futBase(c), "/fapi/v1/order", { symbol, origClientOrderId: clientId });
  if (r.ok) return toRes(r.j as Record<string, unknown>);
  if ((r.j as BnErr | null)?.code === -2013) return null;            // ordem não existe
  throw new BrokerError("unavailable");
}
const reject = (r: { j: unknown; status: number }) => { const e = r.j as BnErr | null; return new ExchangeReject(`${e?.msg ?? "recusada"} (${e?.code ?? r.status})`); };
/** Garante margem ISOLADA no contrato antes de abrir (na Binance o modo é por contrato). dry = só confere se dá, sem mudar. */
export async function binanceIsolate(c: Creds, symbol: string, dry = false): Promise<void> {
  const fb = futBase(c); const pos = ((await get(c, fb, "/fapi/v2/positionRisk", { symbol })) as Record<string, unknown>[]).filter((p) => p.symbol === symbol);
  if (pos.length && pos.every((p) => String(p.marginType ?? "").toLowerCase() === "isolated")) return;
  const open = (await get(c, fb, "/fapi/v1/openOrders", { symbol })) as unknown[];
  if (pos.some((p) => (num(p.positionAmt) ?? 0) !== 0) || open.length) throw new IsolatedBlocked("Este contrato está em margem cruzada e tem posição ou ordem aberta. O TRADEON só opera em margem isolada: feche ou cancele o que está aberto, ou mude para isolada na Binance, e tente de novo.");
  if (dry) return;
  const r = await call(c, "POST", fb, "/fapi/v1/marginType", { symbol, marginType: "ISOLATED" });
  if (r.ok || (r.j as BnErr | null)?.code === -4046) return;   // -4046: já está nesse modo
  throw new IsolatedBlocked(`A Binance não aceitou margem isolada neste contrato (${((r.j as BnErr | null)?.msg ?? "erro").slice(0, 80)}). Se a conta usa vários ativos como margem, desligue essa opção na Binance. Nada foi enviado.`);
}
export async function binancePlace(c: Creds, o: OrderReq, fmt: { qty: string; price: string | null; sl: string | null; tp: string | null }): Promise<OrderResult> {
  const fb = futBase(c); const side = o.side === "long" ? "BUY" : "SELL", exit = o.side === "long" ? "SELL" : "BUY";
  if (!o.reduceOnly) await binanceIsolate(c, o.symbol);
  const lev = await call(c, "POST", fb, "/fapi/v1/leverage", { symbol: o.symbol, leverage: String(o.leverage) }); if (!lev.ok) throw reject(lev);
  if (o.type === "conditional" && fmt.price) {   // ordem condicional pelo Algo Service: STOP_MARKET dispara a favor do rompimento, TAKE_PROFIT_MARKET contra
    const mk = await binanceMark(c, o.symbol); const up = mk != null && +fmt.price > mk; const buy = o.side === "long";
    const a: Record<string, string> = { algoType: "CONDITIONAL", symbol: o.symbol, side, type: (buy && up) || (!buy && !up) ? "STOP_MARKET" : "TAKE_PROFIT_MARKET", triggerPrice: fmt.price, quantity: fmt.qty, workingType: "MARK_PRICE", clientAlgoId: o.clientId };
    if (o.reduceOnly) a.reduceOnly = "true";
    const r = await call(c, "POST", fb, "/fapi/v1/algoOrder", a); if (!r.ok) throw reject(r);
    return { status: "accepted", exchangeOrderId: String((r.j as Record<string, unknown>)?.algoId ?? ""), avgPrice: null, filledQty: 0, error: null, protection: null };
  }
  const p: Record<string, string> = { symbol: o.symbol, side, type: o.type === "market" ? "MARKET" : "LIMIT", quantity: fmt.qty, newClientOrderId: o.clientId, newOrderRespType: "RESULT" };
  if (o.type === "limit" && fmt.price) { p.price = fmt.price; p.timeInForce = "GTC"; }
  const r = await call(c, "POST", fb, "/fapi/v1/order", p); if (!r.ok) throw reject(r);
  const res = toRes(r.j as Record<string, unknown>);
  // Proteção: se o usuário pediu stop e ele não entrar, desfaz a entrada (nunca deixa sem o stop pedido).
  const algo = (type: string, trigger: string, tag: string) => call(c, "POST", fb, "/fapi/v1/algoOrder", { algoType: "CONDITIONAL", symbol: o.symbol, side: exit, type, triggerPrice: trigger, closePosition: "true", workingType: "MARK_PRICE", clientAlgoId: `${o.clientId}${tag}` });
  if (!fmt.sl) { if (fmt.tp) await algo("TAKE_PROFIT_MARKET", fmt.tp, "t").catch(() => null); return { ...res, protection: fmt.tp ? "placed" : null }; }
  const sl = await algo("STOP_MARKET", fmt.sl, "s").catch(() => ({ ok: false, status: 0, j: null }));
  if (!sl.ok) {
    if (res.status === "filled" || res.status === "partially_filled") await call(c, "POST", fb, "/fapi/v1/order", { symbol: o.symbol, side: exit, type: "MARKET", quantity: fmt.qty, reduceOnly: "true", newClientOrderId: `${o.clientId}x` }).catch(() => null);
    else await call(c, "DELETE", fb, "/fapi/v1/order", { symbol: o.symbol, origClientOrderId: o.clientId }).catch(() => null);
    return { ...res, status: "cancelled", protection: "failed", error: `stop-loss recusado pela corretora (${(sl.j as BnErr | null)?.msg ?? "erro"}) — a entrada foi desfeita` };
  }
  if (fmt.tp) await algo("TAKE_PROFIT_MARKET", fmt.tp, "t").catch(() => null);
  return { ...res, protection: "placed" };
}
export async function binanceCancel(c: Creds, symbol: string, clientId: string): Promise<void> {
  const r = await call(c, "DELETE", futBase(c), "/fapi/v1/order", { symbol, origClientOrderId: clientId });
  if (!r.ok && (r.j as BnErr | null)?.code !== -2011) throw reject(r);   // -2011 = já não existe
  const q = await binanceQuery(c, symbol, clientId).catch(() => null); if (!q || (q.filledQty ?? 0) > 0) return;   // houve execução: a posição existe e mantém stop/alvo
  for (const tag of ["s", "t"]) await call(c, "DELETE", futBase(c), "/fapi/v1/algoOrder", { clientAlgoId: `${clientId}${tag}` }).catch(() => null);   // ordem de entrada cancelada → remove stop/alvo
}
export async function binanceClose(c: Creds, symbol: string, posSide: "long" | "short", qty: string, clientId: string): Promise<OrderResult> {
  const r = await call(c, "POST", futBase(c), "/fapi/v1/order", { symbol, side: posSide === "long" ? "SELL" : "BUY", type: "MARKET", quantity: qty, reduceOnly: "true", newClientOrderId: clientId, newOrderRespType: "RESULT" });
  if (!r.ok) throw reject(r); return toRes(r.j as Record<string, unknown>);
}
export async function binanceCancelById(c: Creds, symbol: string, orderId: string): Promise<void> {
  const r = await call(c, "DELETE", futBase(c), "/fapi/v1/order", { symbol, orderId });
  if (!r.ok && (r.j as BnErr | null)?.code !== -2011) throw reject(r);
}

/* ---------- Operações para robôs (grid, DCA, combo) ---------- */
import type { BotEx, BotOpenOrder, BotPosition } from "./bots";
export const binanceBot = (c: Creds): BotEx => ({
  isolate: (symbol, dry) => binanceIsolate(c, symbol, dry),
  async setLeverage(symbol, lev) { const r = await call(c, "POST", futBase(c), "/fapi/v1/leverage", { symbol, leverage: String(lev) }); if (!r.ok) throw reject(r); },
  async order(o) {
    const p: Record<string, string> = { symbol: o.symbol, side: o.side === "buy" ? "BUY" : "SELL", type: o.type === "market" ? "MARKET" : "LIMIT", quantity: o.qty, newClientOrderId: o.clientId, newOrderRespType: "RESULT" };
    if (o.type === "limit" && o.price) { p.price = o.price; p.timeInForce = "GTC"; } if (o.reduceOnly) p.reduceOnly = "true";
    const r = await call(c, "POST", futBase(c), "/fapi/v1/order", p); if (!r.ok) throw reject(r); return String((r.j as Record<string, unknown>).orderId ?? "");
  },
  async cancel(symbol, clientId) { const r = await call(c, "DELETE", futBase(c), "/fapi/v1/order", { symbol, origClientOrderId: clientId }); if (!r.ok && (r.j as BnErr | null)?.code !== -2011) throw reject(r); },
  async open(symbol) {
    const j = (await get(c, futBase(c), "/fapi/v1/openOrders", { symbol })) as Record<string, unknown>[];
    return (j ?? []).map((o): BotOpenOrder => ({ clientId: String(o.clientOrderId ?? ""), side: o.side === "BUY" ? "buy" : "sell", price: num(o.price), qty: num(o.origQty) ?? 0, filled: num(o.executedQty) ?? 0, reduceOnly: !!o.reduceOnly }));
  },
  async status(symbol, clientId) { const q = await binanceQuery(c, symbol, clientId); return q ? { status: q.status, filled: q.filledQty ?? 0, avg: q.avgPrice } : null; },
  async position(symbol): Promise<BotPosition | null> {
    const j = (await get(c, futBase(c), "/fapi/v2/positionRisk", { symbol })) as Record<string, unknown>[]; const p = (j ?? [])[0]; const amt = num(p?.positionAmt) ?? 0;
    return p && amt !== 0 ? { side: amt > 0 ? "long" : "short", size: Math.abs(amt), avg: num(p.entryPrice) ?? 0, upnl: num(p.unRealizedProfit) ?? 0, liq: num(p.liquidationPrice) } : null;
  },
  async setStop(symbol, side, price, tag) {
    const id = `${tag}sl`; await call(c, "DELETE", futBase(c), "/fapi/v1/algoOrder", { clientAlgoId: id }).catch(() => null);
    if (!price) return;
    const r = await call(c, "POST", futBase(c), "/fapi/v1/algoOrder", { algoType: "CONDITIONAL", symbol, side: side === "long" ? "SELL" : "BUY", type: "STOP_MARKET", triggerPrice: price, closePosition: "true", workingType: "MARK_PRICE", clientAlgoId: id });
    if (!r.ok) throw reject(r);
  },
  mark: (symbol) => binanceMark(c, symbol), rules: (symbol) => binanceRules(c, symbol),
});

/* ---------- Proteção da posição (TP/SL, trailing) e fechamento a limite ---------- */
/** Cancela as ordens condicionais de proteção abertas no contrato (stop/alvo/trailing) antes de colocar as novas. */
async function binanceClearAlgo(c: Creds, symbol: string, kinds: string[]) {
  const r = await call(c, "GET", futBase(c), "/fapi/v1/openAlgoOrders", { symbol }).catch(() => null);
  const raw = r?.ok ? (r.j as unknown) : []; const rows = (Array.isArray(raw) ? raw : ((raw as Record<string, unknown>)?.orders as unknown[]) ?? []) as Record<string, unknown>[];
  for (const o of rows) { const t = String(o.orderType ?? o.type ?? ""); if (kinds.includes(t) && o.algoId != null) await call(c, "DELETE", futBase(c), "/fapi/v1/algoOrder", { algoId: String(o.algoId) }).catch(() => null); }
}
export async function binanceTpSl(c: Creds, symbol: string, posSide: "long" | "short", tp: string | null, sl: string | null): Promise<void> {
  await binanceClearAlgo(c, symbol, ["STOP_MARKET", "TAKE_PROFIT_MARKET"]); const exit = posSide === "long" ? "SELL" : "BUY"; const tag = Date.now().toString(36);
  const put = async (type: string, px: string, k: string) => { const r = await call(c, "POST", futBase(c), "/fapi/v1/algoOrder", { algoType: "CONDITIONAL", symbol, side: exit, type, triggerPrice: px, closePosition: "true", workingType: "MARK_PRICE", clientAlgoId: `tp${k}${tag}` }); if (!r.ok) throw reject(r); };
  if (sl) await put("STOP_MARKET", sl, "s"); if (tp) await put("TAKE_PROFIT_MARKET", tp, "t");
}
export async function binanceTrailing(c: Creds, symbol: string, posSide: "long" | "short", size: string, callbackPct: string | null, activation: string | null): Promise<void> {
  await binanceClearAlgo(c, symbol, ["TRAILING_STOP_MARKET"]); if (!callbackPct) return;
  const p: Record<string, string> = { algoType: "CONDITIONAL", symbol, side: posSide === "long" ? "SELL" : "BUY", type: "TRAILING_STOP_MARKET", quantity: size, reduceOnly: "true", callbackRate: callbackPct, workingType: "MARK_PRICE", clientAlgoId: `tr${Date.now().toString(36)}` };
  if (activation) p.activatePrice = activation; const r = await call(c, "POST", futBase(c), "/fapi/v1/algoOrder", p); if (!r.ok) throw reject(r);
}
export async function binanceCloseLimit(c: Creds, symbol: string, posSide: "long" | "short", qty: string, price: string, clientId: string): Promise<OrderResult> {
  const r = await call(c, "POST", futBase(c), "/fapi/v1/order", { symbol, side: posSide === "long" ? "SELL" : "BUY", type: "LIMIT", timeInForce: "GTC", price, quantity: qty, reduceOnly: "true", newClientOrderId: clientId, newOrderRespType: "RESULT" });
  if (!r.ok) throw reject(r); return toRes(r.j as Record<string, unknown>);
}

/* ---------- Alavancagem e margem de posição aberta ---------- */
export async function binanceLeverage(c: Creds, symbol: string, lev: number): Promise<void> {
  const r = await call(c, "POST", futBase(c), "/fapi/v1/leverage", { symbol, leverage: String(lev) }); if (!r.ok) throw reject(r);
}
export async function binanceMargin(c: Creds, symbol: string, amount: string): Promise<void> {
  const v = Number(amount); const r = await call(c, "POST", futBase(c), "/fapi/v1/positionMargin", { symbol, amount: String(Math.abs(v)), type: v >= 0 ? "1" : "2" }); if (!r.ok) throw reject(r);
}
