import type { Metadata } from "next";
import Link from "next/link";
import { Icon } from "@/components/ui/Icon";
import { GUIDES } from "@/lib/guide/content";

export const metadata: Metadata = { title: "Aprender a usar o TRADEON" };
/** Aprender: guias curtos do próprio app, com prints e números mostrando o que é cada coisa. */
export default function Aprender() {
  return (<>
    <div className="page-h"><div><span className="kicker">Aprender</span><h1>Como usar o TRADEON</h1>
      <p className="mt" style={{ margin: "6px 0 0" }}>Guias curtos, com prints do app e números mostrando o que é cada coisa. Comece pelo primeiro.</p></div></div>
    <ol className="gh" data-testid="guide-list">{GUIDES.map((g, i) => (
      <li key={g.slug}><Link href={`/aprender/guia/${g.slug}`} className="gh-card" data-testid="guide-card">
        <span className="gh-n">{i + 1}</span><i className="gh-ic"><Icon name={g.icon} size={20} /></i>
        <span className="gh-t"><b>{g.title}</b><small>{g.summary}</small></span><span className="gh-time mt">{g.time}</span></Link></li>))}</ol>
    <p className="src" style={{ marginTop: 16 }}>Os prints usam a conta demo com dados de exemplo. Operar futuros tem risco; o TRADEON não garante resultados.</p>
  </>);
}
