import { NextResponse } from "next/server";
import { getSupabase } from "@/lib/supabase/server";
export const runtime = "nodejs";
/** Vitrine de robôs públicos (qualquer visitante). Desempenho real dos robôs em execução nas contas dos criadores. */
export async function GET(req: Request) {
  const t = new URL(req.url).searchParams.get("type"); const type = t && ["grid", "dca", "combo"].includes(t) ? t : null;
  const sb = await getSupabase(); if (!sb) return NextResponse.json({ error: "unavailable" }, { status: 503 });
  const { data, error } = await sb.rpc("tb_public", { p_type: type }); if (error) return NextResponse.json({ error: "unavailable" }, { status: 503 });
  return NextResponse.json({ bots: data ?? [] }, { headers: { "cache-control": "no-store" } });
}
