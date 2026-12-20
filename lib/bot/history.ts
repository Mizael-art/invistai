import "server-only";
import { fetchKlines, type Candle, type IntervalKey } from "@/lib/futures/market";
import { PUBLIC_BASE } from "@/lib/futures/server";
const MS: Record<string, number> = { "15": 900e3, "60": 3600e3, "240": 14400e3, D: 864e5 };
/** Histórico longo de velas da Bybit (linear), paginando de 1000 em 1000 para trás. Só velas fechadas. */
export async function history(symbol: string, interval: IntervalKey, bars: number): Promise<Candle[]> {
  const out = new Map<number, Candle>(); let end = Date.now(); const step = MS[interval] ?? 3600e3;
  for (let i = 0; i < Math.ceil(bars / 1000) + 1 && out.size < bars; i++) {
    const page = await fetchKlines(PUBLIC_BASE(), "linear", symbol, interval, 1000, end, { cache: "no-store" });
    if (!page.length) break; for (const c of page) out.set(c.t, c);
    const first = page[0].t; if (first >= end) break; end = first - 1;
  }
  const now = Date.now();
  return [...out.values()].filter((c) => c.t + step <= now).sort((a, b) => a.t - b.t).slice(-bars);
}
