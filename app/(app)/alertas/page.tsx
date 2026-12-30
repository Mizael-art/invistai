import type { Metadata } from "next";
import "@/features/chart/chart.css";
import { Alerts } from "@/features/pc/Panels";
import { PcOnly } from "@/features/pc/PcOnly";

export const metadata: Metadata = { title: "Alertas — TRADEON", description: "Alertas de preço e de estratégia." };
/** Módulo do app de PC. No site, mostra o convite para baixar. */
export default function Page() {
  return <PcOnly name="Alertas"><div className="lab"><h1 className="sr-only">Alertas</h1><div className="lab-b narrow"><Alerts symbol="BTCUSDT" iv="60" /></div></div></PcOnly>;
}
