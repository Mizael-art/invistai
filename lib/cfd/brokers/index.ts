import type { MarketId } from "../markets";
import type { Broker, BrokerId, NumKey, Settings } from "../types";
import { exness } from "./exness";
import { fpmarkets } from "./fpmarkets";
import { tradovate } from "./tradovate";
export const BROKERS: Record<BrokerId, Record<MarketId, Broker>> = { tradovate, fpmarkets, exness };
export const IDS: BrokerId[] = ["tradovate", "fpmarkets", "exness"];
export const LABEL: Record<NumKey, string> = { pointValue: "Valor de cada 1,00 no preço (US$)", tick: "Tick (no preço)", minQty: "Volume mínimo", stepQty: "Incremento de volume", maxQty: "Volume máximo", commission: "Comissão por lado (US$)", exchangeFee: "Taxa de bolsa e NFA por lado (US$)", clearingFee: "Taxa de clearing por lado (US$)", spread: "Spread estimado (no preço)", marginDay: "Margem no dia (US$)", marginNight: "Margem para a noite (US$)", marginPct: "Margem (% da posição)", stopOutPct: "Fechamento forçado (% da margem)", liquidationFee: "Taxa de liquidação (US$)", swapLong: "Noite comprado (US$ por unidade)", swapShort: "Noite vendido (US$ por unidade)" };
/** Fica fora da edição o que não existe naquele tipo de contrato. */
export const keysOf = (b: Broker): NumKey[] => (Object.keys(b.n) as NumKey[]).filter((k) => (b.kind === "future" ? k !== "marginPct" : k !== "marginDay" && k !== "marginNight"));
/** Corretora com os valores que a pessoa editou por cima. O arquivo oficial nunca muda. */
export function brokerOf(id: BrokerId, s: Pick<Settings, "over">, market: MarketId = "NAS100"): Broker { const b = BROKERS[id][market], o = s.over[id]; if (!o) return b; const n = { ...b.n }; for (const k of Object.keys(o) as NumKey[]) n[k] = { v: o[k] ?? null, trust: "edited", note: `Editado por você. Valor pesquisado: ${b.n[k].v?.toLocaleString("pt-BR", { maximumFractionDigits: 4 }) ?? "desconhecido"}` }; return { ...b, n }; }
