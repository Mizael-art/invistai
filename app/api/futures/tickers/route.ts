import { NextResponse } from "next/server";
import { tickers } from "@/lib/futures/server";
export const runtime = "nodejs";
export async function GET(req: Request) {
  const cat = new URL(req.url).searchParams.get("category") === "inverse" ? "inverse" : "linear";
  try { return NextResponse.json({ category: cat, tickers: await tickers(cat), source: "Bybit v5 /market/tickers", fetchedAt: new Date().toISOString() }, { headers: { "cache-control": "public, max-age=5" } }); }
  catch { return NextResponse.json({ error: "unavailable" }, { status: 502 }); }
}
