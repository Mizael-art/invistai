import type { Metadata } from "next";
import { MarketList } from "@/features/futures/MarketList";
export const metadata: Metadata = { title: "Mercados — TRADEON" };
/** Mercados de futuros (perpétuos USDT da Bybit), no estilo de corretora. Tocar num contrato abre o terminal. */
export default async function Mercado({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const sp = await searchParams; const tab = sp.tab === "fav" ? "fav" : sp.tab === "gain" ? "gain" : sp.tab === "lose" ? "lose" : sp.tab === "new" ? "new" : "hot";
  return (<>
    <div className="page-h"><div><h1>Mercados</h1><p className="mt" style={{ margin: "4px 0 0" }}>Futuros perpétuos USDT · dados ao vivo da Bybit</p></div></div>
    <MarketList initialTab={tab} />
  </>);
}
