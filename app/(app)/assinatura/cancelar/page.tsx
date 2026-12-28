import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { CancelForm } from "@/features/billing/CancelForm";
import { inRefund } from "@/lib/cancel";
import { PLANS, isPlanId } from "@/lib/plans";
import { getEntitlements } from "@/services/subscription";

export const metadata: Metadata = { title: "Cancelar assinatura — TRADEON" };
export const dynamic = "force-dynamic";
/** Cancelar a assinatura: pesquisa opcional e confirmação na mesma tela. */
export default async function Cancelar() {
  const ent = await getEntitlements(); if (!ent) redirect("/login?next=%2Fassinatura%2Fcancelar");
  const s = ent.sub; if (!s?.provider_customer_id || !["active", "trialing", "past_due"].includes(s.status) || !isPlanId(s.plan_id) || s.plan_id === "free") redirect("/assinatura");
  return <CancelForm plan={PLANS[s.plan_id].name} until={s.current_period_end} scheduled={s.cancel_at_period_end} refund={inRefund(s.started_at)} />;
}
