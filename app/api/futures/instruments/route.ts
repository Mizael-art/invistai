import { NextResponse } from "next/server";
import { instruments } from "@/lib/futures/server";
export const runtime = "nodejs";
/** Catálogo dinâmico de contratos (Bybit). ?category=linear|inverse */
export async function GET(req: Request) {
  const cat = new URL(req.url).searchParams.get("category") === "inverse" ? "inverse" : "linear";
  try { const list = await instruments(cat); return NextResponse.json({ category: cat, instruments: list, source: "Bybit v5 /market/instruments-info", fetchedAt: new Date().toISOString() }, { headers: { "cache-control": "public, max-age=300" } }); }
  catch (e) { return NextResponse.json({ error: "unavailable", detail: String((e as Error).message).slice(0, 40) }, { status: 502 }); }
}
