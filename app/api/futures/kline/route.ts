import { NextResponse } from "next/server";
import { klinesIv } from "@/lib/futures/server";
import { SYMBOL_RE } from "@/lib/futures/market";
import { isIv, isSec } from "@/lib/chart/intervals";
export const runtime = "nodejs";
export async function GET(req: Request) {
  const q = new URL(req.url).searchParams; const s = q.get("symbol") ?? "", i = q.get("interval") ?? "15", cat = q.get("category") === "inverse" ? "inverse" : "linear";
  const end = Number(q.get("end") ?? 0) || undefined, limit = Math.min(1000, Math.max(10, Number(q.get("limit") ?? 500) || 500));
  if (!SYMBOL_RE.test(s) || !isIv(i) || isSec(i)) return NextResponse.json({ error: "invalid" }, { status: 400 });
  try { return NextResponse.json({ symbol: s, interval: i, candles: await klinesIv(cat, s, i, limit, end), source: "Bybit v5 /market/kline" }, { headers: { "cache-control": end ? "public, max-age=60" : "public, max-age=2" } }); }
  catch { return NextResponse.json({ error: "unavailable" }, { status: 502 }); }
}
