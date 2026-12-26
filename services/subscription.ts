import { cache } from "react";
import { NextResponse } from "next/server";
import { getSupabase } from "@/lib/supabase/server";
import { getSessionUser, type SessionUser } from "./session";
import { PLANS, can, effectivePlan, isPlanId, minPlanFor, type Feature, type PlanId } from "@/lib/plans";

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
export interface AnalysisQuota { plan: PlanId; used: number; limit: number | null; remaining: number | null }
const aq = (d: unknown): AnalysisQuota | null => { const r = (Array.isArray(d) ? d[0] : d) as { plan: PlanId; used: number; max_day: number | null; remaining: number | null } | null; return r ? { plan: r.plan, used: r.used, limit: r.max_day, remaining: r.remaining } : null; };
/** Análises de IA de hoje (gráfico e Oportunidades somam na mesma cota). */
export async function analysisQuota(): Promise<AnalysisQuota | null> { const sb = await getSupabase(); if (!sb) return null; const { data, error } = await sb.rpc("ai_analysis_quota"); return error ? null : aq(data); }
/** Desconta 1 análise de forma atômica no banco. Chamar só depois que a análise ficou pronta: falha não gasta. */
export async function takeAnalysis(): Promise<{ ok: boolean; quota: AnalysisQuota | null }> { const sb = await getSupabase(); if (!sb) return { ok: false, quota: null }; const { data, error } = await sb.rpc("ai_analysis_try_consume"); const q = error ? null : aq(data); return { ok: !!q && ((Array.isArray(data) ? data[0] : data) as { allowed: boolean }).allowed, quota: q }; }
export async function aiQuota(): Promise<{ plan: PlanId; used: number; limit: number | null; remaining: number | null } | null> {
  const sb = await getSupabase(); if (!sb) return null;
  const { data, error } = await sb.rpc("ai_quota"); if (error || !data) return null;
  const r = (Array.isArray(data) ? data[0] : data) as { plan: PlanId; used: number; msg_limit: number | null; remaining: number | null };
  return { plan: r.plan, used: r.used, limit: r.msg_limit, remaining: r.remaining };
}
