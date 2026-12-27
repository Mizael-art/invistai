import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { GUIDES, guide } from "@/lib/guide/content";
import { Shot } from "@/features/guide/Shot";
import { InstallArt } from "@/features/guide/InstallArt";
import { InstallCard } from "@/features/guide/InstallCard";

export function generateStaticParams() { return GUIDES.map((g) => ({ slug: g.slug })); }
export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> { const g = guide((await params).slug); return { title: g ? `${g.title} — Aprender` : "Aprender" }; }
/** Um guia: passos numerados, texto simples, print com marcadores e dica. */
export default async function Guia({ params }: { params: Promise<{ slug: string }> }) {
  const g = guide((await params).slug); if (!g) notFound();
  const i = GUIDES.indexOf(g); const next = GUIDES[i + 1]; const prev = GUIDES[i - 1];
  return (<article className="gd">
    <nav className="gd-crumb"><Link href="/aprender">Aprender</Link> <span aria-hidden>›</span> <span>{g.group}</span></nav>
    <h1>{g.title}</h1><p className="mt gd-sum">{g.summary} · {g.time}</p>{g.slug === "instalar" && <InstallCard guide />}
    <ol className="gd-steps">{g.steps.map((s, k) => (<li key={k} className="gd-step" data-testid="guide-step">
      <h2><span className="gd-n">{k + 1}</span>{s.title}</h2><p>{s.text}</p>
      {s.art && <InstallArt id={s.art} />}{s.shot && <Shot id={s.shot} alt={`Print: ${s.title}`} />}
      {s.tip && <p className="gd-tip"><b>Dica:</b> {s.tip}</p>}</li>))}</ol>
    <div className="gd-nav">{prev ? <Link className="btn s" href={`/aprender/guia/${prev.slug}`}>{prev.title}</Link> : <span />}
      {next ? <Link className="btn" href={`/aprender/guia/${next.slug}`} data-testid="guide-next">Próximo: {next.title}</Link> : <Link className="btn" href="/aprender">Voltar aos guias</Link>}</div>
  </article>);
}
