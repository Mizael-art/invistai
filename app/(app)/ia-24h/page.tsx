import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { getPrefs } from "@/lib/i18n/server";
import { dict } from "@/lib/i18n/dictionary";
import { getSupabase } from "@/lib/supabase/server";
import { getEntitlements } from "@/services/subscription";
import { isAdmin } from "@/services/calls";
import { can } from "@/lib/plans";
import { Paywall } from "@/features/calls/Paywall";
import { AlertsCard } from "@/features/finder/AlertsCard";
import { Ai24 } from "@/features/ai24/Ai24";

export const metadata: Metadata = { title: "IA 24h — TRADEON" };
export const dynamic = "force-dynamic";
/** IA 24h (PRO/MAX): substitui o Achador. Analisa sozinha a cada 5 min, registra e acompanha tudo numa conta demo. */
export default async function Page({ searchParams }: { searchParams: Promise<{ s?: string }> }) {
  const ent = await getEntitlements(); if (!ent) redirect("/login?next=%2Fia-24h"); const { lang } = await getPrefs(), admin = await isAdmin();
  if (!can(ent.plan, "calls") && !admin) return <Paywall l={dict[lang] as unknown as Record<string, string>} feature="finder" />;
  const sb = await getSupabase(), pref = sb ? await sb.from("finder_alerts").select("inapp,push,min_quality").eq("user_id", ent.user.id).maybeSingle() : null, s = (await searchParams).s;
  return <><div className="page-h"><div><h1>IA 24h</h1><p className="mt" style={{ margin: "6px 0 0", maxWidth: "68ch" }}>Ela lê o mercado a cada 5 minutos, registra toda entrada confirmada pelo Método TRADEON e acompanha até o stop móvel encerrar. Cuida de uma conta demo de 1.000 USDT como se fosse dinheiro de verdade.</p></div></div>
    <Ai24 admin={admin} sel={s && /^[0-9a-f-]{36}$/.test(s) ? s : null} />
    <AlertsCard initial={{ inapp: pref?.data?.inapp ?? true, push: pref?.data?.push ?? false, min_quality: pref?.data?.min_quality ?? 60 }} vapidKey={process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY ?? null} />
    <p className="src">Simulação com preços da Bybit, taxas e slippage estimados. Nenhuma ordem é enviada. No teste em velas reais as regras ainda não mostraram lucro comprovado: a conta existe para medir isso. Não é recomendação de investimento.</p></>;
}
