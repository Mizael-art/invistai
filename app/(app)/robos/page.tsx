import type { Metadata } from "next";
import { getEntitlements } from "@/services/subscription";
import { isAdmin } from "@/services/calls";
import { TradeBots } from "@/features/tradebots/TradeBots";

export const metadata: Metadata = { title: "Robôs de trade — TRADEON" };
export const dynamic = "force-dynamic";
/** Robôs de trade (Grid, DCA/Martingale e Combo) na conta real, com vitrine pública para copiar. A vitrine é aberta; criar e copiar exigem corretora conectada. */
export default async function Robos({ searchParams }: { searchParams: Promise<{ s?: string; ia?: string; ver?: string; copiar?: string }> }) {
  const ent = await getEntitlements(); const admin = ent ? await isAdmin() : false;
  const sp = await searchParams, s = sp.s; const sym = s && /^[A-Z0-9]{2,20}USDT$/.test(s) ? s : "BTCUSDT";
  return (<>
    <div className="page-h"><div><span className="kicker">TRADEON · Robôs</span><h1>Robôs de trade</h1>
      <p className="mt" style={{ margin: "4px 0 0" }}>Grid, DCA, Martingale e Combo em futuros USDT, rodando 24h no servidor na sua corretora — com stop obrigatório, sem permissão de saque e botão para parar tudo.</p></div></div>
    <TradeBots initialSymbol={sym} plan={admin ? "max" : ent?.plan ?? "free"} signedIn={!!ent} startIa={sp.ia === "1"} startMine={sp.ver === "meus"} startCopy={sp.copiar === "1"} />
  </>);
}
