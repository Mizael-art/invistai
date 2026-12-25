"use client";
import { useSyncExternalStore } from "react";

// Uma consulta de preços para todas as calls da tela, a cada 10 s, só enquanto houver call visível.
let px: Map<string, number> = new Map(); const EMPTY = px; const subs = new Set<() => void>(); let timer: ReturnType<typeof setInterval> | undefined;
/** Consulta os preços agora. Devolve o mapa novo, ou null se a consulta falhar (o último preço conhecido continua na tela). */
export const pullPrices = async (): Promise<Map<string, number> | null> => {
  try { const j = (await (await fetch("/api/futures/tickers")).json()) as { tickers?: { symbol: string; last: number | null }[] }; if (!j.tickers) return null;
    px = new Map(j.tickers.flatMap((t) => (t.last ? [[t.symbol, t.last] as [string, number]] : []))); subs.forEach((f) => f()); return px; } catch { return null; }
};
const tick = () => { if (document.visibilityState === "visible") void pullPrices(); };
const sub = (f: () => void) => { subs.add(f); if (!timer) { tick(); timer = setInterval(tick, 10_000); } return () => { subs.delete(f); if (!subs.size) { clearInterval(timer); timer = undefined; } }; };
const none = () => () => undefined;
/** Último preço do contrato na Bybit; null enquanto carrega ou quando não há contrato. */
export function useLivePrice(symbol: string | null): number | null {
  const map = useSyncExternalStore(symbol ? sub : none, () => px, () => EMPTY); return symbol ? map.get(symbol) ?? null : null;
}
