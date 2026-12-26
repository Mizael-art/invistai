import { NextResponse } from "next/server";
import { z } from "zod";
import { sameOrigin } from "@/lib/originCheck";
import { rateLimit } from "@/lib/rateLimit";
import { getSupabase } from "@/lib/supabase/server";
import { getSessionUser } from "@/services/session";

export const runtime = "nodejs";
/** Alertas de preço do usuário (ex.: BTC abaixo de 60 mil). Checados a cada minuto com o preço de marcação da Bybit; avisam no sino e no celular. */
export async function GET() {
  const u = await getSessionUser(); if (!u) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  const sb = await getSupabase(); if (!sb) return NextResponse.json({ error: "unavailable" }, { status: 503 });
  const { data, error } = await sb.from("price_alerts").select("id,symbol,op,price,note,repeat,active,created_at,triggered_at").eq("user_id", u.id).order("created_at", { ascending: false }).limit(100);
  return error ? NextResponse.json({ error: "unavailable" }, { status: 503 }) : NextResponse.json({ alerts: data ?? [] }, { headers: { "cache-control": "no-store" } });
}
const Body = z.object({ symbol: z.string().regex(/^[A-Z0-9]{2,20}USDT$/), op: z.enum(["above", "below"]), price: z.number().positive().finite(), note: z.string().max(80).optional(), repeat: z.boolean().optional() }).strict();
export async function POST(req: Request) {
  if (!sameOrigin(req)) return NextResponse.json({ error: "forbidden" }, { status: 403 });
  const u = await getSessionUser(); if (!u) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  const b = Body.safeParse(await req.json().catch(() => null)); if (!b.success) return NextResponse.json({ error: "invalid", message: "Alerta inválido." }, { status: 400 });
  if (!rateLimit(`alerts:${u.id}`, 20, 60_000)) return NextResponse.json({ error: "rate_limited" }, { status: 429 });
  const sb = await getSupabase(); if (!sb) return NextResponse.json({ error: "unavailable" }, { status: 503 });
  const { data, error } = await sb.rpc("alert_create", { p_symbol: b.data.symbol, p_op: b.data.op, p_price: b.data.price, p_note: b.data.note ?? null, p_repeat: b.data.repeat ?? false });
  if (error) return NextResponse.json({ error: error.message.includes("too_many") ? "too_many" : "unavailable", message: error.message.includes("too_many") ? "Limite de 50 alertas ativos." : "Não foi possível criar agora." }, { status: 400 });
  return NextResponse.json({ id: data }, { status: 201 });
}
export async function DELETE(req: Request) {
  if (!sameOrigin(req)) return NextResponse.json({ error: "forbidden" }, { status: 403 });
  const u = await getSessionUser(); if (!u) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  const id = new URL(req.url).searchParams.get("id") ?? ""; if (!/^[0-9a-f-]{36}$/i.test(id)) return NextResponse.json({ error: "invalid" }, { status: 400 });
  const sb = await getSupabase(); if (!sb) return NextResponse.json({ error: "unavailable" }, { status: 503 });
  await sb.from("price_alerts").delete().eq("id", id).eq("user_id", u.id); return NextResponse.json({ ok: true });
}
