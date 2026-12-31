/** Modelo normalizado de conta de corretora (independente do provedor). Valores em USD quando a corretora informa. */
export type Exchange = "bybit" | "binance" | "demo";
export const EXCHANGES: { id: Exchange; name: string; docs: string }[] = [
  { id: "bybit", name: "Bybit", docs: "https://www.bybit.com/app/user/api-management" },
  { id: "binance", name: "Binance", docs: "https://www.binance.com/pt-BR/my/settings/api-management" },
];
export interface Permissions { read: boolean; spotTrade: boolean; futuresTrade: boolean; withdraw: boolean; ipRestricted: boolean; expiresAt: string | null }
export interface Balance { asset: string; total: number; free: number; usdValue: number | null; account: string }
export interface Position { symbol: string; side: "long" | "short"; size: number; entry: number; mark: number | null; pnl: number | null; pnlPct: number | null; leverage: number | null; liq: number | null; tp: number | null; sl: number | null; trail?: number | null; marginMode?: "cross" | "isolated" | null; margin?: number | null; value: number | null; market: string }
export interface OpenOrder { id: string; symbol: string; side: "buy" | "sell"; type: string; price: number | null; qty: number; filled: number; reduceOnly: boolean; createdAt: string; market: string }
export interface Trade { id: string; symbol: string; side: "buy" | "sell"; price: number; qty: number; fee: number | null; feeAsset: string | null; time: string; market: string }
export interface ClosedPnl { symbol: string; side: "long" | "short"; qty: number; entry: number | null; exit: number | null; pnl: number; time: string; market: string }
export interface AccountSnapshot {
  exchange: Exchange; fetchedAt: string; permissions: Permissions;
  equityUsd: number | null; availableUsd: number | null; unrealizedPnlUsd: number | null; realizedPnl7dUsd: number | null;
  balances: Balance[]; positions: Position[]; openOrders: OpenOrder[]; trades: Trade[]; closedPnl: ClosedPnl[];
  errors: { section: string; code: string }[];
  /** demo: posições e ordens de CFD/Forex, que ficam na aba própria mas usam o mesmo saldo */ cfdOpen?: number;
  /** Lucro ou perda já fechado desde o começo da conta, quando a corretora informa. */
  realizedAllUsd?: number | null;
  /** Margem isolada: na conta inteira (true/false) ou só nestes contratos (lista). */
  isolated?: boolean | string[];
}
/** A margem está cruzada e não dá para passar para isolada agora (posição ou ordem aberta, ou recusa da corretora). Nada é enviado. */
export class IsolatedBlocked extends Error { constructor(public reason: string) { super(reason); } }
export class BrokerError extends Error {
  constructor(public code: "invalid_key" | "permission_denied" | "ip_not_allowed" | "rate_limited" | "unavailable" | "invalid_response" | "withdraw_enabled" | "read_disabled", msg?: string) { super(msg ?? code); }
}
export type Env = "live" | "testnet";
export interface Creds { apiKey: string; apiSecret: string; env?: Env }
/** Ordem de futuros perpétuos USDT (modo de posição única). Stop-loss opcional: sem ele, a perda para na margem, porque toda abertura é em margem isolada (lib/broker/risk.ts). */
/** type "conditional": ordem a mercado disparada quando o preço de marcação cruza `price` (gatilho). reduceOnly só para TP/SL parcial. */
export interface OrderReq { symbol: string; side: "long" | "short"; type: "market" | "limit" | "conditional"; qty: number; price: number | null; reduceOnly?: boolean; stopLoss: number | null; takeProfit: number | null; leverage: number; clientId: string }
export type OrderStatus = "accepted" | "filled" | "partially_filled" | "rejected" | "cancelled" | "unknown";
export interface OrderResult { status: OrderStatus; exchangeOrderId: string | null; avgPrice: number | null; filledQty: number | null; error: string | null; protection: "attached" | "placed" | "failed" | null }
export interface SymbolRules { qtyStep: number; minQty: number; minNotional: number; tickSize: number; maxLeverage: number }
export class ExchangeReject extends Error { constructor(public reason: string) { super(reason); } }
export const num = (v: unknown): number | null => { const n = typeof v === "number" ? v : typeof v === "string" && v.trim() !== "" ? Number(v) : NaN; return Number.isFinite(n) ? n : null; };
export const iso = (ms: unknown): string => { const n = num(ms); return n ? new Date(n).toISOString() : new Date(0).toISOString(); };
