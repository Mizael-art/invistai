export type { Opportunity, Result, Mode, Market } from "@/lib/trading/opportunities";
export interface ConnLite { id: string; exchange: "bybit" | "binance"; label: string; canTrade: boolean; status: string; env: "live" | "testnet"; tradingEnabled: boolean; maxRiskUsd: number; maxLeverage: number }
export const toConnLite = (c: { id: string; exchange: "bybit" | "binance"; label: string; can_trade: boolean; status: string; env?: "live" | "testnet"; trading_enabled?: boolean; max_order_risk_usd?: number | string; max_leverage?: number }): ConnLite =>
  ({ id: c.id, exchange: c.exchange, label: c.label, canTrade: c.can_trade, status: c.status, env: c.env ?? "live", tradingEnabled: !!c.trading_enabled, maxRiskUsd: Number(c.max_order_risk_usd ?? 0), maxLeverage: c.max_leverage ?? 1 });
