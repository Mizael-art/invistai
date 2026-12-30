import type { Metadata } from "next";
import "@/features/chart/chart.css";
import { Scanner } from "@/features/pc/Scanner";
import { PcOnly } from "@/features/pc/PcOnly";

export const metadata: Metadata = { title: "Scanner — TRADEON", description: "Busca de padrões e estratégias em todas as moedas." };
/** Módulo do app de PC. No site, mostra o convite para baixar. */
export default function Page() {
  return <PcOnly name="Scanner"><div className="lab"><h1 className="sr-only">Scanner</h1><Scanner /></div></PcOnly>;
}
