/** Os mercados de CFD/Forex dentro da conta demo do app: um saldo só com a cripto. Cada mercado tem o seu livro; o motor trabalha um por vez e enxerga o resto como "fora". */
import { brokerOf } from "./brokers";
import { DEFAULTS, live, net, newAccount, quote, tick, used } from "./engine";
import { isMarket, MARKETS, MARKET_IDS, type MarketId } from "./markets";
import type { Account, BrokerId, Order, Position, Settings, Trade } from "./types";
export interface Book { positions: Position[]; orders: Order[]; trades: Trade[]; log: { t: number; text: string }[]; lastT: number }
export interface CfdState { broker: BrokerId | null; risk: number; mk: Partial<Record<MarketId, Book>> }
/** Chave do preço de cada mercado na lista de preços da demo. */
export const markKey = (m: MarketId) => `@${m}`; export const SRC = (m: MarketId) => `${MARKETS[m].src.replace("USDT", "")} Bybit ao vivo`;
const KEEP = 120;
export const newCfd = (): CfdState => ({ broker: null, risk: DEFAULTS.riskPct, mk: {} }), newBook = (): Book => ({ positions: [], orders: [], trades: [], log: [], lastT: 0 });
export const cfdSettings = (n: Pick<CfdState, "risk">, m: MarketId): Settings => ({ ...DEFAULTS, riskPct: n.risk, slip: MARKETS[m].slip });
export const cfdBroker = (n: Pick<CfdState, "broker">, m: MarketId) => brokerOf(n.broker ?? "exness", DEFAULTS, m);
export const openCount = (n: CfdState | undefined) => (n ? MARKET_IDS.reduce((x, m) => x + (n.mk[m]?.positions.length ?? 0) + (n.mk[m]?.orders.length ?? 0), 0) : 0);
/** Resultado aberto e margem de CFD/Forex; `skip` tira um mercado da soma. */
export function cfdParts(n: CfdState | undefined, marks: Record<string, number>, skip?: MarketId): { open: number; used: number } { let open = 0, u = 0; if (n) for (const m of MARKET_IDS) { const k = n.mk[m]; if (m === skip || !k?.positions.length) continue; const b = cfdBroker(n, m), s = cfdSettings(n, m), mid = marks[markKey(m)], a = accountOf(n, m, 0); u += used(a, b); if (mid) for (const p of k.positions) open += live(p, b, s, quote(b, s, mid, k.lastT)).price; } return { open, used: u }; }
export function accountOf(n: CfdState, m: MarketId, balance: number, outside?: Account["outside"], initial = balance): Account { const k = n.mk[m] ?? newBook(); return { ...newAccount(initial), balance, /* contas antigas podiam ter várias do mesmo lado: viram uma */ positions: net(k.positions), orders: k.orders, trades: k.trades, log: k.log, lastT: k.lastT, outside }; }
/** Guarda o livro de volta e devolve só os fechamentos novos. */
export function store(n: CfdState, m: MarketId, a: Account): { cfd: CfdState; fresh: Trade[] } { const old = new Set((n.mk[m]?.trades ?? []).map((t) => t.id)); return { cfd: { ...n, mk: { ...n.mk, [m]: { positions: a.positions, orders: a.orders, trades: a.trades.slice(-KEEP), log: a.log.slice(0, 20), lastT: a.lastT } } }, fresh: a.trades.filter((t) => !old.has(t.id)) }; }
export const tickMarket = (a: Account, n: CfdState, m: MarketId, mid: number, t: number) => { const b = cfdBroker(n, m), s = cfdSettings(n, m); return tick(a, b, s, quote(b, s, mid, t), SRC(m)); };
export { isMarket, MARKET_IDS, type MarketId };
