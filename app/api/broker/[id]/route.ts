import { NextResponse } from "next/server";
import { z } from "zod";
import { sameOrigin } from "@/lib/originCheck";
import { rateLimit } from "@/lib/rateLimit";
import { getSupabase } from "@/lib/supabase/server";
import { getSessionUser } from "@/services/session";
import { connAccount, loadSnapshot } from "@/services/broker";
import { logAction, stepUp } from "@/services/security";

export const runtime = "nodejs";
const ID = /^[0-9a-f-]{36}$/i;
/** Estado atual da conta na corretora (saldos, posições, ordens, histórico, P&L). */
export async function GET(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const u = await getSessionUser(); if (!u) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  const id = (await params).id; if (!ID.test(id)) return NextResponse.json({ error: "invalid" }, { status: 400 });
  if (!rateLimit(`broker:snap:${u.id}`, 12, 60_000)) return NextResponse.json({ error: "rate_limited" }, { status: 429 });
  const r = await loadSnapshot(u.id, id);
  return r.ok ? NextResponse.json(r.data, { headers: { "cache-control": "no-store" } }) : NextResponse.json({ error: r.code }, { status: r.code === "not_found" ? 404 : 502 });
}
/** Renomear, autorizar bots, ou configurar o envio de ordens (ligar exige digitar a confirmação). */
export async function PATCH(req: Request, { params }: { params: Promise<{ id: string }> }) {
  if (!sameOrigin(req)) return NextResponse.json({ error: "forbidden" }, { status: 403 });
  const me = await getSessionUser(); if (!me) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  const id = (await params).id; const b = z.object({ label: z.string().trim().max(60).optional(), bots_allowed: z.boolean().optional(),
    trading: z.object({ enabled: z.boolean(), confirm: z.string().max(40).optional(), maxRiskUsd: z.number().positive().max(100000).optional(), maxOrdersDay: z.number().int().min(1).max(200).optional(), maxLeverage: z.number().int().min(1).max(50).optional() }).strict().optional() }).strict().safeParse(await req.json().catch(() => null));
  if (!ID.test(id) || !b.success || !Object.keys(b.data).length) return NextResponse.json({ error: "invalid" }, { status: 400 });
  const sb = await getSupabase(); if (!sb) return NextResponse.json({ error: "unavailable" }, { status: 503 });
  if (b.data.trading) {
    const t = b.data.trading;
    if (t.enabled && t.confirm !== "ENVIAR ORDENS") return NextResponse.json({ error: "confirm_required" }, { status: 400 });
    const acct = await connAccount(id);
    if (t.enabled) { const gate = await stepUp(me.id, acct ?? "real"); if (gate) return gate; }   // desligar o envio nunca pede 2FA
    await logAction(me.id, t.enabled ? "trading_on" : "trading_off", { account: acct, detail: t.enabled ? `limite ${t.maxRiskUsd ?? "—"} USDT/ordem · ${t.maxOrdersDay ?? "—"} ordens/dia · até ${t.maxLeverage ?? "—"}x` : null });
    const { error } = await sb.rpc("broker_trading_set", { p_id: id, p_enabled: t.enabled, p_max_risk: t.maxRiskUsd ?? null, p_max_orders: t.maxOrdersDay ?? null, p_max_leverage: t.maxLeverage ?? null });
    if (error) { const code = /trade_permission_required/.test(error.message) ? "trade_permission_required" : /not_found/.test(error.message) ? "not_found" : /invalid/.test(error.message) ? "invalid" : "unavailable"; return NextResponse.json({ error: code }, { status: code === "unavailable" ? 503 : code === "not_found" ? 404 : 400 }); }
    return NextResponse.json({ ok: true });
  }
  if (b.data.bots_allowed) { const { data: c } = await sb.from("broker_connections").select("status,can_trade").eq("id", id).maybeSingle();
    if (!c) return NextResponse.json({ error: "not_found" }, { status: 404 }); if (c.status !== "active" || !c.can_trade) return NextResponse.json({ error: "trade_permission_required" }, { status: 400 }); }
  const { data, error } = await sb.from("broker_connections").update(b.data).eq("id", id).select("id"); if (error) return NextResponse.json({ error: "unavailable" }, { status: 503 });
  return data?.length ? NextResponse.json({ ok: true }) : NextResponse.json({ error: "not_found" }, { status: 404 });
}
/** Desconectar: apaga a conexão e as credenciais cifradas. */
export async function DELETE(req: Request, { params }: { params: Promise<{ id: string }> }) {
  if (!sameOrigin(req)) return NextResponse.json({ error: "forbidden" }, { status: 403 });
  if (!(await getSessionUser())) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  const id = (await params).id; if (!ID.test(id)) return NextResponse.json({ error: "invalid" }, { status: 400 });
  const sb = await getSupabase(); if (!sb) return NextResponse.json({ error: "unavailable" }, { status: 503 });
  const { data, error } = await sb.from("broker_connections").delete().eq("id", id).select("id"); if (error) return NextResponse.json({ error: "unavailable" }, { status: 503 });
  return data?.length ? NextResponse.json({ ok: true }) : NextResponse.json({ error: "not_found" }, { status: 404 });
}
