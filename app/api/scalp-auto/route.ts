import { NextResponse } from "next/server";
import { z } from "zod";
import { sameOrigin } from "@/lib/originCheck";
import { getSupabase } from "@/lib/supabase/server";
import { getSessionUser } from "@/services/session";
import { logAction } from "@/services/security";

const Body = z.object({ id: z.string().uuid(), on: z.boolean(), maxRiskUsd: z.number().min(1).max(100_000).optional() }).strict(), KNOWN = ["scalp_real_locked", "not_found", "invalid"];
/** Scalp na conta demo: liga ou desliga. O banco recusa conta real. */
export async function POST(req: Request) {
  if (!sameOrigin(req)) return NextResponse.json({ error: "forbidden" }, { status: 403 });
  const me = await getSessionUser(); if (!me) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  const b = Body.safeParse(await req.json().catch(() => null)); if (!b.success) return NextResponse.json({ error: "invalid" }, { status: 400 });
  const sb = await getSupabase(); if (!sb) return NextResponse.json({ error: "unavailable" }, { status: 503 });
  const { error } = await sb.rpc("scalp_auto_set", { p_id: b.data.id, p_on: b.data.on, p_max_risk: b.data.maxRiskUsd ?? null });
  if (error) { const code = KNOWN.find((k) => error.message.includes(k)) ?? "unavailable"; return NextResponse.json({ error: code }, { status: code === "unavailable" ? 503 : code === "not_found" ? 404 : 400 }); }
  await logAction(me.id, b.data.on ? "trading_on" : "trading_off", { account: "demo", detail: b.data.on ? `scalp · perda máxima ${b.data.maxRiskUsd ?? "—"} USDT por trade` : "scalp" });
  return NextResponse.json({ ok: true });
}
