import { NextResponse } from "next/server";
import { getSupabase } from "@/lib/supabase/server";
import { getSessionUser } from "@/services/session";

export const runtime = "nodejs";
/** Notificações novas desde `after` (para o aviso na tela, como nas corretoras). Só as de mercado e conta. */
export async function GET(req: Request) {
  const u = await getSessionUser(); if (!u) return NextResponse.json({ items: [] }, { status: 401 });
  const after = new URL(req.url).searchParams.get("after"); const t = after && !Number.isNaN(Date.parse(after)) ? new Date(after).toISOString() : new Date(Date.now() - 60e3).toISOString();
  const sb = await getSupabase(); if (!sb) return NextResponse.json({ items: [] }, { status: 503 });
  const { data } = await sb.from("notifications").select("id,kind,category,title,message,target,created_at").eq("user_id", u.id).gt("created_at", t).is("read_at", null)
    .in("category", ["market", "account"]).not("title", "is", null).order("created_at", { ascending: true }).limit(5);
  return NextResponse.json({ items: data ?? [], now: new Date().toISOString() }, { headers: { "cache-control": "no-store" } });
}
