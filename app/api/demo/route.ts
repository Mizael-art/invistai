import { NextResponse } from "next/server";
import { z } from "zod";
import { sameOrigin } from "@/lib/originCheck";
import { rateLimit } from "@/lib/rateLimit";
import { getSupabase } from "@/lib/supabase/server";
import { getSessionUser } from "@/services/session";
import { seal, vaultReady } from "@/lib/broker/vault";
import { newState } from "@/lib/demo/engine";
import { aad } from "@/services/broker";
import { logAction } from "@/services/security";

export const runtime = "nodejs";
const Body = z.object({ balance: z.number().finite().min(10).max(10_000_000) }).strict();
/** Liga ou REINICIA a conta demo com o saldo escolhido (todos os planos). Reiniciar zera posições, ordens e histórico da demo e para os robôs dela. */
export async function POST(req: Request) {
  if (!sameOrigin(req)) return NextResponse.json({ error: "forbidden" }, { status: 403 });
  const u = await getSessionUser(); if (!u) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  const b = Body.safeParse(await req.json().catch(() => null)); if (!b.success) return NextResponse.json({ error: "invalid", message: "Saldo entre 10 e 10.000.000 USDT." }, { status: 400 });
  if (!rateLimit(`demo:${u.id}`, 10, 60_000)) return NextResponse.json({ error: "rate_limited" }, { status: 429 });
  const sb = await getSupabase(); const secret = process.env.BILLING_DB_SECRET; if (!sb || !secret || !vaultReady()) return NextResponse.json({ error: "unavailable" }, { status: 503 });
  const k = aad(u.id, "demo");
  const { data, error } = await sb.rpc("demo_enable", { secret, p_key_enc: seal(u.id, k), p_secret_enc: seal("demo", k), p_state: newState(Math.round(b.data.balance * 100) / 100) });
  if (error || !data) return NextResponse.json({ error: "unavailable", message: "Não foi possível criar a conta demo agora." }, { status: 503 });
  await logAction(u.id, "demo_reset", { account: "demo", detail: `saldo ${b.data.balance} USDT` });
  const res = NextResponse.json({ id: data }, { status: 201 });
  res.cookies.set("iv_acct", "demo", { path: "/", maxAge: 31536000, sameSite: "lax" });
  return res;
}
