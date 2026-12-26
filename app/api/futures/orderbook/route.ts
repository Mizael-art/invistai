import { NextResponse } from "next/server";
import { book } from "@/lib/futures/server";
import { SYMBOL_RE } from "@/lib/futures/market";
export const runtime = "nodejs";
export async function GET(req: Request) {
  const q = new URL(req.url).searchParams; const s = q.get("symbol") ?? "", cat = q.get("category") === "inverse" ? "inverse" : "linear";
  if (!SYMBOL_RE.test(s)) return NextResponse.json({ error: "invalid" }, { status: 400 });
  try { return NextResponse.json({ ...(await book(cat, s)), source: "Bybit v5 /market/orderbook" }, { headers: { "cache-control": "public, max-age=1" } }); }
  catch { return NextResponse.json({ error: "unavailable" }, { status: 502 }); }
}
