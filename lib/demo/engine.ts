/** Conta DEMO: simulador de futuros perpétuos USDT (margem isolada, modo de posição única), com preços reais da Bybit.
 *  Funções puras sobre um estado JSON — as mesmas regras de uma corretora: taxas (taker 0,055% / maker 0,02%), slippage a mercado,
 *  ordens limite que executam quando o preço cruza, stop e alvo da posição, liquidação, margem disponível. */
import { accountOf, cfdParts, markKey, MARKET_IDS, store, tickMarket, type CfdState, type MarketId } from "@/lib/cfd/shared";
import type { Account } from "@/lib/cfd/types";
export interface DPos { symbol: string; side: "long" | "short"; size: number; avg: number; lev: number; sl: number | null; tp: number | null; opened: string; trail?: { dist: number; act: number | null; armed: boolean; best: number } | null }
export interface DOrd { id: string; clientId: string; symbol: string; side: "buy" | "sell"; type: "market" | "limit"; qty: number; price: number | null; reduceOnly: boolean;
  status: "new" | "filled" | "cancelled" | "rejected"; filled: number; avg: number | null; created: string; updated: string; sl?: number | null; tp?: number | null; lev: number; error?: string | null;
  trigger?: number | null; dir?: "up" | "down" | null }
export interface DFill { id: string; symbol: string; side: "buy" | "sell"; price: number; qty: number; fee: number; time: string; clientId?: string }
export interface DClosed { symbol: string; side: "long" | "short"; qty: number; entry: number; exit: number; pnl: number; time: string; reason: string }
export interface DState { v: 1; start: number; balance: number; positions: DPos[]; orders: DOrd[]; fills: DFill[]; closed: DClosed[]; lev: Record<string, number>; seq: number; created: string; /** CFD e Forex: mesmo saldo, motor próprio */ cfd?: CfdState }
export interface DEvent { kind: "filled" | "tp" | "sl" | "liq" | "closed"; symbol: string; side: "long" | "short" | "buy" | "sell"; qty: number; price: number; pnl?: number; orderId?: string }
export type Marks = Record<string, number>;

export const FEE = { taker: 0.00055, maker: 0.0002 }, SLIP = 0.0002, MMR = 0.005;
const KEEP = { orders: 150, fills: 300, closed: 300 };
export const newState = (balance: number, now = new Date().toISOString()): DState => ({ v: 1, start: balance, balance, positions: [], orders: [], fills: [], closed: [], lev: {}, seq: 0, created: now });
const id = (st: DState) => `D${Date.now().toString(36)}${(++st.seq).toString(36)}`.toUpperCase();
const pos = (st: DState, s: string) => st.positions.find((p) => p.symbol === s) ?? null;
export const upnl = (p: DPos, m: number) => p.size * (m - p.avg) * (p.side === "long" ? 1 : -1);
export const liqPrice = (p: DPos) => p.side === "long" ? p.avg * (1 - 1 / p.lev + MMR) : p.avg * (1 + 1 / p.lev - MMR);

export function metrics(st: DState, marks: Marks) {
  const u = st.positions.reduce((s, p) => s + (marks[p.symbol] ? upnl(p, marks[p.symbol]) : 0), 0);
  const used = st.positions.reduce((s, p) => s + (p.size * p.avg) / p.lev, 0);
  const inOrders = st.orders.filter((o) => o.status === "new" && !o.reduceOnly).reduce((s, o) => s + (o.qty * (o.price ?? marks[o.symbol] ?? 0)) / o.lev, 0);
  const cfd = cfdParts(st.cfd, marks), equity = st.balance + u + cfd.open;
  return { equity, upnl: u + cfd.open, used: used + cfd.used, inOrders, available: Math.max(0, equity - used - cfd.used - inOrders), cfd };
}
/** Conta de um mercado de CFD vista de dentro da demo: saldo comum e o que a cripto e os outros mercados já ocupam. */
export function cfdOf(st: DState, marks: Marks, mk: MarketId): Account { const m = metrics(st, marks), o = cfdParts(st.cfd, marks, mk); return accountOf(st.cfd!, mk, st.balance, { open: m.upnl - m.cfd.open + o.open, used: m.used - m.cfd.used + m.inOrders + o.used }, st.start); }
/** Grava o que o motor de CFD devolveu e leva os fechamentos para o histórico da demo. */
export function cfdSave(st: DState, mk: MarketId, a: Account): DEvent[] { const had = new Map<string, number>(); for (const p of st.cfd!.mk[mk]?.positions ?? []) had.set(p.side, (had.get(p.side) ?? 0) + p.qty); const { cfd, fresh } = store(st.cfd!, mk, a); st.cfd = cfd; st.balance = Math.max(0, a.balance); const ev: DEvent[] = a.positions.filter((p) => p.qty > (had.get(p.side) ?? 0) + 1e-9).map((p) => ({ kind: "filled", symbol: mk, side: p.side, qty: +(p.qty - (had.get(p.side) ?? 0)).toFixed(6), price: p.fill }));
  for (const t of fresh) { st.closed.unshift({ symbol: mk, side: t.side, qty: t.qty, entry: t.in, exit: t.out, pnl: t.net, time: new Date(t.t1).toISOString(), reason: t.reason.toLowerCase() }); ev.push({ kind: t.reason === "Alvo" ? "tp" : t.reason === "Stop" ? "sl" : /margem/i.test(t.reason) ? "liq" : "closed", symbol: mk, side: t.side, qty: t.qty, price: t.out, pnl: t.net }); } trim(st); return ev; }

/** Aplica uma execução à posição (aumenta, reduz, fecha ou inverte) e cobra a taxa. Devolve o P&L realizado. */
function apply(st: DState, symbol: string, side: "buy" | "sell", qty: number, price: number, fee: number, lev: number, now: string, reason: string, clientId?: string): number {
  st.balance -= qty * price * fee; st.fills.unshift({ id: id(st), symbol, side, price, qty, fee: qty * price * fee, time: now, clientId });
  const dir = side === "buy" ? "long" : "short"; const p = pos(st, symbol);
  if (!p) { st.positions.push({ symbol, side: dir, size: qty, avg: price, lev, sl: null, tp: null, opened: now }); return 0; }
  if (p.side === dir) { p.avg = (p.avg * p.size + price * qty) / (p.size + qty); p.size += qty; return 0; }
  const close = Math.min(p.size, qty); const pnl = close * (price - p.avg) * (p.side === "long" ? 1 : -1);
  st.balance += pnl; st.closed.unshift({ symbol, side: p.side, qty: close, entry: p.avg, exit: price, pnl: pnl - close * price * fee, time: now, reason });
  p.size -= close; const rest = qty - close;
  if (p.size <= 1e-12) { st.positions = st.positions.filter((x) => x !== p); if (rest > 1e-12) st.positions.push({ symbol, side: dir, size: rest, avg: price, lev, sl: null, tp: null, opened: now }); }
  return pnl;
}
const trim = (st: DState) => { st.orders = st.orders.filter((o, i) => o.status === "new" || i < KEEP.orders); st.fills.length = Math.min(st.fills.length, KEEP.fills); st.closed.length = Math.min(st.closed.length, KEEP.closed); };

export interface PlaceIn { clientId: string; symbol: string; side: "buy" | "sell"; type: "market" | "limit"; qty: number; price?: number | null; reduceOnly?: boolean; sl?: number | null; tp?: number | null; lev?: number; trigger?: number | null }
/** Coloca uma ordem. Mercado executa na hora (com slippage); limite que já cruza executa como taker; senão fica no livro. */
export function place(st: DState, o: PlaceIn, marks: Marks, now = new Date().toISOString()): { order: DOrd; events: DEvent[] } {
  const dup = st.orders.find((x) => x.clientId === o.clientId); if (dup) throw new Error("duplicate clientId");
  const m = marks[o.symbol]; const lev = o.lev ?? st.lev[o.symbol] ?? 10; st.lev[o.symbol] = lev;
  const ord: DOrd = { id: id(st), clientId: o.clientId, symbol: o.symbol, side: o.side, type: o.type, qty: o.qty, price: o.type === "limit" ? o.price ?? null : null, reduceOnly: !!o.reduceOnly,
    status: "new", filled: 0, avg: null, created: now, updated: now, sl: o.sl ?? null, tp: o.tp ?? null, lev, trigger: o.trigger ?? null, dir: o.trigger ? (o.trigger > (marks[o.symbol] ?? 0) ? "up" : "down") : null };
  const reject = (e: string) => { ord.status = "rejected"; ord.error = e; st.orders.unshift(ord); trim(st); return { order: ord, events: [] }; };
  if (!m) return reject("Sem preço agora.");
  const p = pos(st, o.symbol);
  if (ord.reduceOnly && !ord.trigger) { if (!p || (p.side === "long") === (o.side === "buy")) return reject("Sem posição para reduzir."); ord.qty = Math.min(ord.qty, p.size); }
  else if (ord.reduceOnly) { if (!p || (p.side === "long") === (o.side === "buy")) return reject("Sem posição para reduzir."); }
  else {
    const ref = ord.price ?? m; const opening = !p || (p.side === "long") === (o.side === "buy") ? ord.qty : Math.max(0, ord.qty - p.size);
    const need = (opening * ref) / lev + ord.qty * ref * FEE.taker;
    if (opening > 0 && need > metrics(st, marks).available + 1e-9) return reject("Margem insuficiente na conta demo.");
  }
  st.orders.unshift(ord);
  if (ord.trigger) { trim(st); return { order: ord, events: [] }; }   // condicional: espera o gatilho
  const cross = o.type === "market" || (o.side === "buy" ? (ord.price ?? 0) >= m : (ord.price ?? Infinity) <= m);
  const events: DEvent[] = [];
  if (cross) events.push(...fill(st, ord, o.type === "market" ? m * (o.side === "buy" ? 1 + SLIP : 1 - SLIP) : m, FEE.taker, now));
  trim(st); return { order: ord, events };
}
function fill(st: DState, o: DOrd, px: number, fee: number, now: string): DEvent[] {
  const before = pos(st, o.symbol); const reduces = !!before && (before.side === "long") !== (o.side === "buy");
  const pnl = apply(st, o.symbol, o.side, o.qty, px, fee, o.lev, now, o.reduceOnly ? "ordem de redução" : "ordem", o.clientId);
  o.status = "filled"; o.filled = o.qty; o.avg = px; o.updated = now;
  const p = pos(st, o.symbol); if (p && (o.sl !== undefined || o.tp !== undefined) && !o.reduceOnly) { if (o.sl) p.sl = o.sl; if (o.tp) p.tp = o.tp; }
  if (!p) st.orders.forEach((x) => { if (x.status === "new" && x.symbol === o.symbol && x.reduceOnly) { x.status = "cancelled"; x.updated = now; } });   // reduce-only sem posição é cancelada
  return [{ kind: reduces && !p ? "closed" : "filled", symbol: o.symbol, side: o.side, qty: o.qty, price: px, pnl: reduces ? pnl : undefined, orderId: o.clientId }];
}
/** Um passo do mercado: executa limites cruzadas, stop/alvo da posição e liquidação. */
export function step(st: DState, marks: Marks, now = new Date().toISOString()): DEvent[] {
  const ev: DEvent[] = [];
  for (const o of st.orders.filter((x) => x.status === "new" && x.trigger)) {   // condicionais: disparam a mercado quando o preço cruza o gatilho
    const m = marks[o.symbol]; if (!m) continue;
    if (o.dir === "up" ? m >= o.trigger! : m <= o.trigger!) {
      if (o.reduceOnly) { const p = pos(st, o.symbol); if (!p || (p.side === "long") === (o.side === "buy")) { o.status = "cancelled"; o.updated = now; continue; } o.qty = Math.min(o.qty, p.size); }
      ev.push(...fill(st, o, m * (o.side === "buy" ? 1 + SLIP : 1 - SLIP), FEE.taker, now));
    }
  }
  for (const o of st.orders.filter((x) => x.status === "new" && x.type === "limit" && !x.trigger)) {
    const m = marks[o.symbol]; if (!m || o.price == null) continue;
    if (o.side === "buy" ? m <= o.price : m >= o.price) {
      if (o.reduceOnly) { const p = pos(st, o.symbol); if (!p) { o.status = "cancelled"; continue; } o.qty = Math.min(o.qty, p.size); }
      ev.push(...fill(st, o, o.price, FEE.maker, now));
    }
  }
  for (const p of [...st.positions]) {
    const m = marks[p.symbol]; if (!m) continue; const L = p.side === "long";
    const liq = liqPrice(p);
    let px: number | null = null, kind: DEvent["kind"] | null = null;
    const t = p.trail; let trig: number | null = null;
    if (t) { if (!t.armed && (t.act == null || (L ? m >= t.act : m <= t.act))) { t.armed = true; t.best = m; }
      if (t.armed) { t.best = L ? Math.max(t.best, m) : Math.min(t.best, m); trig = L ? t.best - t.dist : t.best + t.dist; } }
    if (L ? m <= liq : m >= liq) { px = liq; kind = "liq"; }
    else if (trig != null && (L ? m <= trig : m >= trig)) { px = trig * (L ? 1 - SLIP : 1 + SLIP); kind = "sl"; }
    else if (p.sl != null && (L ? m <= p.sl : m >= p.sl)) { px = p.sl * (L ? 1 - SLIP : 1 + SLIP); kind = "sl"; }
    else if (p.tp != null && (L ? m >= p.tp : m <= p.tp)) { px = p.tp; kind = "tp"; }
    if (px == null || !kind) continue;
    const size = p.size; const pnl = apply(st, p.symbol, L ? "sell" : "buy", size, px, FEE.taker, p.lev, now, kind === "liq" ? "liquidação" : kind === "sl" ? "stop" : "alvo");
    st.orders.forEach((x) => { if (x.status === "new" && x.symbol === p.symbol && x.reduceOnly) { x.status = "cancelled"; x.updated = now; } });
    ev.push({ kind, symbol: p.symbol, side: p.side, qty: size, price: px, pnl });
  }
  if (st.balance < 0) st.balance = 0;
  if (st.cfd) for (const k of MARKET_IDS) { const mid = marks[markKey(k)], b = st.cfd.mk[k]; if (mid && b && (b.positions.length || b.orders.length)) ev.push(...cfdSave(st, k, tickMarket(cfdOf(st, marks, k), st.cfd, k, mid, Date.parse(now)))); }
  trim(st); return ev;
}
export function cancel(st: DState, by: { clientId?: string; id?: string }, now = new Date().toISOString()): boolean {
  const o = st.orders.find((x) => x.status === "new" && ((by.clientId && x.clientId === by.clientId) || (by.id && x.id === by.id))); if (!o) return false;
  o.status = "cancelled"; o.updated = now; return true;
}
export function setStops(st: DState, symbol: string, sl: number | null | undefined, tp?: number | null) { const p = pos(st, symbol); if (!p) return false; if (sl !== undefined) p.sl = sl; if (tp !== undefined) p.tp = tp; return true; }
export const position = pos;
export function setTrail(st: DState, symbol: string, dist: number | null, act: number | null) { const p = pos(st, symbol); if (!p) return false; p.trail = dist ? { dist, act, armed: false, best: 0 } : null; return true; }
export function setLeverage(st: DState, symbol: string, lev: number, marks: Marks): string | null {
  st.lev[symbol] = lev; const p = pos(st, symbol); if (!p) return null; const old = p.lev; p.lev = lev;
  const mm = metrics(st, marks); if (mm.equity - mm.used - mm.inOrders < 0) { p.lev = old; st.lev[symbol] = old; return "Margem insuficiente para essa alavancagem."; } return null;
}
