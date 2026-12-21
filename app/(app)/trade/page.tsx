import type { Metadata } from "next";
import { Suspense } from "react";
import { redirect } from "next/navigation";
import { getEntitlements } from "@/services/subscription";
import { isAdmin } from "@/services/calls";
import { listConnections } from "@/services/broker";
import { toConnLite } from "@/features/trading/types";
import { can } from "@/lib/plans";
import { Terminal } from "@/features/terminal/Terminal";

export const metadata: Metadata = { title: "Operar futuros — TRADEON" };
export const dynamic = "force-dynamic";
/** Terminal de futuros. O gráfico e o livro são abertos a qualquer usuário logado (dados públicos);
 *  enviar ordens exige plano com corretora (MAX), chave com futuros e o envio ligado na conexão. */
export default async function Trade() {
  const ent = await getEntitlements(); if (!ent) redirect("/login?next=%2Ftrade");
  const admin = await isAdmin();
  const conns = can(ent.plan, "broker_api") || admin ? (await listConnections()) ?? [] : [];
  return <Suspense><Terminal conns={conns.filter((c) => c.status === "active").map(toConnLite)} admin={admin} /></Suspense>;
}
