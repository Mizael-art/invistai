import { NextResponse } from "next/server";
import { z } from "zod";
import { sameOrigin } from "@/lib/originCheck";
import { rateLimit } from "@/lib/rateLimit";
import { REASON_IDS } from "@/lib/cancel";
import { readSub, stripe, stripeEnv, StripeError, type StripeSub } from "@/lib/billing/stripe";
import { getSupabase } from "@/lib/supabase/server";
import { getEntitlements } from "@/services/subscription";

const Body = z.discriminatedUnion("do", [
  z.object({ do: z.literal("resume") }).strict(),
  z.object({ do: z.literal("cancel"), reason: z.enum(REASON_IDS).nullable(), score: z.number().int().min(0).max(10).nullable(), detail: z.string().max(1000), message: z.string().max(1000) }).strict()]);
/** Cancela no fim do período pago (ou desfaz). A assinatura vem do banco, nunca do navegador; quem grava o novo estado é o webhook da Stripe. */
export async function POST(req: Request) {
  if (!sameOrigin(req)) return NextResponse.json({ error: "forbidden" }, { status: 403 });
  const ent = await getEntitlements(); if (!ent) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  const p = Body.safeParse(await req.json().catch(() => null)); if (!p.success) return NextResponse.json({ error: "invalid" }, { status: 400 });
  const env = stripeEnv(); if (!env) return NextResponse.json({ error: "billing_not_configured" }, { status: 503 });
  if (!rateLimit(`cancel:${ent.user.id}`, 6, 60_000)) return NextResponse.json({ error: "rate_limited" }, { status: 429 });
  const sb = await getSupabase(); if (!sb) return NextResponse.json({ error: "unavailable" }, { status: 503 });
  const { data } = await sb.from("subscriptions").select("provider_subscription_id").eq("user_id", ent.user.id).maybeSingle(); const id = (data as { provider_subscription_id: string | null } | null)?.provider_subscription_id;
  if (!id || !["active", "trialing", "past_due"].includes(ent.sub?.status ?? "")) return NextResponse.json({ error: "no_subscription" }, { status: 409 });
  try {
    const s = readSub(env, await stripe<StripeSub>(env, "POST", `/v1/subscriptions/${encodeURIComponent(id)}`, { cancel_at_period_end: p.data.do === "cancel" }));
    // a resposta é um extra: se não gravar, o cancelamento continua valendo
    if (p.data.do === "cancel") { const { reason, score, detail, message } = p.data; if (reason || score !== null || detail.trim() || message.trim()) { const { error } = await sb.rpc("cancel_feedback_send", { p_reason: reason, p_score: score, p_detail: detail, p_message: message }); if (error) console.warn("[billing] resposta do cancelamento não gravada", error.code); } }
    return NextResponse.json({ ok: true, until: s.periodEnd });
  } catch (e) { return NextResponse.json({ error: "provider_error", code: e instanceof StripeError ? e.code : "network" }, { status: 502 }); }
}
