import type { Metadata } from "next";
import Link from "next/link";
import { getPrefs } from "@/lib/i18n/server";
import { Icon } from "@/components/ui/Icon";
import { getEntitlements } from "@/services/subscription";
import { can, minPlanFor } from "@/lib/plans";

export const metadata: Metadata = { title: "VIP — TRADEON" };
export const dynamic = "force-dynamic";
/** Área VIP: atalhos dos recursos pagos, com o plano que libera cada um. */
export default async function Vip() {
  const { tr } = await getPrefs(); const ent = await getEntitlements(); const plan = ent?.plan ?? "free";
  return (<>
    <div className="page-h"><div><h1>VIP</h1><p className="mt" style={{ margin: "6px 0 0" }}>{tr("vip.sub" as never)}</p></div></div>
    <div className="vip-hub">
      <Link href="/calls" className="card vip-item" data-testid="vip-calls"><span className="plan-ic" aria-hidden="true"><Icon name="vip" size={20} /></span><div><b>Calls VIP</b><p className="mt">{tr("vip.calls" as never)}</p></div>
        <span className={`bd ${can(plan, "calls") ? "" : "v"}`}>{can(plan, "calls") ? tr("vip.available" as never) : can(plan, "calls_history") ? "Histórico" : "MAX"}</span></Link>
      {([["/corretora", "wallet", "Conta real", "Conecte sua Bybit ou Binance e opere pelo TRADEON, sem permissão de saque.", "broker_api"], ["/ia-24h", "radar", "IA 24h ao vivo", "Operações abertas, o que ela está esperando e avisos na hora. O histórico é aberto a todos.", "ai24_live"], ["/robos", "bot", "Robôs na conta real", tr("vip.botsText" as never), "bots"], ["/vip/radar", "monitor", "TRADEON Radar", tr("vip.radar" as never), "radar"]] as const).map(([href, ic, name, text, f]) => (
        <Link key={href} href={href} className="card vip-item" data-testid={`vip-${f === "radar" ? "radar" : f}`}><span className="plan-ic" aria-hidden="true"><Icon name={ic} size={20} /></span><div><b>{name}</b><p className="mt">{text}</p></div>
          <span className={`bd ${can(plan, f) ? "" : "v"}`}>{can(plan, f) ? tr("vip.available" as never) : minPlanFor(f) === "pro" ? "PRO · MAX" : "MAX"}</span></Link>))}
      <Link href="/testar" className="card vip-item" data-testid="vip-test"><span className="plan-ic" aria-hidden="true"><Icon name="radar" size={20} /></span><div><b>Teste no passado</b><p className="mt">Veja quanto o bot, a IA 24h e a Claude teriam feito no período que você escolher, com ganhos e perdas.</p></div><span className="bd">Grátis</span></Link>
      <Link href="/calculadora" className="card vip-item" data-testid="vip-calc"><span className="plan-ic" aria-hidden="true"><Icon name="market" size={20} /></span><div><b>Calculadora</b><p className="mt">Veja como um valor muda com a porcentagem que você escolher, inclusive com meses de perda. É uma conta, não uma previsão.</p></div><span className="bd">Grátis</span></Link>
    </div>
  </>);
}
