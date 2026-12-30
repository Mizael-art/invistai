import type { Metadata } from "next";
import "@/features/chart/chart.css";
import { Intel } from "@/features/pc/Intel";
import { PcOnly } from "@/features/pc/PcOnly";

export const metadata: Metadata = { title: "Mercado — TRADEON", description: "Regime, força, correlação e corretoras." };
/** Módulo do app de PC. No site, mostra o convite para baixar. */
export default function Page() {
  return <PcOnly name="Mercado"><Intel /></PcOnly>;
}
