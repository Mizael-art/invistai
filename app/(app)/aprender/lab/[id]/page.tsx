import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getChallenge, getProgress } from "@/services/academy";
import { getSessionUser } from "@/services/session";
import { Crumbs } from "@/features/academy/ui";
import { LabRunner } from "@/features/academy/LabRunner";
import { LAB_CAT, LAB_KIND, LEVEL } from "@/lib/academy/meta";

export const dynamic = "force-dynamic";
export async function generateMetadata({ params }: { params: Promise<{ id: string }> }): Promise<Metadata> {
  const { id } = await params; const c = await getChallenge(id); return { title: c ? `${c.title} — Trading Lab` : "Trading Lab" };
}
export default async function Challenge({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params; const [c, user] = await Promise.all([getChallenge(id), getSessionUser()]); if (!c) notFound();
  const prog = user ? await getProgress() : null; const best = prog?.lab.find((x) => x.challenge_id === c.id)?.best ?? null;
  return (<>
    <Crumbs items={[["Academy", "/aprender"], ["Trading Lab", "/aprender/lab"], [c.title, null]]} />
    <div className="page-h"><div><span className="ac-kicker">{LAB_CAT[c.category]} · {LEVEL[c.difficulty]} · {LAB_KIND[c.kind]}</span><h1>{c.title}</h1></div></div>
    <LabRunner id={c.id} title={c.title} prompt={c.prompt} data={c.data} logged={!!user} best={best} />
    <p className="note">Exercício educacional e demonstrativo. Nenhuma decisão é garantida: o objetivo é treinar raciocínio, estrutura e gestão de risco, não prever o futuro.</p>
  </>);
}
