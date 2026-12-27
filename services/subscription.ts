import type { Strategy } from "@/lib/autoPanel";
import { cache } from "react";
import { NextResponse } from "next/server";
import { getSupabase } from "@/lib/supabase/server";
import { getSessionUser, type SessionUser } from "./session";
import { PLANS, can, effectivePlan, isPlanId, minPlanFor, type Credits, type Feature, type PlanId, type SpendKind } from "@/lib/plans";

export interface SubscriptionRow { plan_id: string; status: string; provider: string | null; provider_customer_id: string | null; started_at: string | null; current_period_start: string | null; current_period_end: string | null; cancel_at_period_end: boolean; canceled_at: string | null; updated_at: string }
export interface PlanGrant { plan_id: "pro" | "max"; expires_at: string | null }
export interface Entitlements { user: SessionUser; plan: PlanId; sub: SubscriptionRow | null; grant: PlanGrant | null }

/** Assinatura e plano efetivo do usuário logado (lidos com a sessão dele; RLS garante que só vê a própria). */
export const getEntitlements = cache(async (): Promise<Entitlements | null> => {
  const user = await getSessionUser(); if (!user) return null;
  const sb = await getSupabase(); if (!sb) return { user, plan: "free", sub: null, grant: null };
  const [{ data }, g] = await Promise.all([
    sb.from("subscriptions").select("plan_id,status,provider,provider_customer_id,started_at,current_period_start,current_period_end,cancel_at_period_end,canceled_at,updated_at").eq("user_id", user.id).maybeSingle(),
    sb.from("plan_grants").select("plan_id,expires_at").eq("user_id", user.id).maybeSingle(),
  ]);
  const sub = (data as SubscriptionRow | null) ?? null;
  // Plano concedido pela equipe (cortesia, sem cobrança): vale enquanto não vencer; prevalece o maior dos dois — igual a public.current_plan.
  const gr = (g.data as PlanGrant | null) ?? null; const grant = gr && isPlanId(gr.plan_id) && (!gr.expires_at || Date.parse(gr.expires_at) > Date.now()) ? gr : null;
  const paid = effectivePlan(sub); const plan = grant && PLANS[grant.plan_id].rank > PLANS[paid].rank ? grant.plan_id : paid;
  return { user, plan, sub, grant };
});

/** Porteiro das APIs premium: 401 sem sessão, 403 (com o plano necessário) sem permissão. */
export async function gate(feature: Feature): Promise<{ ok: true; ent: Entitlements } | { ok: false; res: NextResponse }> {
  const ent = await getEntitlements();
  if (!ent) return { ok: false, res: NextResponse.json({ error: "unauthorized" }, { status: 401 }) };
  if (!can(ent.plan, feature)) return { ok: false, res: NextResponse.json({ error: "plan_required", plan: ent.plan, required: minPlanFor(feature) }, { status: 403 }) };
  return { ok: true, ent };
}

export async function listPayments(limit = 24) {
  const sb = await getSupabase(); const u = await getSessionUser(); if (!sb || !u) return [];
  const { data } = await sb.from("subscription_payments").select("id,provider_invoice_id,plan_id,amount_cents,currency,status,invoice_url,period_start,period_end,paid_at,created_at").eq("user_id", u.id).order("created_at", { ascending: false }).limit(limit);
  return (data ?? []) as { id: string; provider_invoice_id: string; plan_id: string | null; amount_cents: number; currency: string; status: string; invoice_url: string | null; period_start: string | null; period_end: string | null; paid_at: string | null; created_at: string }[];
}
export async function listPlanEvents(limit = 20) {
  const sb = await getSupabase(); const u = await getSessionUser(); if (!sb || !u) return [];
  const { data } = await sb.from("subscription_events").select("from_plan,to_plan,from_status,to_status,reason,created_at").eq("user_id", u.id).order("created_at", { ascending: false }).limit(limit);
  return (data ?? []) as { from_plan: string | null; to_plan: string | null; from_status: string | null; to_status: string | null; reason: string; created_at: string }[];
}
type CreditRow = { plan: PlanId; day_used: number; day_max: number; day_left: number; week_used: number; week_max: number | null; week_left: number | null; left: number; coins?: number; allowed?: boolean };
const cr = (r: CreditRow | null): Credits | null => r ? { plan: r.plan, dayUsed: r.day_used, dayMax: r.day_max, dayLeft: r.day_left, weekUsed: r.week_used, weekMax: r.week_max, weekLeft: r.week_left, left: r.left, coins: r.coins ?? 0 } : null;
/** Créditos de IA da conta logada (chat, gráfico e Oportunidades gastam do mesmo lugar). */
export async function aiCredits(): Promise<Credits | null> { const sb = await getSupabase(); if (!sb) return null; const { data, error } = await sb.rpc("ai_credits"); return error ? null : cr(data as CreditRow | null); }
/** Desconta de forma atômica no banco. Análise: chamar só depois de pronta (falha não gasta). credits null = banco fora do ar. */
export async function spendCredits(kind: SpendKind): Promise<{ ok: boolean; credits: Credits | null }> { const sb = await getSupabase(); if (!sb) return { ok: false, credits: null }; const { data, error } = await sb.rpc("ai_spend", { p_kind: kind }); const r = error ? null : (data as CreditRow | null); return { ok: !!r?.allowed, credits: cr(r) }; }
export interface Referral { code: string; coins: number; used: number; invited: number; paid: number; can_add: boolean }
/** Código de indicação, Reset Coins e quantas pessoas vieram pelo código (sem dizer quem). */
export async function myReferral(): Promise<Referral | null> { const sb = await getSupabase(); if (!sb) return null; const { data, error } = await sb.rpc("referral_me"); return error ? null : (data as Referral | null); }
/** Contas do usuário em que um método automático está ligado de verdade (mesma regra do painel Automático: escolhido e com envio ligado). Null se não deu para ler. */
export async function autoOn(k: Strategy): Promise<{ demo: boolean; real: boolean } | null> {
  const sb = await getSupabase(); if (!sb) return null; const [c, s] = await Promise.all([sb.from("broker_connections").select("id,exchange,trading_enabled"), sb.from("auto_choices").select("connection_id,strategy")]); if (c.error || s.error) return null;
  const ids = new Set((s.data ?? []).filter((x) => x.strategy === k).map((x) => x.connection_id)), on = (c.data ?? []).filter((x) => x.trading_enabled && ids.has(x.id)); return { demo: on.some((x) => x.exchange === "demo"), real: on.some((x) => x.exchange !== "demo") };
}
