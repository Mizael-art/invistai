import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { getCatalog, getLesson, getProgress, listChallenges } from "@/services/academy";
import { getSessionUser } from "@/services/session";
import { Crumbs, Disclaimer } from "@/features/academy/ui";
import { Md, inline } from "@/features/academy/Md";
import { Resources } from "@/features/academy/Resources";
import { Quiz } from "@/features/academy/Quiz";
import { LessonTracker } from "@/features/academy/LessonTracker";
import { LEVEL, LAB_CAT } from "@/lib/academy/meta";

export const dynamic = "force-dynamic";
export async function generateMetadata({ params }: { params: Promise<{ aula: string }> }): Promise<Metadata> {
  const { aula } = await params; const r = await getLesson(aula); return { title: r ? `${r.lesson.title} — TRADEON Academy` : "TRADEON Academy" };
}

export default async function LessonPage({ params }: { params: Promise<{ modulo: string; aula: string }> }) {
  const { modulo, aula } = await params;
  const [cat, data, user] = await Promise.all([getCatalog(), getLesson(aula), getSessionUser()]);
  const m = cat?.modules.find((x) => x.slug === modulo);
  if (!cat || !m || !data || data.lesson.module_id !== m.id) notFound();
  const { lesson: l, resources } = data;
  const [prog, labs] = await Promise.all([user ? getProgress() : null, listChallenges()]);
  const order = cat.modules.flatMap((mm) => cat.lessons.filter((x) => x.module_id === mm.id).map((x) => ({ x, mm })));
  const pos = order.findIndex((o) => o.x.id === l.id); const prev = order[pos - 1]; const next = order[pos + 1];
  const inMod = cat.lessons.filter((x) => x.module_id === m.id); const n = inMod.findIndex((x) => x.id === l.id) + 1;
  const st = prog?.lessons[l.id];
  const related = labs.filter((c) => c.lesson_tags.some((t) => l.lab_tags.includes(t))).slice(0, 4);
  return (<article className="ac-lesson">
    <Crumbs items={[["Academy", "/aprender"], [m.code, `/aprender/${m.slug}`], [`Aula ${n}`, null]]} />
    <header className="ac-l-head">
      <span className="ac-kicker">{m.code} · Aula {n} de {inMod.length}</span>
      <h1>{l.title}</h1>
      <div className="ac-l-meta"><span className="bd v">{LEVEL[l.level]}</span><span className="src">⏱ {l.est_minutes} min</span>{st?.status === "completed" && <span className="bd">Concluída</span>}</div>
      {l.objective && <p className="ac-obj"><b>Objetivo:</b> {l.objective}</p>}
    </header>
    {l.intro && <p className="ac-intro">{inline(l.intro)}</p>}
    <Md text={l.body} />
    {l.summary && <section className="card ac-sum"><h2 className="cv-h">Resumo</h2><Md text={l.summary} /></section>}
    {l.glossary.length > 0 && <section className="card"><h2 className="cv-h">Glossário da aula</h2><dl className="ac-gl">{l.glossary.map((g) => <div key={g.term}><dt>{g.term}</dt><dd>{g.def}</dd></div>)}</dl></section>}
    {l.exercises.length > 0 && <section className="card"><h2 className="cv-h">Exercícios</h2>{l.exercises.map((e, i) => <details key={i} className="ac-ex"><summary>{e.q}</summary>{e.hint && <p className="src">Dica: {e.hint}</p>}{e.answer && <p><b>Resposta comentada:</b> {e.answer}</p>}</details>)}</section>}
    {related.length > 0 && <section className="card"><h2 className="cv-h">Pratique no Trading Lab</h2><ul className="ac-ul">{related.map((c) => <li key={c.id}><Link href={`/aprender/lab/${c.id}`}>{c.title}</Link> <span className="src">· {LAB_CAT[c.category]}</span></li>)}</ul></section>}
    <Resources items={resources} />
    <Quiz scope="lesson" refId={l.id} title="Quiz de revisão" logged={!!user} intro="Questões rápidas sobre esta aula, com correção comentada. O quiz de revisão não conta para o certificado, mas as mesmas ideias caem na avaliação do módulo." />
    <LessonTracker lessonId={l.id} minutes={l.est_minutes} done={st?.status === "completed"} seconds={st?.seconds ?? 0} logged={!!user}
      nextHref={next ? `/aprender/${next.mm.slug}/${next.x.slug}` : null} nextTitle={next?.x.title ?? null} />
    <nav className="ac-pn">{prev ? <Link href={`/aprender/${prev.mm.slug}/${prev.x.slug}`}>← {prev.x.title}</Link> : <span />}{next ? <Link href={`/aprender/${next.mm.slug}/${next.x.slug}`}>{next.x.title} →</Link> : <Link href="/aprender/avaliacao-final">Avaliação geral →</Link>}</nav>
    <Disclaimer />
  </article>);
}
