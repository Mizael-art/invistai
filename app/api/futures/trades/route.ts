import { NextResponse } from "next/server";
import { recentTrades } from "@/lib/futures/server";
import { SYMBOL_RE } from "@/lib/futures/market";
export const runtime = "nodejs";
/** Últimos ~1.000 negócios da Bybit, com o lado que agrediu: [hora, preço, quantidade, 1 compra / 0 venda], do mais antigo para o mais novo. */
export async function GET(req: Request) {
  const s = new URL(req.url).searchParams.get("symbol") ?? ""; if (!SYMBOL_RE.test(s)) return NextResponse.json({ error: "invalid" }, { status: 400 });
  try { return NextResponse.json({ symbol: s, trades: await recentTrades(s), source: "Bybit v5 /market/recent-trade" }, { headers: { "cache-control": "no-store" } }); } catch { return NextResponse.json({ error: "unavailable" }, { status: 502 }); }
}
