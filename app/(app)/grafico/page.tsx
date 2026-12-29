import type { Metadata } from "next";
import { isIv } from "@/lib/chart/intervals";
import { ChartPage } from "@/features/chart/ChartPage";

export const metadata: Metadata = { title: "Gráfico — TRADEON", description: "Gráfico completo com indicadores sem limite, desenhos, replay e busca de estratégias." };
/** Gráfico completo, com dados públicos da Bybit. Não envia ordens. */
export default async function Grafico({ searchParams }: { searchParams: Promise<{ s?: string; tf?: string }> }) {
  const { s, tf } = await searchParams, sym = typeof s === "string" ? s.toUpperCase() : "";
  return <ChartPage symbol={/^[A-Z0-9]{2,20}USDT$/.test(sym) ? sym : undefined} iv={isIv(tf) ? tf : undefined} />;
}
