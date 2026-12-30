import type { Metadata } from "next";
import { isIv } from "@/lib/chart/intervals";
import { Terminal } from "@/features/pc/Terminal";
import { PcOnly } from "@/features/pc/PcOnly";

export const metadata: Metadata = { title: "Gráficos — TRADEON", description: "Gráfico completo com desenhos, IA, replay e estratégias." };
/** Módulo do app de PC. No site, mostra o convite para baixar. */
export default async function Page({ searchParams }: { searchParams: Promise<{ s?: string; tf?: string }> }) {
  const { s, tf } = await searchParams, sym = typeof s === "string" ? s.toUpperCase() : "";
  return <PcOnly name="Gráficos"><Terminal symbol={/^[A-Z0-9]{2,20}USDT$/.test(sym) ? sym : undefined} iv={isIv(tf) ? tf : undefined} /></PcOnly>;
}
