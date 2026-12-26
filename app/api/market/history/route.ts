import { NextResponse } from "next/server";
import { z } from "zod";
import { rateLimit } from "@/lib/rateLimit";
import { EngineError } from "@/lib/engine/types";
import { isPeriod, priceHistory } from "@/lib/market/history";

export const runtime = "nodejs";
/** Histórico de preço para o gráfico principal (dados públicos; sem dados de usuário). Limitado por IP. */
const Q = z.object({ symbol: z.string().trim().regex(/^[A-Za-z0-9]{2,20}$/), period: z.string().refine(isPeriod) });
export async function GET(req: Request) {
  const ip = (req.headers.get("x-forwarded-for") || "").split(",")[0].trim() || "local";
  if (!rateLimit(`hist:${ip}`, 40, 60_000)) return NextResponse.json({ error: "rate_limited" }, { status: 429 });
  const u = new URL(req.url); const p = Q.safeParse({ symbol: u.searchParams.get("symbol") ?? "", period: u.searchParams.get("period") ?? "" });
  if (!p.success) return NextResponse.json({ error: "invalid" }, { status: 400 });
  try {
    const h = await priceHistory(p.data.symbol, p.data.period as Parameters<typeof priceHistory>[1]);
    return NextResponse.json(h, { headers: { "cache-control": "public, s-maxage=60, stale-while-revalidate=120" } });
  } catch (e) {
    const code = e instanceof EngineError ? e.code : "unavailable";
    return NextResponse.json({ error: code }, { status: code === "unknown_symbol" ? 404 : code === "rate_limited" ? 429 : 503 });
  }
}
