import { NextResponse } from "next/server";
import { getSupabase } from "@/lib/supabase/server";
import { getSessionUser } from "@/services/session";
export const runtime = "nodejs";
/** Painel do bot simulado (somente o dono/admin). Usado pelo site e pelo app do PC. */
export async function GET() {
  if (!(await getSessionUser())) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  const sb = await getSupabase(); if (!sb) return NextResponse.json({ error: "unavailable" }, { status: 503 });
  const { data, error } = await sb.rpc("bot_view"); if (error) return NextResponse.json({ error: /forbidden/.test(error.message) ? "forbidden" : "unavailable" }, { status: /forbidden/.test(error.message) ? 403 : 503 });
  return NextResponse.json(data, { headers: { "cache-control": "no-store" } });
}
