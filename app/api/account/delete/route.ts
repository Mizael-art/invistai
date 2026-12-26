import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import { createClient } from "@supabase/supabase-js";
import { z } from "zod";
import { sameOrigin } from "@/lib/originCheck";
import { rateLimit } from "@/lib/rateLimit";
import { getSupabase } from "@/lib/supabase/server";
import { getSupabaseEnv } from "@/lib/supabase/env";
import { stepUp, tfaEnabled } from "@/services/security";

export const runtime = "nodejs";
const Body = z.object({ password: z.string().min(1).max(200), confirm: z.literal("EXCLUIR") }).strict();
const BLOCK = ["admin_account", "subscription_active", "bots_running"];
/** Exclui a própria conta, de vez. Pede a senha de novo e, se a 2FA estiver ligada, um aparelho verificado. As travas de assinatura e robôs ficam no banco. */
export async function POST(req: Request) {
  if (!sameOrigin(req)) return NextResponse.json({ error: "forbidden" }, { status: 403 });
  const sb = await getSupabase(), env = getSupabaseEnv(), secret = process.env.BILLING_DB_SECRET; if (!sb || !env || !secret) return NextResponse.json({ error: "unavailable" }, { status: 503 });
  const { data: { user } } = await sb.auth.getUser(); if (!user?.email) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  const b = Body.safeParse(await req.json().catch(() => null)); if (!b.success) return NextResponse.json({ error: "invalid" }, { status: 400 });
  if (!rateLimit(`account-delete:${user.id}`, 5, 10 * 60_000)) return NextResponse.json({ error: "rate_limited" }, { status: 429 });
  // confere a senha num cliente à parte, sem trocar a sessão do navegador
  const probe = createClient(env.url, env.anonKey, { auth: { persistSession: false, autoRefreshToken: false } });
  const { data: again, error } = await probe.auth.signInWithPassword({ email: user.email, password: b.data.password });
  if (error || again.user?.id !== user.id) return NextResponse.json({ error: error && error.status !== 400 ? "unavailable" : "wrong_password" }, { status: error && error.status !== 400 ? 503 : 400 });
  if (await tfaEnabled()) { const gate = await stepUp(user.id, "real"); if (gate) return gate; }
  const { data, error: e2 } = await sb.rpc("account_delete", { secret });
  if (e2) { console.error("[conta] exclusão falhou", e2.code ?? "erro"); return NextResponse.json({ error: "unavailable" }, { status: 503 }); }
  if (data !== "ok") return NextResponse.json({ error: BLOCK.includes(data) ? data : "unavailable" }, { status: 409 });
  const res = NextResponse.json({ ok: true });   // a sessão morreu com a conta; limpa os cookies dela
  for (const c of (await cookies()).getAll()) if (c.name.startsWith("sb-") || c.name.startsWith("iv_")) res.cookies.delete(c.name);
  return res;
}
