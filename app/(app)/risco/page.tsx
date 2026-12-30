import type { Metadata } from "next";
import "@/features/chart/chart.css";
import { Risk } from "@/features/pc/Risk";
import { PcOnly } from "@/features/pc/PcOnly";

export const metadata: Metadata = { title: "Risco e portfólio — TRADEON", description: "Tamanho de posição, exposição e limites." };
/** Módulo do app de PC. No site, mostra o convite para baixar. */
export default function Page() {
  return <PcOnly name="Risco e portfólio"><Risk /></PcOnly>;
}
