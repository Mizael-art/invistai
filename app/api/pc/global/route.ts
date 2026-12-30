import { NextResponse } from "next/server";
import { fetchGlobal } from "@/services/market/coingecko";
export const runtime = "nodejs";
let kept: { at: number; v: object } | null = null;
/** Capitalização total e dominância, do CoinGecko (a mesma fonte do resto do app), guardadas por 10 minutos. */
export async function GET() { if (!kept || Date.now() - kept.at > 6e5) try { kept = { at: Date.now(), v: { ...(await fetchGlobal()), source: "CoinGecko", at: Date.now() } }; } catch { if (!kept) return NextResponse.json({ error: "unavailable" }, { status: 502 }); } return NextResponse.json(kept.v, { headers: { "cache-control": "public, max-age=120" } }); }
