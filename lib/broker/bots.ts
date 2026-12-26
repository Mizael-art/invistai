import type { SymbolRules } from "./types";
/** Interface mínima que os robôs usam na corretora (Bybit e Binance implementam). Futuros USDT, modo de posição única. */
export interface BotOpenOrder { clientId: string; side: "buy" | "sell"; price: number | null; qty: number; filled: number; reduceOnly: boolean }
export interface BotPosition { side: "long" | "short"; size: number; avg: number; upnl: number; liq: number | null }
export interface BotEx {
  /** Garante margem isolada antes de abrir (Bybit e Binance). A conta demo já é isolada. dry = só confere. */
  isolate?(symbol: string, dry?: boolean): Promise<void>;
  setLeverage(symbol: string, lev: number): Promise<void>;
  order(o: { symbol: string; side: "buy" | "sell"; type: "market" | "limit"; qty: string; price?: string; reduceOnly: boolean; clientId: string }): Promise<string>;
  cancel(symbol: string, clientId: string): Promise<void>;
  open(symbol: string): Promise<BotOpenOrder[]>;
  status(symbol: string, clientId: string): Promise<{ status: string; filled: number; avg: number | null } | null>;
  position(symbol: string): Promise<BotPosition | null>;
  /** Stop da posição inteira na corretora (proteção entre um ciclo e outro). price null remove. */
  setStop(symbol: string, side: "long" | "short", price: string | null, tag: string): Promise<void>;
  mark(symbol: string): Promise<number | null>;
  /** Execuções reais desde `since` (ms), com o ID do cliente — para o P&L real do robô (com as taxas cobradas). Opcional. */
  fills?(symbol: string, since: number): Promise<BotFill[]>;
  rules(symbol: string): Promise<SymbolRules | null>;
}
export interface BotFill { id: string; clientId: string; side: "buy" | "sell"; price: number; qty: number; fee: number; time: number }

/** Robôs seguem a regra da plataforma: nenhuma abertura fora de margem isolada. Confere uma vez por contrato a cada ciclo; ordens que só reduzem nunca são barradas. */
export function alwaysIsolated(ex: BotEx): BotEx {
  if (!ex.isolate) return ex;
  const seen = new Map<string, Promise<void>>(); const need = (s: string) => { let p = seen.get(s); if (!p) seen.set(s, (p = ex.isolate!(s))); return p; };
  return { ...ex, async setLeverage(s, lev) { await need(s); return ex.setLeverage(s, lev); }, async order(o) { if (!o.reduceOnly) await need(o.symbol); return ex.order(o); } };
}
