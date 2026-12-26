import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { getCatalog, getProgress, getModuleResources } from "@/services/academy";
import { getSessionUser } from "@/services/session";
import { Crumbs, Ring, moduleStats, Disclaimer } from "@/features/academy/ui";
import { Resources } from "@/features/academy/Resources";
import { Quiz } from "@/features/academy/Quiz";
import { Md } from "@/features/academy/Md";
import { LEVEL, minutes } from "@/lib/academy/meta";

export const dynamic = "force-dynamic";
export async function generateMetadata({ params }: { params: Promise<{ modulo: string }> }): Promise<Metadata> {
  const { modulo } = await params; const cat = await getCatalog(); const m = cat?.modules.find((x) => x.slug === modulo);
  return { title: m ? `${m.code} · ${m.title} — TRADEON Academy` : "TRADEON Academy" };
}

export default async function ModulePage({ params }: { params: Promise<{ modulo: string }> }) {
  const { modulo } = await params;
  const [cat, user] = await Promise.all([getCatalog(), getSessionUser()]);
  const m = cat?.modules.find((x) => x.slug === modulo); if (!cat || !m) notFound();
  const [prog, res] = await Promise.all([user ? getProgress() : null, getModuleResources(m.id)]);
  const s = moduleStats(m, cat.lessons, prog); const mp = prog?.modulesPassed[m.id];
  const next = s.ls.find((l) => prog?.lessons[l.id]?.status !== "completed") ?? s.ls[0];
  const idx = cat.modules.findIndex((x) => x.id === m.id); const nextMod = cat.modules[idx + 1];
  return (<>
    <Crumbs items={[["Academy", "/aprender"], [m.code, null]]} />
    <section className="card ac-mod-head">
      <div><span className="ac-kicker">{m.code} · {LEVEL[m.level]}</span><h1>{m.title}</h1>{m.subtitle && <p className="mt">{m.subtitle}</p>}
        <p className="src">{s.total} aulas · duração estimada {minutes(s.mins)} · nota mínima {m.pass_pct}%</p>
        <div className="row">{next && <Link className="btn" href={`/aprender/${m.slug}/${next.slug}`}>{s.done ? "Continuar" : "Começar"}: {next.title}</Link>}<a className="btn s" href="#quiz-module">Avaliação do módulo</a></div></div>
      {user && <div className="ac-hero-ring"><Ring pct={s.pct} size={104} /><span className="src">{s.done}/{s.total} aulas{mp ? ` · melhor nota ${Math.round(mp.best)}%` : ""}</span>{mp?.passed && <span className="bd">Aprovado</span>}</div>}
    </section>
    <div className="ac-grid2">
      <section className="card"><h2 className="cv-h">Apresentação</h2>{m.description && <Md text={m.description} />}</section>
      <section className="card"><h2 className="cv-h">Objetivos de aprendizagem</h2><ul className="ac-ul">{m.objectives.map((o, i) => <li key={i}>{o}</li>)}</ul>{m.completion_rule && <p className="src"><b>Critério de conclusão:</b> {m.completion_rule}</p>}</section>
    </div>
    <section className="card"><h2 className="cv-h">Aulas</h2>
      <ol className="ac-lessons">{s.ls.map((l, i) => { const st = prog?.lessons[l.id]; return (
        <li key={l.id} className={st?.status === "completed" ? "done" : st ? "started" : ""}>
          <Link href={`/aprender/${m.slug}/${l.slug}`}><span className="ac-l-n">{st?.status === "completed" ? "✓" : i + 1}</span><span className="ac-l-t">{l.title}</span><span className="src">{l.est_minutes} min{!l.required ? " · opcional" : ""}</span></Link>
        </li>); })}</ol>
    </section>
    {res.length > 0 && <Resources items={res} title="Vídeos e leituras recomendados" />}
    <Quiz scope="module" refId={m.id} title={`Avaliação do ${m.code}`} logged={!!user} intro={`${m.exam_size} questões sorteadas do banco do módulo (múltipla escolha, verdadeiro ou falso, gráficos, cálculos e situações práticas). Aprovação com ${m.pass_pct}% ou mais. Você pode refazer quantas vezes quiser — as questões mudam entre tentativas, quando possível.`} />
    {nextMod && <Link href={`/aprender/${nextMod.slug}`} className="card ac-next"><span className="src">Próximo módulo</span><b>{nextMod.code} · {nextMod.title}</b></Link>}
    <Disclaimer />
  </>);
}
