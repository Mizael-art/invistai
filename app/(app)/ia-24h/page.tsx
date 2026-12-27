import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { getSupabase } from "@/lib/supabase/server";
import { autoOn, getEntitlements } from "@/services/subscription";
import { isAdmin } from "@/services/calls";
import { can } from "@/lib/plans";
import { AlertsCard } from "@/features/finder/AlertsCard";
import { Ai24 } from "@/features/ai24/Ai24";

export const metadata: Metadata = { title: "IA 24h — TRADEON" };
export const dynamic = "force-dynamic";
/** IA 24h (ao vivo no MAX; histórico nos outros planos): substitui o Achador. Analisa sozinha a cada 5 min, registra e acompanha tudo numa conta demo. */
export default async function Page({ searchParams }: { searchParams: Promise<{ s?: string }> }) {
  const ent = await getEntitlements(); if (!ent) redirect("/login?next=%2Fia-24h"); const admin = await isAdmin();
  const live = can(ent.plan, "ai24_live") || admin;
  const sb = await getSupabase(), on = await autoOn("ia24"), pref = sb ? await sb.from("finder_alerts").select("inapp,push,min_quality").eq("user_id", ent.user.id).maybeSingle() : null, s = (await searchParams).s;
  return <><Ai24 admin={admin} sel={s && /^[0-9a-f-]{36}$/.test(s) ? s : null} on={on} />
    {live && <AlertsCard initial={{ inapp: pref?.data?.inapp ?? true, push: pref?.data?.push ?? false, min_quality: pref?.data?.min_quality ?? 60 }} vapidKey={process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY ?? null} />}
    <p className="src">Conta simulada: preços reais, dinheiro fictício. No teste em velas passadas as regras ainda não mostraram lucro comprovado; a conta existe para medir isso. Não é recomendação de investimento.</p></>;
}
