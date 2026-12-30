"use client";
import type { Candle } from "@/lib/futures/market";
import { ivOf, type Iv } from "@/lib/chart/intervals";
import type { Job, Out } from "@/lib/lab/jobs";
export class JobError extends Error { constructor(m: string, public line?: number) { super(m); } }
export interface Running<T> { done: Promise<T>; cancel: () => void }
export function start<K extends Job["k"]>(job: Extract<Job, { k: K }>, onProgress?: (done: number, all: number, best?: unknown) => void): Running<Out[K]> {
  const w = new Worker(new URL("./worker.ts", import.meta.url)); let stop: (e: Error) => void = () => {}; const done = new Promise<Out[K]>((ok, bad) => { stop = bad; w.onmessage = (e) => { const m = e.data as { t: string; done: number; all: number; best?: unknown; out: Out[K]; m: string; l?: number }; if (m.t === "p") onProgress?.(m.done, m.all, m.best); else { w.terminate(); if (m.t === "ok") ok(m.out); else bad(new JobError(m.m, m.l)); } }; w.onerror = () => { w.terminate(); bad(new JobError("O cálculo parou por um erro interno.")); }; w.postMessage(job); });
  return { done, cancel: () => { w.terminate(); stop(new JobError("cancelado")); } };
}
const kept = new Map<string, { at: number; v: Candle[] }>();
/** Baixa o histórico em páginas de 1.000 velas fechadas. `n` velas ou o que existir. */
export async function loadCandles(symbol: string, iv: Iv, n: number, onProgress?: (done: number, all: number) => void, alive: () => boolean = () => true): Promise<Candle[]> {
  const { ms } = ivOf(iv), key = `${symbol}:${iv}`, had = kept.get(key); if (had && had.v.length >= n && Date.now() - had.at < Math.min(ms, 6e5)) return had.v.slice(-n);
  const now = Date.now(), pages = Math.ceil(n / 1000), got: Candle[][] = new Array(pages).fill(null); let next = 0, done = 0, ended = pages;
  const get = async (k: number) => { const end = now - k * 1000 * ms, q = new URLSearchParams({ symbol, interval: iv, limit: "1000", ...(k ? { end: String(end) } : {}) }); for (let t = 0; ; t++) { const r = await fetch(`/api/futures/kline?${q}`).catch(() => null); if (r?.ok) return ((await r.json()) as { candles: Candle[] }).candles; if (t >= 3) throw new JobError("A Bybit não respondeu a tempo. Tente de novo."); await new Promise((ok) => setTimeout(ok, 500 * 2 ** t)); } };
  await Promise.all(Array.from({ length: Math.min(4, pages) }, async () => { while (next < ended && alive()) { const k = next++; got[k] = await get(k); done++; if (got[k].length < 900) ended = Math.min(ended, k + 1); onProgress?.(done, pages); } }));
  if (!alive()) throw new JobError("cancelado"); const m = new Map<number, Candle>(); for (const p of got) if (p) for (const c of p) if (c.t + ms <= now) m.set(c.t, c); const v = [...m.values()].sort((a, b) => a.t - b.t); if (!v.length) throw new JobError("Não há velas desta moeda neste tempo."); kept.set(key, { at: now, v }); if (kept.size > 12) kept.delete(kept.keys().next().value!); return v.slice(-n);
}
