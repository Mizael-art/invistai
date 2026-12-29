"use client";
import { useSyncExternalStore } from "react";
import type { Instrument, Ticker } from "@/lib/futures/market";
/** Catálogo e preços da Bybit, buscados uma vez só para a página inteira (até quatro gráficos e o painel lateral). */
interface M { inst: Instrument[]; tk: Map<string, Ticker>; err: boolean }
let m: M = { inst: [], tk: new Map(), err: false }; const subs = new Set<() => void>(); let timer: ReturnType<typeof setInterval> | null = null; const empty: M = { inst: [], tk: new Map(), err: false };
const set = (p: Partial<M>) => { m = { ...m, ...p }; subs.forEach((f) => f()); };
const loadInst = () => fetch("/api/futures/instruments").then((r) => (r.ok ? r.json() : Promise.reject())).then((j: { instruments: Instrument[] }) => set({ err: false, inst: j.instruments.filter((i) => i.quote === "USDT" && i.settle === "USDT" && i.contractType === "LinearPerpetual" && i.status === "Trading") })).catch(() => set({ err: true }));
const tick = () => { if (document.visibilityState !== "visible") return; if (!m.inst.length) void loadInst(); void fetch("/api/futures/tickers").then((r) => r.json()).then((j: { tickers?: Ticker[] }) => { if (j.tickers) set({ tk: new Map(j.tickers.map((t) => [t.symbol, t])) }); }).catch(() => {}); };
const sub = (f: () => void) => { subs.add(f); if (!timer) { tick(); timer = setInterval(tick, 6000); } return () => { subs.delete(f); if (!subs.size && timer) { clearInterval(timer); timer = null; } }; };
export const useMarket = () => useSyncExternalStore(sub, () => m, () => empty);
export const read = <T,>(k: string, f: T): T => { try { const v = localStorage.getItem(k); return v === null ? f : (JSON.parse(v) as T); } catch { return f; } };
/** Devolve falso quando o aparelho não deixa guardar (memória cheia ou bloqueada). */
export const write = (k: string, v: unknown) => { try { localStorage.setItem(k, JSON.stringify(v)); return true; } catch { return false; } };
export const price = (v: number, dp: number) => v.toLocaleString("pt-BR", { minimumFractionDigits: dp, maximumFractionDigits: dp });
export const pctTxt = (v: number) => `${v >= 0 ? "+" : "−"}${Math.abs(v).toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}%`;
export const autoDp = (v: number) => (v >= 1000 ? 2 : v >= 1 ? 4 : 6);
