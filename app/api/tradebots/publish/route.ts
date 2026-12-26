import { NextResponse } from "next/server";
import { z } from "zod";
import { sameOrigin } from "@/lib/originCheck";
import { getEntitlements } from "@/services/subscription";
import { getSupabase } from "@/lib/supabase/server";
export const runtime = "nodejs";
const Body = z.object({ id: z.string().uuid(), public: z.boolean(), title: z.string().max(60).optional() }).strict();
/** Publica (MAX) ou tira da vitrine um robô seu. */
export async function POST(req: Request) {
  if (!sameOrigin(req)) return NextResponse.json({ error: "forbidden" }, { status: 403 });
  const ent = await getEntitlements(); if (!ent) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  const b = Body.safeParse(await req.json().catch(() => null)); if (!b.success) return NextResponse.json({ error: "invalid" }, { status: 400 });
  const sb = await getSupabase(); if (!sb) return NextResponse.json({ error: "unavailable" }, { status: 503 });
  const { error } = await sb.rpc("tb_publish", { p_id: b.data.id, p_public: b.data.public, p_title: b.data.title ?? null });
  if (error) return NextResponse.json({ error: error.message.includes("publish_plan") ? "publish_plan" : "unavailable", message: error.message.includes("publish_plan") ? "Publicar robôs é exclusivo do plano Max." : "Não foi possível agora." }, { status: error.message.includes("publish_plan") ? 403 : 503 });
  return NextResponse.json({ ok: true });
}
