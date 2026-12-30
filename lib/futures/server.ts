import "server-only";
import { srcOf, ivOf, type Iv } from "@/lib/chart/intervals";
import { resample } from "@/lib/chart/strategy";
import { fetchBook, fetchInstruments, fetchKlines, fetchTickers, type Category, type Instrument } from "./market";
/** Base pública da Bybit no servidor. As funções rodam em São Paulo (vercel.json → gru1): IPs dos EUA recebem 403 da Bybit. */
export const PUBLIC_BASE = () => process.env.FUTURES_PUBLIC_URL || process.env.BYBIT_PUBLIC_URL || process.env.BYBIT_BASE_URL || "https://api.bybit.com";
const cache = new Map<string, { at: number; v: unknown }>();
async function cached<T>(key: string, ttl: number, f: () => Promise<T>): Promise<T> {
  const c = cache.get(key); if (c && Date.now() - c.at < ttl) return c.v as T;
  const v = await f(); cache.set(key, { at: Date.now(), v }); return v;
}
export const instruments = (cat: Category) => cached<Instrument[]>(`i:${cat}`, 30 * 60e3, () => fetchInstruments(PUBLIC_BASE(), cat, { cache: "no-store" }));
export const tickers = (cat: Category) => cached(`t:${cat}`, 5e3, () => fetchTickers(PUBLIC_BASE(), cat, { cache: "no-store" }));
export const klines = (cat: Category, s: string, i: string, limit: number, end?: number) => cached(`k:${cat}:${s}:${i}:${limit}:${end ?? ""}`, end ? 60e3 : 3e3, () => fetchKlines(PUBLIC_BASE(), cat, s, i, limit, end, { cache: "no-store" }));
export const book = (cat: Category, s: string) => cached(`b:${cat}:${s}`, 1e3, () => fetchBook(PUBLIC_BASE(), cat, s, 50, { cache: "no-store" }));
/** Velas de qualquer tempo do gráfico completo. 45m e 8h são juntadas de velas menores; segundos têm rota própria. */
export async function klinesIv(cat: Category, s: string, iv: Iv, limit: number, end?: number) {
  const src = srcOf(iv); if (!src) return klines(cat, s, iv, limit, end); const k = Math.round(ivOf(iv).ms / ivOf(src as Iv).ms), stop = end === undefined ? undefined : end + ivOf(iv).ms - 1, need = Math.min(3000, limit * k + k), pages = []; let e = stop;
  for (let left = need; left > 0; left -= 1000) { const d = await klines(cat, s, src, Math.min(1000, Math.max(10, left)), e); if (!d.length) break; pages.unshift(d); e = d[0].t - 1; if (d.length < Math.min(1000, left)) break; }
  const d = pages.flat(), out = resample(d, iv); if (d.length && d[0].t > out[0]?.t) out.shift(); return out.slice(-limit);
}
type Raw = { retCode?: number; result?: { list?: Record<string, string>[] } };
async function pub(path: string, q: Record<string, string>) { const r = await fetch(`${PUBLIC_BASE().replace(/\/$/, "")}${path}?${new URLSearchParams(q)}`, { cache: "no-store", signal: AbortSignal.timeout(10_000) }); if (!r.ok) throw new Error(`http_${r.status}`); const j = (await r.json()) as Raw; if (j.retCode !== 0) throw new Error(`bybit_${j.retCode}`); return j.result?.list ?? []; }
export const recentTrades = (s: string) => cached(`rt:${s}`, 1e3, async () => (await pub("/v5/market/recent-trade", { category: "linear", symbol: s, limit: "1000" })).map((x): [number, number, number, number] => [Number(x.time), Number(x.price), Number(x.size), x.side === "Buy" ? 1 : 0]).filter((x) => x.every(Number.isFinite)).sort((a, b) => a[0] - b[0]));
const PER: Record<string, string> = { "5min": "5min", "15min": "15min", "30min": "30min", "1h": "1h", "4h": "4h", "1d": "1d" };
/** Dados de derivativos da Bybit: interesse aberto, proporção de contas compradas e vendidas e funding pago. */
export const derivatives = (s: string, per: string) => cached(`dv:${s}:${per}`, 60e3, async () => { const p = PER[per] ?? "1h", [oi, ls, fr] = await Promise.all([pub("/v5/market/open-interest", { category: "linear", symbol: s, intervalTime: p, limit: "200" }).catch(() => null), pub("/v5/market/account-ratio", { category: "linear", symbol: s, period: p, limit: "200" }).catch(() => null), pub("/v5/market/funding/history", { category: "linear", symbol: s, limit: "200" }).catch(() => null)]); const f = (l: Record<string, string>[] | null, t: string, v: string) => l?.map((x) => ({ t: Number(x[t]), v: Number(x[v]) })).filter((x) => Number.isFinite(x.t) && Number.isFinite(x.v)).sort((a, b) => a.t - b.t) ?? null; return { oi: f(oi, "timestamp", "openInterest"), ls: ls ? f(ls, "timestamp", "buyRatio") : null, funding: f(fr, "fundingRateTimestamp", "fundingRate"), at: Date.now() }; });
