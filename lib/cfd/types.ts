/** Simulador do Nasdaq 100: tipos. Nada aqui fala com corretora nem pede chave. */
import type { MarketId } from "./markets";
export type BrokerId = "tradovate" | "fpmarkets" | "exness";
/** De onde vem um número: confirmado na fonte oficial, variável de mercado, estimado por nós ou ainda sem confirmação. */
export type Trust = "confirmed" | "variable" | "estimated" | "pending" | "edited";
export interface Num { /** null = desconhecido; o cálculo que depender dele fica incompleto */ v: number | null; trust: Trust; src?: string; note?: string }
export type NumKey = "pointValue" | "tick" | "minQty" | "stepQty" | "maxQty" | "commission" | "exchangeFee" | "clearingFee" | "spread" | "marginDay" | "marginNight" | "marginPct" | "stopOutPct" | "liquidationFee" | "swapLong" | "swapShort";
export interface Fact { t: string; trust: Trust; src?: string }
export interface Broker {
  id: BrokerId; market: MarketId; name: string; symbol: string; kind: "future" | "cfd"; account: string; unit: string; units: string; currency: "USD"; checkedAt: string;
  /** US$ por ponto por contrato ou lote; margem fixa por contrato OU em % do valor da posição. Taxas são por lado e por unidade. */
  n: Record<NumKey, Num>;
  /** Custos da conta que não são de uma operação, aceitação no Brasil, API e regras. */
  facts: Fact[];
}
export type Side = "long" | "short";
export interface Quote { t: number; mid: number; bid: number; ask: number }
export interface Costs { spreadPts: number | null; spread: number | null; commIn: number | null; commOut: number | null; fees: number | null; slip: number; swap: number | null; other: number; total: number | null; complete: boolean; missing: string[] }
export interface Settings { capital: number; /** % do saldo que a operação pode perder no stop, já com custos */ riskPct: number; /** pontos por lado */ slip: number; /** quantas vezes o spread cresce no cenário nervoso */ stress: number; stressed: boolean; over: Partial<Record<BrokerId, Partial<Record<NumKey, number | null>>>> }
export interface Position { id: string; side: Side; qty: number; t: number; mid: number; fill: number; sl: number | null; tp: number | null; /** já debitado do saldo na abertura */ commIn: number; feesIn: number; spreadIn: number; slipIn: number; swap: number; nights: number; missing: string[] }
export interface Order { id: string; side: Side; qty: number; type: "limit" | "stop"; price: number; sl: number | null; tp: number | null; t: number }
export interface Trade { id: string; broker: BrokerId; market: MarketId; side: Side; qty: number; t0: number; t1: number; in: number; out: number; gross: number; spread: number; slip: number; comm: number; fees: number; swap: number; other: number; net: number; balance: number; reason: string; source: string; complete: boolean; /** quando foi fechada no relógio de verdade: no histórico, t1 é a hora da vela */ done: number }
export interface Account { initial: number; balance: number; positions: Position[]; orders: Order[]; trades: Trade[]; log: { t: number; text: string }[]; lastT: number; /** resto da conta demo (cripto): resultado aberto e margem presa. O saldo é um só */ outside?: { open: number; used: number } }
