import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { getPrefs } from "@/lib/i18n/server";
import { dict } from "@/lib/i18n/dictionary";
import { getEntitlements } from "@/services/subscription";
import { isAdmin } from "@/services/calls";
import { listConnections } from "@/services/broker";
import { can } from "@/lib/plans";
import { Paywall } from "@/features/calls/Paywall";
import { Opportunities } from "@/features/trading/Opportunities";

export const metadata: Metadata = { title: "Oportunidades da IA — TRADEON" };
export const dynamic = "force-dynamic";
/** IA de oportunidades (PRO/MAX): scalp, day trade, swing ou hold; até 3 setups com tamanho de posição e confirmação. */
export default async function Oportunidades() {
  const ent = await getEntitlements(); if (!ent) redirect("/login?next=%2Foportunidades");
  const { lang } = await getPrefs(); const l = dict[lang] as unknown as Record<string, string>;
  const admin = await isAdmin();
  if (!can(ent.plan, "calls") && !admin) return <Paywall l={l} feature="finder" />;
  const conns = can(ent.plan, "broker_api") || admin ? (await listConnections()) ?? [] : [];
  return (<>
    <div className="page-h"><div><span className="kicker">TRADEON AI</span><h1>Oportunidades</h1>
      <p className="mt" style={{ margin: "4px 0 0" }}>Peça um trade em linguagem natural ou ajuste os parâmetros. A IA examina o mercado com dados reais, descarta o que não passa nos filtros e mostra até 3 setups com tamanho de posição pelo seu risco.</p></div></div>
    <Opportunities conns={conns.filter((c) => c.status === "active").map((c) => ({ id: c.id, exchange: c.exchange, label: c.label, canTrade: c.can_trade, status: c.status }))} defaultCapital={null} />
  </>);
}
