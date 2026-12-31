import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { Desk } from "@/features/cfd/Desk";
import { isMarket } from "@/lib/cfd/markets";
import { acctInfo, activeAccount } from "@/services/broker";
import { isAdmin } from "@/services/calls";
import { getEntitlements } from "@/services/subscription";

export const metadata: Metadata = { title: "CFD/Forex — TRADEON", description: "Nasdaq, ouro, EURUSD e S&P 500 na conta demo, com as taxas da corretora que você escolher." };
export const dynamic = "force-dynamic";
/** CFD e Forex na conta demo: o mesmo saldo da cripto. Não há ligação com corretora. Em desenvolvimento abre sem login, só para ver. */
export default async function Page({ searchParams }: { searchParams: Promise<{ m?: string }> }) {
  const { m } = await searchParams, market = isMarket(m) ? m : undefined;
  const ent = await getEntitlements(); if (!ent) { if (process.env.NODE_ENV === "production") redirect("/login?next=%2Fcfd"); return <Desk info={null} market={market} />; }
  return <Desk market={market} info={await acctInfo(ent.user.id, await activeAccount(ent.plan, await isAdmin()))} />;
}
