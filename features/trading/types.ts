export type { Opportunity, Result, Mode, Market } from "@/lib/trading/opportunities";
export interface ConnLite { id: string; exchange: "bybit" | "binance"; label: string; canTrade: boolean; status: string }
