import { NextResponse } from "next/server";
import { z } from "zod";
import { sameOrigin } from "@/lib/originCheck";
import { getSupabase } from "@/lib/supabase/server";
import { getSessionUser } from "@/services/session";
import { connAccount } from "@/services/broker";
import { isAdmin } from "@/services/calls";
import { VIP_AUTO_PUBLIC } from "@/lib/vipAuto";
import { logAction, stepUp } from "@/services/security";

const Body = z.union([z.object({ dismiss: z.literal(true) }).strict(), z.object({ id: z.string().uuid(), on: z.boolean(), maxRiskUsd: z.number().min(1).max(100_000).optional() }).strict()]);
const KNOWN = ["trade_permission_required", "plan_required", "not_found", "invalid"];
/** Calls VIP automáticas: o cliente liga, desliga ou dispensa a janela. O banco confere dono, plano e permissão da chave. */
export async function POST(req: Request) {
  if (!sameOrigin(req)) return NextResponse.json({ error: "forbidden" }, { status: 403 });
  const me = await getSessionUser(); if (!me) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  const b = Body.safeParse(await req.json().catch(() => null)); if (!b.success) return NextResponse.json({ error: "invalid" }, { status: 400 });
  const sb = await getSupabase(); if (!sb) return NextResponse.json({ error: "unavailable" }, { status: 503 });
  if ("dismiss" in b.data) { const { error } = await sb.rpc("vip_auto_dismiss"); return error ? NextResponse.json({ error: "unavailable" }, { status: 503 }) : NextResponse.json({ ok: true }); }
  const d = b.data, acct = await connAccount(d.id); if (!acct) return NextResponse.json({ error: "not_found" }, { status: 404 });
  if (d.on && !VIP_AUTO_PUBLIC && !(await isAdmin())) return NextResponse.json({ error: "plan_required" }, { status: 403 });
  if (d.on) { const gate = await stepUp(me.id, acct); if (gate) return gate; }              // desligar nunca pede código
  const { error } = await sb.rpc("vip_auto_set", { p_id: d.id, p_on: d.on, p_max_risk: d.maxRiskUsd ?? null });
  if (error) { const code = KNOWN.find((k) => error.message.includes(k)) ?? "unavailable"; return NextResponse.json({ error: code }, { status: code === "unavailable" ? 503 : code === "not_found" ? 404 : 400 }); }
  await logAction(me.id, d.on ? "trading_on" : "trading_off", { account: acct, detail: d.on ? `calls VIP automáticas · perda máxima ${d.maxRiskUsd ?? "—"} USDT por call` : "calls VIP automáticas" });
  return NextResponse.json({ ok: true });
}
