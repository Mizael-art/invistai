import type { Metadata } from "next";
import "@/features/chart/chart.css";
import { Suspense } from "react";
import { Lab } from "@/features/lab/Lab";
import { PcOnly } from "@/features/pc/PcOnly";

export const metadata: Metadata = { title: "Laboratório de estratégias — TRADEON", description: "Crie, teste, otimize e acompanhe estratégias." };
/** Módulo do app de PC. No site, mostra o convite para baixar. */
export default function Page() {
  return <PcOnly name="Laboratório de estratégias"><Suspense><Lab /></Suspense></PcOnly>;
}
