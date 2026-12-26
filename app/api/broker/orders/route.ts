import { NextResponse } from "next/server";
import { getSupabase } from "@/lib/supabase/server";
import { getSessionUser } from "@/services/session";
import { ORDER_COLS } from "@/services/broker";

export const runtime = "nodejs";
/** Histórico das ordens enviadas pela TRADEON (site e Radar), mais recentes primeiro. */
export async function GET() {
  const u = await getSessionUser(); if (!u) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  const sb = await getSupabase(); if (!sb) return NextResponse.json({ error: "unavailable" }, { status: 503 });
  const { data, error } = await sb.from("broker_orders").select(ORDER_COLS).order("created_at", { ascending: false }).limit(100);
  return error ? NextResponse.json({ error: "unavailable" }, { status: 503 }) : NextResponse.json({ orders: data }, { headers: { "cache-control": "no-store" } });
}
