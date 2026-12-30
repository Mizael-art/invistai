import type { Metadata } from "next";
import "@/features/chart/chart.css";
import { Journal } from "@/features/pc/Journal";
import { PcOnly } from "@/features/pc/PcOnly";

export const metadata: Metadata = { title: "Diário de trading — TRADEON", description: "Registros, erros, acertos e treinador." };
/** Módulo do app de PC. No site, mostra o convite para baixar. */
export default function Page() {
  return <PcOnly name="Diário de trading"><Journal /></PcOnly>;
}
