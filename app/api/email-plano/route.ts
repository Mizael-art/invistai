import { NextResponse } from "next/server";
import { enviarBoasVindasPlano } from "@/lib/emailPlano";
import { rateLimit } from "@/lib/rateLimit";
import { getSupabase } from "@/lib/supabase/server";

export const runtime = "nodejs"; export const maxDuration = 20;
/** Manda o e-mail do plano para uma pessoa. Chamada só pelo banco, com um código de uso único; quem recebe e qual plano vêm do banco, nunca do pedido. */
export async function POST(req: Request) {
  const k = req.headers.get("x-codigo") ?? "", secret = process.env.BILLING_DB_SECRET; if (!/^[0-9a-f]{64}$/.test(k)) return NextResponse.json({ error: "forbidden" }, { status: 403 }); if (!rateLimit("email-plano", 20, 60_000)) return NextResponse.json({ error: "rate_limited" }, { status: 429 });
  const sb = await getSupabase(); if (!sb || !secret) return NextResponse.json({ error: "unavailable" }, { status: 503 });
  const { data, error } = await sb.rpc("email_plano_abrir", { secret, codigo: k }); if (error) return NextResponse.json({ error: "unavailable" }, { status: 503 });
  const d = data as { id: number; email: string; plano: string; cortesia: boolean } | null; if (!d || (d.plano !== "pro" && d.plano !== "max")) return NextResponse.json({ error: "forbidden" }, { status: 403 });
  const ok = await enviarBoasVindasPlano(d.plano, d.email, d.cortesia); await sb.rpc("email_plano_fechar", { secret, p_id: d.id, p_ok: ok }); return NextResponse.json({ ok }, { status: ok ? 200 : 502 });
}
