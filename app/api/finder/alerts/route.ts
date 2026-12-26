import { NextResponse } from "next/server";
import { z } from "zod";
import { sameOrigin } from "@/lib/originCheck";
import { getSupabase } from "@/lib/supabase/server";
import { getEntitlements } from "@/services/subscription";
import { isAdmin } from "@/services/calls";
import { can } from "@/lib/plans";

const Body = z.object({ inapp: z.boolean(), push: z.boolean(), min_quality: z.number().int().min(55).max(100) }).strict();
/** Preferências de alerta do Achador (do próprio usuário; RLS garante que só grava a linha dele). */
export async function PUT(req: Request) {
  if (!sameOrigin(req)) return NextResponse.json({ error: "forbidden" }, { status: 403 });
  const ent = await getEntitlements(); if (!ent) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  if (!can(ent.plan, "calls") && !(await isAdmin())) return NextResponse.json({ error: "plan_required" }, { status: 403 });
  const b = Body.safeParse(await req.json().catch(() => null)); if (!b.success) return NextResponse.json({ error: "invalid" }, { status: 400 });
  const sb = await getSupabase(); if (!sb) return NextResponse.json({ error: "unavailable" }, { status: 503 });
  const { error } = await sb.from("finder_alerts").upsert({ user_id: ent.user.id, ...b.data, updated_at: new Date().toISOString() }, { onConflict: "user_id" });
  return error ? NextResponse.json({ error: "unavailable" }, { status: 503 }) : NextResponse.json({ ok: true });
}
