import { NextResponse } from "next/server";
import { z } from "zod";
import { tickers } from "@/lib/futures/server";
import { matchIcons, type IconRow } from "@/lib/coins";
export const runtime = "nodejs"; export const maxDuration = 30;
const PAGES = 4;   // 1000 maiores moedas por capitalização
const Rows = z.array(z.object({ symbol: z.string(), image: z.string(), current_price: z.number().nullable() }));

/** Mapa moeda → logo dos contratos da Bybit. Muda pouco: a lista fica 1 dia em cache; se vier incompleta, tenta de novo em 10 min. */
export async function GET() {
  const base = process.env.COINGECKO_BASE_URL || "https://api.coingecko.com/api/v3"; const headers: Record<string, string> = { accept: "application/json" };
  if (process.env.COINGECKO_API_KEY) headers["x-cg-demo-api-key"] = process.env.COINGECKO_API_KEY;
  const rows: IconRow[] = []; let got = 0;
  for (let p = 1; p <= PAGES; p++) {
    try {
      const r = await fetch(`${base}/coins/markets?vs_currency=usd&order=market_cap_desc&per_page=250&page=${p}&sparkline=false`, { headers, next: { revalidate: 86400 }, signal: AbortSignal.timeout(6000) });
      if (!r.ok) continue; const j = Rows.safeParse(await r.json()); if (!j.success) continue;
      got++; rows.push(...j.data.map((x) => ({ symbol: x.symbol, image: x.image, price: x.current_price })));
    } catch { /* página indisponível: segue com as outras */ }
  }
  try {
    const tk = await tickers("linear");
    const icons = matchIcons(tk.filter((t) => t.symbol.endsWith("USDT")).map((t) => ({ base: t.symbol.slice(0, -4), price: t.last })), rows);
    const cc = got === PAGES ? "public, max-age=3600, s-maxage=86400, stale-while-revalidate=604800" : got ? "public, max-age=300, s-maxage=600" : "no-store";
    return NextResponse.json({ icons, complete: got === PAGES, source: "CoinGecko" }, { headers: { "cache-control": cc } });
  } catch { return NextResponse.json({ icons: {}, complete: false }, { status: 502, headers: { "cache-control": "no-store" } }); }
}
