import { NextResponse } from "next/server";
import { getSupabase } from "@/lib/supabase/server";
import { getSessionUser } from "@/services/session";
export const runtime = "nodejs";
/** Histórico de ações da própria conta (ordens, TP/SL, robôs, limites, 2FA). */
export async function GET() {
  const u = await getSessionUser(); if (!u) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  const sb = await getSupabase(); if (!sb) return NextResponse.json({ error: "unavailable" }, { status: 503 });
  const { data } = await sb.from("action_log").select("id,at,kind,ok,account,symbol,detail,device").eq("user_id", u.id).order("at", { ascending: false }).limit(100);
  return NextResponse.json({ items: data ?? [] }, { headers: { "cache-control": "no-store" } });
}
