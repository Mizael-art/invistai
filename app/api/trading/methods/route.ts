import { NextResponse } from "next/server";
import { boxParam, isMethod } from "@/lib/tradeBox";
import { rateLimit } from "@/lib/rateLimit";
import { getSupabase } from "@/lib/supabase/server";
import { getSessionUser } from "@/services/session";

export const runtime = "nodejs"; export const dynamic = "force-dynamic";
interface Row { m: string; side: "long" | "short"; entry: number; stop: number; target: number | null; trail: number | null; opened: number }
/** Trades abertos dos métodos num contrato, para desenhar no gráfico. O banco só entrega para quem tem os métodos ao vivo (Max e administrador). */
export async function GET(req: Request) {
  const no = { headers: { "cache-control": "no-store" } }, me = await getSessionUser(), s = new URL(req.url).searchParams.get("s") ?? ""; if (!me) return NextResponse.json({ error: "unauthorized" }, { status: 401 }); if (!/^[A-Z0-9]{2,20}USDT$/.test(s)) return NextResponse.json({ error: "invalid" }, { status: 400 });
  if (!rateLimit(`mt:${me.id}`, 60, 60_000)) return NextResponse.json({ error: "rate_limited" }, { status: 429 }); const sb = await getSupabase(); if (!sb) return NextResponse.json({ error: "unavailable" }, { status: 503 });
  const { data, error } = await sb.rpc("method_trades", { p_symbol: s }); if (error) return NextResponse.json({ error: "unavailable" }, { status: 503 });
  return NextResponse.json({ list: ((data ?? []) as Row[]).flatMap((t) => (isMethod(t.m) ? [{ m: t.m, tr: boxParam({ side: t.side, entry: t.entry, stop: t.stop, target: t.target, openedAt: t.opened, trail: t.trail }) }] : [])) }, no);
}
