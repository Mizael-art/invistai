// Simulador de NEGOCIAÇÃO (só testes): Bybit v5 (/bybitx real, /bybitt testnet) e Binance USDⓈ-M (/bnf real, /bnft testnet).
// Verifica a assinatura HMAC (inclusive corpo JSON nos POST da Bybit), guarda ordens por ID do cliente e simula falhas.
import { createHmac } from "node:crypto";
const st = (globalThis.__ex ||= { orders: new Map(), algos: new Map(), lev: new Map(), mode: {}, calls: [] });
const KEYS = { TRADEKEYBYBIT001: "TRADESECRETBYBIT1", TESTKEYBNTRADE01: "TESTSECRETBNTRAD1" };
const MARK0 = { BTCUSDT: 64000, SIGUSDT: 145.3, SHTUSDT: 68.85, SWPUSDT: 183.9 };
const MARK = (globalThis.__exMark ||= { ...MARK0 });
// Posição líquida por contrato com preço médio (ordens executadas na ordem em que chegaram).
const book = (ex, env) => { const m = new Map(); for (const o of st.orders.values()) { if (o.ex !== ex || o.env !== env || o.orderStatus !== "Filled") continue; const q = +o.cumExecQty * (o.side === "Buy" ? 1 : -1); const px = +o.avgPrice || MARK[o.symbol]; const c = m.get(o.symbol) ?? { q: 0, avg: 0 };
  if (c.q === 0 || Math.sign(c.q) === Math.sign(q)) { c.avg = (c.avg * Math.abs(c.q) + px * Math.abs(q)) / (Math.abs(c.q) + Math.abs(q)); c.q += q; } else { const nq = c.q + q; if (Math.abs(nq) < 1e-9) { c.q = 0; c.avg = 0; } else if (Math.sign(nq) !== Math.sign(c.q)) { c.q = nq; c.avg = px; } else c.q = nq; }
  m.set(o.symbol, c); } return m; };
const RULE = (s) => (s === "BTCUSDT" ? { step: "0.001", min: "0.001", tick: "0.1", lev: "100" } : { step: "0.01", min: "0.01", tick: "0.01", lev: "50" });
const body = (req) => new Promise((r) => { let d = ""; req.on("data", (c) => (d += c)); req.on("end", () => r(d)); });
export async function exchange(req, res, u, send) {
  const m = u.pathname.match(/^\/(bybitx|bybitt|bnf|bnft)(\/.*)$/); if (!m) return false;
  const [, pre, p] = m; const env = pre.endsWith("t") ? "testnet" : "live";
  if (p === "/__exmode") { for (const [k, v] of u.searchParams) st.mode[k] = v; if (u.searchParams.has("marginMode")) st.marginMode = u.searchParams.get("marginMode"); if (u.searchParams.has("reset")) { Object.assign(MARK, MARK0); st.stops = {}; st.prot = {}; st.marginMode = undefined; st.addMargin = []; st.orders.clear(); st.algos.clear(); st.calls.length = 0; st.mode = {}; } send(200, { ok: true }); return true; }
  // Move o preço e executa as ordens limite que o preço cruzou (só testes).
  if (p === "/__mark") { const s = u.searchParams.get("s"), px = +u.searchParams.get("p"); MARK[s] = px;
    for (const o of st.orders.values()) if (o.ex === "bybit" && o.symbol === s && o.orderStatus === "New" && !o.triggerPrice && ((o.side === "Buy" && +o.price >= px) || (o.side === "Sell" && +o.price <= px))) { o.orderStatus = "Filled"; o.cumExecQty = o.qty; o.avgPrice = o.price; }
    for (const o of st.orders.values()) if (o.ex === "bybit" && o.symbol === s && o.orderStatus === "New" && o.triggerPrice && (o.triggerDirection === 1 ? px >= +o.triggerPrice : px <= +o.triggerPrice)) { o.orderStatus = "Filled"; o.cumExecQty = o.qty; o.avgPrice = String(px); }
    send(200, { ok: true }); return true; }
  if (p === "/__exstate") { send(200, { orders: [...st.orders.values()], algos: [...st.algos.values()], calls: st.calls }); return true; }
  if (pre.startsWith("bybit")) {
    const R = (result) => send(200, { retCode: 0, retMsg: "OK", result, time: Date.now() });
    if (p === "/v5/market/instruments-info" && u.searchParams.get("symbol")) { const s = u.searchParams.get("symbol"); if (!MARK[s]) { R({ list: [] }); return true; } const r = RULE(s); R({ list: [{ symbol: s, status: "Trading", lotSizeFilter: { qtyStep: r.step, minOrderQty: r.min, minNotionalValue: "5" }, priceFilter: { tickSize: r.tick }, leverageFilter: { maxLeverage: r.lev } }] }); return true; }
    if (p === "/v5/market/tickers" && u.searchParams.get("symbol")) { const s = u.searchParams.get("symbol"); R({ list: MARK[s] ? [{ symbol: s, markPrice: String(MARK[s]), lastPrice: String(MARK[s]) }] : [] }); return true; }
    const k = req.headers["x-bapi-api-key"]; if (!KEYS[k]) return false;                       // chaves de leitura: simulador antigo
    const raw = req.method === "POST" ? await body(req) : u.search.slice(1);
    const ok = req.headers["x-bapi-sign"] === createHmac("sha256", KEYS[k]).update(req.headers["x-bapi-timestamp"] + k + req.headers["x-bapi-recv-window"] + raw).digest("hex");
    if (!ok) { send(200, { retCode: 10004, retMsg: "error sign!", result: {} }); return true; }
    const b = req.method === "POST" ? JSON.parse(raw || "{}") : {}; st.calls.push({ ex: "bybit", env, p, b });
    if (p === "/v5/user/query-api") { R({ readOnly: 0, ips: ["*"], expiredAt: "", permissions: { ContractTrade: ["Order", "Position"], Spot: [], Wallet: [], Options: [], Derivatives: [] } }); return true; }
    if (p === "/v5/position/set-leverage") { if (st.lev.get(b.symbol) === b.buyLeverage) send(200, { retCode: 110043, retMsg: "leverage not modified", result: {} }); else { st.lev.set(b.symbol, b.buyLeverage); R({}); } return true; }
    if (p === "/v5/order/create") {
      if (st.mode.create === "reject") { send(200, { retCode: 110007, retMsg: "ab not enough for new order", result: {} }); return true; }
      if (st.orders.has(b.orderLinkId)) { send(200, { retCode: 10001, retMsg: "OrderLinkedID is duplicate", result: {} }); return true; }
      const o = { ex: "bybit", env, orderLinkId: b.orderLinkId, orderId: `by-${st.orders.size + 1}`, symbol: b.symbol, side: b.side, orderType: b.orderType, qty: b.qty, price: b.price ?? "", stopLoss: b.stopLoss ?? "", takeProfit: b.takeProfit ?? "",
        reduceOnly: !!b.reduceOnly, triggerPrice: b.triggerPrice ?? "", triggerDirection: b.triggerDirection ?? 0,
        orderStatus: b.orderType === "Market" && !b.triggerPrice ? "Filled" : "New", avgPrice: b.orderType === "Market" && !b.triggerPrice ? String(MARK[b.symbol]) : "", cumExecQty: b.orderType === "Market" && !b.triggerPrice ? b.qty : "0" };
      st.orders.set(b.orderLinkId, o);
      if (st.mode.create === "drop") { res.writeHead(502); res.end("bad gateway"); return true; }       // a corretora recebeu, mas a resposta se perdeu
      R({ orderId: o.orderId, orderLinkId: o.orderLinkId }); return true;
    }
    if (p === "/v5/order/cancel") { const o = b.orderId ? [...st.orders.values()].find((x) => x.orderId === b.orderId) : st.orders.get(b.orderLinkId); if (!o || o.orderStatus !== "New") send(200, { retCode: 110001, retMsg: "order not exists or too late to cancel", result: {} }); else { o.orderStatus = "Cancelled"; R({ orderId: o.orderId }); } return true; }
    // conta simulada (terminal): saldo fixo, posição líquida a partir das ordens a mercado executadas
    if (p === "/v5/account/wallet-balance") { R({ list: [{ totalEquity: "1000", totalAvailableBalance: "900", totalPerpUPL: "0", coin: [{ coin: "USDT", walletBalance: "1000", availableToWithdraw: "900", usdValue: "1000" }] }] }); return true; }
    if (p === "/v5/position/add-margin") { (st.addMargin ||= []).push(b); R({}); return true; }
    if (p === "/v5/account/info" && st.mode.info === "fail") { send(200, { retCode: 10016, retMsg: "server error", result: {} }); return true; }
    if (p === "/v5/account/set-margin-mode") { if (st.mode.bySwitch === "deny") send(200, { retCode: 3400045, retMsg: "Set margin mode failed", result: { reasons: [{ reasonCode: "3400000", reasonMsg: "borrowed" }] } }); else { st.marginMode = b.setMarginMode; R({ reasons: [] }); } return true; }
    if (p === "/v5/account/info") { R({ marginMode: st.marginMode ?? "REGULAR_MARGIN", unifiedMarginStatus: 3 }); return true; }
    if (p === "/v5/position/trading-stop") { const k = (st.prot ||= {})[b.symbol] ||= {}; if ("stopLoss" in b) { (st.stops ||= {})[b.symbol] = b.stopLoss; k.sl = b.stopLoss; } if ("takeProfit" in b) k.tp = b.takeProfit; if ("trailingStop" in b) { k.trail = b.trailingStop; k.act = b.activePrice ?? null; } R({}); return true; }
    if (p === "/v5/position/list") { const sym0 = u.searchParams.get("symbol");
      R({ list: [...book("bybit", env).entries()].filter(([sym, c]) => Math.abs(c.q) > 1e-9 && (!sym0 || sym === sym0)).map(([sym, c]) => ({ symbol: sym, side: c.q > 0 ? "Buy" : "Sell", size: String(Math.abs(+c.q.toFixed(8))), avgPrice: String(+c.avg.toFixed(8)), markPrice: String(MARK[sym]), unrealisedPnl: String(+((MARK[sym] - c.avg) * c.q).toFixed(8)), leverage: st.lev.get(sym) ?? "1", liqPrice: "", takeProfit: st.prot?.[sym]?.tp ?? "", trailingStop: st.prot?.[sym]?.trail ?? "0", stopLoss: st.stops?.[sym] ?? String(MARK[sym] * (c.q > 0 ? 0.98 : 1.02)), positionValue: String(Math.abs(c.q) * MARK[sym]) })) }); return true; }
    if (p === "/v5/order/realtime" && !u.searchParams.get("orderLinkId")) { const sym0 = u.searchParams.get("symbol"); R({ list: [...st.orders.values()].filter((o) => o.ex === "bybit" && o.env === env && o.orderStatus === "New" && (!sym0 || o.symbol === sym0)).map((o) => ({ ...o, createdTime: String(Date.now()) })) }); return true; }
    if (p === "/v5/execution/list" || p === "/v5/position/closed-pnl") { R({ list: [] }); return true; }
    if (p === "/v5/order/realtime" || p === "/v5/order/history") {
      const id = u.searchParams.get("orderLinkId"); if (!id) return false;
      const o = st.orders.get(id); const open = o && ["New", "PartiallyFilled"].includes(o.orderStatus);
      R({ list: o && (p === "/v5/order/realtime" ? open : !open) ? [o] : [] }); return true;
    }
    return false;
  }
  // Binance USDⓈ-M
  if (p === "/fapi/v1/exchangeInfo") { send(200, { symbols: Object.keys(MARK).map((s) => { const r = RULE(s); return { symbol: s, status: "TRADING", contractType: "PERPETUAL", filters: [{ filterType: "PRICE_FILTER", tickSize: r.tick }, { filterType: "LOT_SIZE", stepSize: r.step, minQty: r.min }, { filterType: "MARKET_LOT_SIZE", stepSize: r.step, minQty: r.min }, { filterType: "MIN_NOTIONAL", notional: "5" }] }; }) }); return true; }
  if (p === "/fapi/v1/premiumIndex") { const s = u.searchParams.get("symbol"); send(MARK[s] ? 200 : 400, MARK[s] ? { symbol: s, markPrice: String(MARK[s]) } : { code: -1121, msg: "Invalid symbol." }); return true; }
  const k = req.headers["x-mbx-apikey"]; if (!KEYS[k]) return false;
  const q = new URLSearchParams(u.search); const sig = q.get("signature"); q.delete("signature");
  if (sig !== createHmac("sha256", KEYS[k]).update(q.toString()).digest("hex")) { send(401, { code: -1022, msg: "Signature for this request is not valid." }); return true; }
  const P = Object.fromEntries(q); st.calls.push({ ex: "binance", env, p, method: req.method, b: P });
  if (p === "/sapi/v1/account/apiRestrictions") { send(200, { ipRestrict: false, enableReading: true, enableWithdrawals: false, enableSpotAndMarginTrading: false, enableFutures: true }); return true; }
  if (p === "/fapi/v2/positionRisk" && P.symbol) { send(200, [{ symbol: P.symbol, positionAmt: st.mode.bnPos ?? "0", entryPrice: "0", leverage: "10", marginType: st.mode.bnMargin ?? "cross" }]); return true; }
  if (p === "/fapi/v1/openOrders" && P.symbol) { send(200, []); return true; }
  if (p === "/fapi/v1/marginType") { if (st.mode.bnMargin === P.marginType.toLowerCase()) send(400, { code: -4046, msg: "No need to change margin type." }); else if (st.mode.bnSwitch === "deny") send(400, { code: -4168, msg: "Unable to adjust to isolated-margin mode under the Multi-Assets mode." }); else { st.mode.bnMargin = P.marginType.toLowerCase(); send(200, { code: 200, msg: "success" }); } return true; }
  if (p === "/fapi/v1/leverage") { send(200, { symbol: P.symbol, leverage: +P.leverage }); return true; }
  if (p === "/fapi/v1/order" && req.method === "POST") {
    if (P.reduceOnly === "true") { st.calls.push({ ex: "binance", flatten: P.symbol }); send(200, { orderId: 999, status: "FILLED" }); return true; }
    if (st.orders.has(P.newClientOrderId)) { send(400, { code: -4116, msg: "ClientOrderId is duplicated." }); return true; }
    const o = { ex: "binance", env, clientOrderId: P.newClientOrderId, orderId: 7000 + st.orders.size, symbol: P.symbol, side: P.side, type: P.type, origQty: P.quantity, price: P.price ?? "0", status: P.type === "MARKET" ? "FILLED" : "NEW", executedQty: P.type === "MARKET" ? P.quantity : "0", avgPrice: P.type === "MARKET" ? String(MARK[P.symbol]) : "0" };
    st.orders.set(o.clientOrderId, o); send(200, o); return true;
  }
  if (p === "/fapi/v1/order" && req.method === "GET") { const o = st.orders.get(P.origClientOrderId); send(o ? 200 : 400, o ?? { code: -2013, msg: "Order does not exist." }); return true; }
  if (p === "/fapi/v1/order" && req.method === "DELETE") { const o = st.orders.get(P.origClientOrderId); if (!o || o.status !== "NEW") send(400, { code: -2011, msg: "Unknown order sent." }); else { o.status = "CANCELED"; send(200, o); } return true; }
  if (p === "/fapi/v1/algoOrder" && req.method === "POST") {
    if (st.mode.algo === "reject") { send(400, { code: -4130, msg: "An open stop or take profit order with GTE and closePosition in the direction is existing." }); return true; }
    const a = { clientAlgoId: P.clientAlgoId, algoId: 500 + st.algos.size, type: P.type, triggerPrice: P.triggerPrice, closePosition: P.closePosition, workingType: P.workingType, side: P.side, algoStatus: "NEW" }; st.algos.set(P.clientAlgoId, a); send(200, a); return true;
  }
  if (p === "/fapi/v1/algoOrder" && req.method === "DELETE") { const a = st.algos.get(P.clientAlgoId); if (a) a.algoStatus = "CANCELED"; send(200, { code: "200", msg: "success" }); return true; }
  return false;
}
