import { NextResponse } from "next/server";
import { z } from "zod";
import { sameOrigin } from "@/lib/originCheck";
import { rateLimit } from "@/lib/rateLimit";
import { getSupabase } from "@/lib/supabase/server";
import { getSessionUser } from "@/services/session";
import { cleanStrategy } from "@/lib/chart/strategy";
import { isIv } from "@/lib/chart/intervals";
import { ALERT_IVS } from "@/services/strategyAlerts";
export const runtime = "nodejs";
/** Alertas de estratégia: o servidor confere a cada vela fechada e avisa no sino, no Windows e no celular, com o app fechado. */
export async function GET() { const u = await getSessionUser(); if (!u) return NextResponse.json({ error: "unauthorized" }, { status: 401 }); const sb = await getSupabase(); if (!sb) return NextResponse.json({ error: "unavailable" }, { status: 503 }); const { data, error } = await sb.from("strategy_alerts").select("id,name,strategy,symbols,iv,active,repeat,expires_at,created_at,last_at,last_text").eq("user_id", u.id).order("created_at", { ascending: false }).limit(60); return error ? NextResponse.json({ error: "unavailable" }, { status: 503 }) : NextResponse.json({ alerts: data ?? [] }, { headers: { "cache-control": "no-store" } }); }
const Body = z.object({ name: z.string().trim().min(1).max(80), strategy: z.unknown(), symbols: z.array(z.string().regex(/^[A-Z0-9]{2,20}USDT$/)).min(1).max(20), iv: z.string().max(4), repeat: z.boolean().optional(), days: z.number().int().min(1).max(365).optional() }).strict();
export async function POST(req: Request) {
  if (!sameOrigin(req)) return NextResponse.json({ error: "forbidden" }, { status: 403 }); const u = await getSessionUser(); if (!u) return NextResponse.json({ error: "unauthorized", message: "Entre na sua conta para criar alertas." }, { status: 401 }); if (!rateLimit(`salerts:${u.id}`, 20, 60_000)) return NextResponse.json({ error: "rate_limited", message: "Muitos alertas seguidos. Espere um minuto." }, { status: 429 });
  const b = Body.safeParse(await req.json().catch(() => null)), s = b.success ? cleanStrategy(b.data.strategy) : null; if (!b.success || !s?.rules.length || !isIv(b.data.iv) || !ALERT_IVS.includes(b.data.iv)) return NextResponse.json({ error: "invalid", message: "Confira a estratégia, as moedas e o tempo. Alertas funcionam de 5 minutos a 1 semana." }, { status: 400 });
  const sb = await getSupabase(); if (!sb) return NextResponse.json({ error: "unavailable" }, { status: 503 }); const { data, error } = await sb.rpc("strategy_alert_create", { p_name: b.data.name, p_strategy: s, p_symbols: [...new Set(b.data.symbols)], p_iv: b.data.iv, p_repeat: b.data.repeat ?? true, p_expires: b.data.days ? new Date(Date.now() + b.data.days * 864e5).toISOString() : null });
  return error ? NextResponse.json({ error: "x", message: error.message.includes("too_many") ? "Limite de 20 alertas de estratégia ativos." : "Não foi possível criar agora." }, { status: 400 }) : NextResponse.json({ id: data }, { status: 201 });
}
export async function DELETE(req: Request) { if (!sameOrigin(req)) return NextResponse.json({ error: "forbidden" }, { status: 403 }); const u = await getSessionUser(); if (!u) return NextResponse.json({ error: "unauthorized" }, { status: 401 }); const id = new URL(req.url).searchParams.get("id") ?? ""; if (!/^[0-9a-f-]{36}$/i.test(id)) return NextResponse.json({ error: "invalid" }, { status: 400 }); const sb = await getSupabase(); if (!sb) return NextResponse.json({ error: "unavailable" }, { status: 503 }); const { error } = await sb.from("strategy_alerts").delete().eq("id", id).eq("user_id", u.id); return error ? NextResponse.json({ error: "unavailable" }, { status: 503 }) : NextResponse.json({ ok: true }); }
