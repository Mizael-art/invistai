import type { Metadata } from "next";
import Link from "next/link";
import { Icon } from "@/components/ui/Icon";
import { GROUPS, GUIDES } from "@/lib/guide/content";
import { CreditCoin } from "@/features/credits/Coin";
import { TourButton } from "@/features/guide/Welcome";
import { InstallCard } from "@/features/guide/InstallCard";

export const metadata: Metadata = { title: "Aprender a usar o TRADEON" };
/** Aprender: guias curtos do próprio app, por assunto, com prints e números mostrando o que é cada coisa. */
export default function Aprender() {
  return (<div className="ap-pg">
    <div className="page-h"><div><h1>Aprender</h1><p className="mt" style={{ margin: "6px 0 0" }}>Guias curtos para usar cada parte do TRADEON. Comece pelo primeiro.</p></div></div>
    <TourButton />
    <InstallCard />
    <Link href="/aprender/creditos" className="card in-c cr-l" data-testid="learn-credits"><CreditCoin size={40} /><div><b>TRADEON Credits e Reset Coins</b><p className="mt">Como funcionam os créditos da IA e como ganhar mais.</p></div></Link>
    {GROUPS.map((t) => (<section key={t} aria-label={t}><h2>{t}</h2><ul className="gh" data-testid="guide-list">{GUIDES.filter((g) => g.group === t).map((g) => (
      <li key={g.slug}><Link href={`/aprender/guia/${g.slug}`} className="gh-card" data-testid="guide-card"><i className="gh-ic"><Icon name={g.icon} size={20} /></i>
        <span className="gh-t"><b>{g.title}</b><small>{g.summary}</small><small className="gh-time">{g.time}</small></span></Link></li>))}</ul></section>))}
    <p className="src">Os prints usam a conta demo com dados de exemplo. Operar futuros tem risco, e o TRADEON não garante resultados.</p>
  </div>);
}
