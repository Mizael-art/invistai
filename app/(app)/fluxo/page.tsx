import type { Metadata } from "next";
import "@/features/chart/chart.css";
import { FlowPage } from "@/features/pc/FlowView";
import { PcOnly } from "@/features/pc/PcOnly";

export const metadata: Metadata = { title: "Order flow — TRADEON", description: "Footprint, delta, livro e liquidações ao vivo." };
/** Módulo do app de PC. No site, mostra o convite para baixar. */
export default async function Page({ searchParams }: { searchParams: Promise<{ s?: string }> }) {
  const { s } = await searchParams, sym = typeof s === "string" ? s.toUpperCase() : "";
  return <PcOnly name="Order flow"><FlowPage symbol={/^[A-Z0-9]{2,20}USDT$/.test(sym) ? sym : "BTCUSDT"} /></PcOnly>;
}
