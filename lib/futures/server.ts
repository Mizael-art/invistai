import "server-only";
import { fetchBook, fetchInstruments, fetchKlines, fetchTickers, type Category, type Instrument, type IntervalKey } from "./market";
/** Base pública da Bybit no servidor. As funções rodam em São Paulo (vercel.json → gru1): IPs dos EUA recebem 403 da Bybit. */
export const PUBLIC_BASE = () => process.env.FUTURES_PUBLIC_URL || process.env.BYBIT_PUBLIC_URL || process.env.BYBIT_BASE_URL || "https://api.bybit.com";
const cache = new Map<string, { at: number; v: unknown }>();
async function cached<T>(key: string, ttl: number, f: () => Promise<T>): Promise<T> {
  const c = cache.get(key); if (c && Date.now() - c.at < ttl) return c.v as T;
  const v = await f(); cache.set(key, { at: Date.now(), v }); return v;
}
export const instruments = (cat: Category) => cached<Instrument[]>(`i:${cat}`, 30 * 60e3, () => fetchInstruments(PUBLIC_BASE(), cat, { cache: "no-store" }));
export const tickers = (cat: Category) => cached(`t:${cat}`, 5e3, () => fetchTickers(PUBLIC_BASE(), cat, { cache: "no-store" }));
export const klines = (cat: Category, s: string, i: IntervalKey, limit: number, end?: number) => cached(`k:${cat}:${s}:${i}:${limit}:${end ?? ""}`, end ? 60e3 : 3e3, () => fetchKlines(PUBLIC_BASE(), cat, s, i, limit, end, { cache: "no-store" }));
export const book = (cat: Category, s: string) => cached(`b:${cat}:${s}`, 1e3, () => fetchBook(PUBLIC_BASE(), cat, s, 50, { cache: "no-store" }));
