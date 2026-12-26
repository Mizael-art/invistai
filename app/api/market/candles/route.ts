import { NextResponse } from "next/server";
import { z } from "zod";
import { rateLimit } from "@/lib/rateLimit";
import { cryptoProvider } from "@/lib/engine/providers";
import { EngineError } from "@/lib/engine/types";

export const runtime = "nodejs";
/** Velas OHLC públicas (Binance) para desenhar setups no gráfico. Sem dados de usuário. */
const Q = z.object({ symbol: z.string().regex(/^[A-Za-z0-9]{2,20}$/), tf: z.enum(["5m", "15m", "1h", "4h", "1d", "1w"]), limit: z.coerce.number().int().min(20).max(300) });
export async function GET(req: Request) {
  const ip = (req.headers.get("x-forwarded-for") || "").split(",")[0].trim() || "local";
  if (!rateLimit(`cdl:${ip}`, 60, 60_000)) return NextResponse.json({ error: "rate_limited" }, { status: 429 });
  const u = new URL(req.url); const p = Q.safeParse({ symbol: u.searchParams.get("symbol"), tf: u.searchParams.get("tf"), limit: u.searchParams.get("limit") ?? "120" });
  if (!p.success) return NextResponse.json({ error: "invalid" }, { status: 400 });
  const sym = cryptoProvider.resolve(p.data.symbol); if (!sym) return NextResponse.json({ error: "unknown_symbol" }, { status: 404 });
  try { const s = await cryptoProvider.candles(sym, p.data.tf, p.data.limit); return NextResponse.json({ symbol: s.symbol, tf: s.tf, candles: s.candles, source: s.source, fetchedAt: s.fetchedAt }); }
  catch (e) { return NextResponse.json({ error: e instanceof EngineError ? e.code : "unavailable" }, { status: 503 }); }
}
