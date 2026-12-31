import { getSupabase } from "@/lib/supabase/server";
const fut = () => import("@/lib/futures/server");   // carregado sob demanda (módulo só de servidor)
import { cancel as dCancel, metrics, newState, place, position, setLeverage as dSetLev, setStops, setTrail, step, liqPrice, upnl, type DEvent, type DState, type Marks } from "@/lib/demo/engine";
import { MARKETS } from "@/lib/cfd/markets";
import { markKey, MARKET_IDS, openCount } from "@/lib/cfd/shared";
const CFD_SRC = new Map(MARKET_IDS.map((m) => [MARKETS[m].src, m]));
import type { BotEx } from "./bots";
import { BrokerError, ExchangeReject, type AccountSnapshot, type ClosedPnl, type Creds, type OrderReq, type OrderResult, type Permissions, type SymbolRules } from "./types";

/** Adaptador "corretora" da CONTA DEMO: mesmas funções da Bybit/Binance, mas executando no simulador com preços reais.
 *  O estado fica no banco (uma linha por conta), gravado com versão (sem perder atualizações simultâneas). Creds.apiKey = chave da conta: o id do usuário na primeira, o id da conexão nas outras. */
const PERMS: Permissions = { read: true, spotTrade: false, futuresTrade: true, withdraw: false, ipRestricted: false, expiresAt: null };
export async function demoMarks(symbols?: string[]): Promise<Marks> {
  const t = await (await fut()).tickers("linear"); const m: Marks = {}; const want = symbols ? new Set(symbols) : null;
  for (const x of t) { const v = x.mark ?? x.last; if (v && (!want || want.has(x.symbol))) m[x.symbol] = v; const k = CFD_SRC.get(x.symbol); if (k && x.last) m[markKey(k)] = x.last * MARKETS[k].mul; }
  return m;
}
type Hook = (userId: string, events: DEvent[]) => Promise<void>;
let onEvents: Hook | null = null;
/** Notificações (alvo, stop, execução) são ligadas pelo serviço de notificações, sem dependência circular. */
export const setDemoHook = (h: Hook) => { onEvents = h; };
const owners = new Map<string, string>();
/** Avisa o dono da conta. Nas contas extras a chave não é o usuário. */
async function fire(key: string, ev: DEvent[]) { if (!ev.length || !onEvents) return; try { let o = owners.get(key); if (!o) { const { sb, secret } = await db(); const { data } = await sb.rpc("demo_owner", { secret, p_key: key }); o = typeof data === "string" ? data : key; if (owners.size > 2000) owners.clear(); owners.set(key, o); } await onEvents(o, ev); } catch { /* o aviso não pode travar a ordem */ } }

async function db() { const sb = await getSupabase(); const secret = process.env.BILLING_DB_SECRET; if (!sb || !secret) throw new BrokerError("unavailable"); return { sb, secret }; }
export async function demoLoad(userId: string): Promise<{ st: DState; ver: number } | null> {
  const { sb, secret } = await db(); const { data, error } = await sb.rpc("demo_get", { secret, p_user: userId }); if (error) throw new BrokerError("unavailable");
  const r = (Array.isArray(data) ? data[0] : data) as { state: DState; version: number } | null; return r?.state ? { st: r.state, ver: r.version } : null;
}
/** Lê, avança o mercado (executa o que o preço cruzou), aplica a mudança e grava com controle de versão (até 4 tentativas). */
export async function demoMutate<T>(userId: string, fn: ((st: DState, marks: Marks) => T) | null, extraSymbols: string[] = []): Promise<{ st: DState; out: T | null; marks: Marks }> {
  const { sb, secret } = await db();
  for (let i = 0; i < 4; i++) {
    const cur = await demoLoad(userId); if (!cur) throw new BrokerError("unavailable");
    const st = cur.st; const marks = await demoMarks();
    void extraSymbols;
    const ev = step(st, marks); const out = fn ? fn(st, marks) : null;
    const { data, error } = await sb.rpc("demo_put", { secret, p_user: userId, p_version: cur.ver, p_state: st }); if (error) throw new BrokerError("unavailable");
    if (data === true) { await fire(userId, ev); return { st, out, marks }; }
  }
  throw new BrokerError("unavailable");
}
export const demoStateNew = newState;

/* ---------------- funções iguais às das corretoras ---------------- */
export async function demoPermissions(): Promise<Permissions> { return PERMS; }
export async function demoRules(_c: Creds, symbol: string): Promise<SymbolRules | null> {
  const i = (await (await fut()).instruments("linear")).find((x) => x.symbol === symbol && x.status === "Trading"); if (!i) return null;
  return { qtyStep: i.qtyStep, minQty: i.minQty, minNotional: i.minNotional ?? 5, tickSize: i.tickSize, maxLeverage: i.maxLeverage };
}
export async function demoMark(_c: Creds, symbol: string): Promise<number | null> { return (await demoMarks([symbol]))[symbol] ?? null; }
/** O simulador já é isolado: cada posição é liquidada sozinha, com a margem dela. */
export async function demoIsolate(): Promise<void> {}
const res = (o: { status: string; id: string; avg: number | null; filled: number; error?: string | null } | null, protection: OrderResult["protection"] = null): OrderResult | null => o && ({
  status: o.status === "new" ? (o.filled > 0 ? "partially_filled" : "accepted") : o.status === "filled" ? "filled" : o.status === "cancelled" ? "cancelled" : "rejected",
  exchangeOrderId: o.id, avgPrice: o.avg, filledQty: o.filled, error: o.error ?? null, protection });
export async function demoPlace(c: Creds, o: OrderReq): Promise<OrderResult> {
  const r = await demoMutate(c.apiKey, (st, marks) => place(st, { clientId: o.clientId, symbol: o.symbol, side: o.side === "long" ? "buy" : "sell", type: o.type === "limit" ? "limit" : "market", qty: o.qty,
    price: o.type === "limit" ? o.price : null, trigger: o.type === "conditional" ? o.price : null, reduceOnly: o.reduceOnly, sl: o.stopLoss, tp: o.takeProfit, lev: o.leverage }, marks));
  const ord = r.out!.order; if (ord.status === "rejected") throw new ExchangeReject(ord.error ?? "recusada");
  await fire(c.apiKey, r.out!.events);
  return res(ord, "attached")!;
}
export async function demoQuery(c: Creds, _s: string, clientId: string): Promise<OrderResult | null> {
  const r = await demoLoad(c.apiKey); return res(r?.st.orders.find((x) => x.clientId === clientId) ?? null);
}
export async function demoCancel(c: Creds, _s: string, clientId: string): Promise<void> { await demoMutate(c.apiKey, (st) => dCancel(st, { clientId })); }
export async function demoCancelById(c: Creds, _s: string, orderId: string): Promise<void> {
  const r = await demoMutate(c.apiKey, (st) => dCancel(st, { id: orderId })); if (!r.out) throw new ExchangeReject("Ordem não está aberta.");
}
export async function demoClose(c: Creds, symbol: string, posSide: "long" | "short", qty: string, clientId: string): Promise<OrderResult> {
  const r = await demoMutate(c.apiKey, (st, marks) => place(st, { clientId, symbol, side: posSide === "long" ? "sell" : "buy", type: "market", qty: +qty, reduceOnly: true }, marks));
  const ord = r.out!.order; if (ord.status === "rejected") throw new ExchangeReject(ord.error ?? "recusada");
  await fire(c.apiKey, r.out!.events);
  return res(ord)!;
}
const closedSince = (st: DState, from: number): ClosedPnl[] => st.closed.filter((x) => Date.parse(x.time) >= from).map((x) => ({ symbol: x.symbol, side: x.side, qty: x.qty, entry: x.entry, exit: x.exit, pnl: x.pnl, time: x.time, market: "USDT perpétuo" }));
/** A conta demo guarda os 300 fechamentos mais recentes. */
export async function demoClosed(c: Creds, days: number): Promise<{ rows: ClosedPnl[]; partial: boolean }> { const from = Date.now() - days * 864e5, st = (await demoLoad(c.apiKey))?.st; if (!st) return { rows: [], partial: false }; const l = st.closed; return { rows: closedSince(st, from), partial: l.length >= 300 && Date.parse(l[l.length - 1].time) > from }; }
export async function demoSnapshot(c: Creds): Promise<AccountSnapshot> {
  const { st, marks } = await demoMutate(c.apiKey, null); const m = metrics(st, marks); const now = new Date().toISOString();
  const week = Date.now() - 7 * 864e5;
  return { exchange: "demo", fetchedAt: now, permissions: PERMS, equityUsd: m.equity, availableUsd: m.available, unrealizedPnlUsd: m.upnl,
    realizedPnl7dUsd: st.closed.filter((x) => Date.parse(x.time) >= week).reduce((s, x) => s + x.pnl, 0),
    realizedAllUsd: m.equity - m.upnl - st.start,
    balances: [{ asset: "USDT", total: m.equity, free: m.available, usdValue: m.equity, account: "Demo" }],
    positions: st.positions.map((p) => { const mk = marks[p.symbol] ?? null; const pnl = mk ? upnl(p, mk) : null; return { symbol: p.symbol, side: p.side, size: p.size, entry: p.avg, mark: mk, pnl,
      pnlPct: pnl != null ? (pnl / ((p.size * p.avg) / p.lev)) * 100 : null, leverage: p.lev, liq: liqPrice(p), tp: p.tp, sl: p.sl, trail: p.trail?.dist ?? null, marginMode: "isolated" as const, margin: (p.size * p.avg) / p.lev, value: mk ? p.size * mk : null, market: "USDT perpétuo" }; }),
    openOrders: st.orders.filter((o) => o.status === "new").map((o) => ({ id: o.id, symbol: o.symbol, side: o.side, type: o.trigger ? "Condicional" : o.type === "limit" ? "Limit" : "Market", price: o.trigger ?? o.price, qty: o.qty, filled: o.filled, reduceOnly: o.reduceOnly, createdAt: o.created, market: "USDT perpétuo" })),
    trades: st.fills.slice(0, 100).map((f) => ({ id: f.id, symbol: f.symbol, side: f.side, price: f.price, qty: f.qty, fee: f.fee, feeAsset: "USDT", time: f.time, market: "USDT perpétuo" })),
    closedPnl: closedSince(st, week),
    errors: [], isolated: true, cfdOpen: openCount(st.cfd) };
}
/** Operações dos robôs na conta demo. */
export const demoBot = (c: Creds): BotEx => ({
  async setLeverage(symbol, lev) { await demoMutate(c.apiKey, (st) => { st.lev[symbol] = lev; }); },
  async order(o) {
    const r = await demoMutate(c.apiKey, (st, marks) => place(st, { clientId: o.clientId, symbol: o.symbol, side: o.side, type: o.type, qty: +o.qty, price: o.price ? +o.price : null, reduceOnly: o.reduceOnly }, marks));
    const ord = r.out!.order; if (ord.status === "rejected") throw new ExchangeReject(ord.error ?? "recusada"); return ord.id;
  },
  async cancel(_s, clientId) { await demoMutate(c.apiKey, (st) => dCancel(st, { clientId })); },
  async open(symbol) { const r = await demoMutate(c.apiKey, null); return r.st.orders.filter((o) => o.status === "new" && o.symbol === symbol).map((o) => ({ clientId: o.clientId, side: o.side, price: o.price, qty: o.qty, filled: o.filled, reduceOnly: o.reduceOnly })); },
  async status(_s, clientId) { const r = await demoLoad(c.apiKey); const o = r?.st.orders.find((x) => x.clientId === clientId); return o ? { status: o.status === "new" ? "accepted" : o.status, filled: o.filled, avg: o.avg } : null; },
  async position(symbol) { const r = await demoMutate(c.apiKey, null); const p = position(r.st, symbol); const mk = r.marks[symbol]; return p ? { side: p.side, size: p.size, avg: p.avg, upnl: mk ? upnl(p, mk) : 0, liq: liqPrice(p) } : null; },
  async setStop(symbol, _side, price) { await demoMutate(c.apiKey, (st) => setStops(st, symbol, price == null ? null : +price)); },
  mark: (symbol) => demoMark(c, symbol), rules: (symbol) => demoRules(c, symbol),
  async fills(symbol, since) { const r = await demoLoad(c.apiKey); return (r?.st.fills ?? []).filter((f) => f.symbol === symbol && Date.parse(f.time) >= since).map((f) => ({ id: f.id, clientId: f.clientId ?? "", side: f.side, price: f.price, qty: f.qty, fee: f.fee, time: Date.parse(f.time) })); },
});
/** Patrimônio da demo sem gravar (para o seletor de conta). */
export async function demoEquity(userId: string): Promise<{ equity: number; start: number } | null> {
  try { const r = await demoLoad(userId); if (!r) return null; const m = await demoMarks(); return { equity: metrics(r.st, m).equity, start: r.st.start }; } catch { return null; }
}
export async function demoTpSl(c: Creds, symbol: string, tp: string | null, sl: string | null): Promise<void> {
  const r = await demoMutate(c.apiKey, (st) => setStops(st, symbol, sl ? +sl : null, tp ? +tp : null)); if (!r.out) throw new ExchangeReject("Sem posição neste contrato.");
}
export async function demoTrailing(c: Creds, symbol: string, dist: string | null, activation: string | null): Promise<void> {
  const r = await demoMutate(c.apiKey, (st) => setTrail(st, symbol, dist ? +dist : null, activation ? +activation : null)); if (!r.out) throw new ExchangeReject("Sem posição neste contrato.");
}
export async function demoCloseLimit(c: Creds, symbol: string, posSide: "long" | "short", qty: string, price: string, clientId: string): Promise<OrderResult> {
  const r = await demoMutate(c.apiKey, (st, marks) => place(st, { clientId, symbol, side: posSide === "long" ? "sell" : "buy", type: "limit", qty: +qty, price: +price, reduceOnly: true }, marks));
  const ord = r.out!.order; if (ord.status === "rejected") throw new ExchangeReject(ord.error ?? "recusada"); return res(ord)!;
}
export async function demoLeverage(c: Creds, symbol: string, lev: number): Promise<void> {
  const r = await demoMutate(c.apiKey, (st, marks) => dSetLev(st, symbol, lev, marks)); if (r.out) throw new ExchangeReject(r.out);
}
