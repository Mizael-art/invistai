import { NextResponse } from "next/server";
import { z } from "zod";
import { sameOrigin } from "@/lib/originCheck";
import { getEntitlements } from "@/services/subscription";
import { getSupabase } from "@/lib/supabase/server";
import { logAction } from "@/services/security";
export const runtime = "nodejs";
const Body = z.object({ id: z.string().uuid().nullable(), confirmed: z.literal(true) }).strict();
/** Para um robô (ou todos, com id null). O motor cancela as ordens do robô e fecha a posição dele em até 1 minuto. Sempre permitido (reduz risco). */
export async function POST(req: Request) {
  if (!sameOrigin(req)) return NextResponse.json({ error: "forbidden" }, { status: 403 });
  const ent = await getEntitlements(); if (!ent) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  const b = Body.safeParse(await req.json().catch(() => null)); if (!b.success) return NextResponse.json({ error: "invalid" }, { status: 400 });
  const sb = await getSupabase(); if (!sb) return NextResponse.json({ error: "unavailable" }, { status: 503 });
  const { data, error } = await sb.rpc("tb_stop", { p_id: b.data.id }); if (error) return NextResponse.json({ error: "unavailable" }, { status: 503 });
  await logAction(ent.user.id, b.data.id ? "bot_stop" : "bot_stop_all", { detail: `${data ?? 0} robô(s)` });
  return NextResponse.json({ stopping: data ?? 0 });
}
