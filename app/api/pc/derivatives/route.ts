import { NextResponse } from "next/server";
import { derivatives } from "@/lib/futures/server";
import { SYMBOL_RE } from "@/lib/futures/market";
export const runtime = "nodejs";
export async function GET(req: Request) { const q = new URL(req.url).searchParams, s = q.get("symbol") ?? ""; if (!SYMBOL_RE.test(s)) return NextResponse.json({ error: "invalid" }, { status: 400 }); try { return NextResponse.json({ symbol: s, ...(await derivatives(s, q.get("per") ?? "1h")), source: "Bybit v5" }, { headers: { "cache-control": "public, max-age=30" } }); } catch { return NextResponse.json({ error: "unavailable" }, { status: 502 }); } }
