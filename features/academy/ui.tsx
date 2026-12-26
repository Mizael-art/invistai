import Link from "next/link";
import type { AcLessonLite, AcModule, AcProgress } from "@/services/academy";
import { LEVEL, minutes } from "@/lib/academy/meta";

/** Peças visuais compartilhadas da Academy (servidor). */
export function Ring({ pct, size = 64, label }: { pct: number; size?: number; label?: string }) {
  const r = size / 2 - 5, c = 2 * Math.PI * r; const p = Math.max(0, Math.min(100, pct));
  return <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} className="ac-ring" role="img" aria-label={`${Math.round(p)}%`}>
    <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="var(--sf3)" strokeWidth={6} />
    <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="var(--g)" strokeWidth={6} strokeLinecap="round" strokeDasharray={`${c * p / 100} ${c}`} transform={`rotate(-90 ${size / 2} ${size / 2})`} />
    <text x="50%" y="50%" dominantBaseline="central" textAnchor="middle" fontSize={size / 4.4} fontWeight={700} fill="var(--tx)">{label ?? `${Math.round(p)}%`}</text>
  </svg>;
}
export function Crumbs({ items }: { items: [string, string | null][] }) {
  return <nav className="ac-crumbs" aria-label="Navegação">{items.map(([t, h], i) => <span key={i}>{h ? <Link href={h}>{t}</Link> : <span aria-current="page">{t}</span>}{i < items.length - 1 && <span aria-hidden="true"> / </span>}</span>)}</nav>;
}
export function moduleStats(m: AcModule, lessons: AcLessonLite[], prog: AcProgress | null) {
  const ls = lessons.filter((l) => l.module_id === m.id); const done = ls.filter((l) => prog?.lessons[l.id]?.status === "completed").length;
  const mins = ls.reduce((a, l) => a + l.est_minutes, 0); const passed = !!prog?.modulesPassed[m.id]?.passed;
  return { ls, done, total: ls.length, mins, passed, pct: ls.length ? done / ls.length * 100 : 0, started: ls.some((l) => prog?.lessons[l.id]) };
}
export function ModuleCard({ m, lessons, prog }: { m: AcModule; lessons: AcLessonLite[]; prog: AcProgress | null }) {
  const s = moduleStats(m, lessons, prog);
  return <Link href={`/aprender/${m.slug}`} className={`card ac-mod ${s.passed ? "passed" : ""}`} data-testid="ac-module">
    <div className="ac-mod-top"><span className="ac-mod-code">{m.code}</span>{s.passed ? <span className="bd">Aprovado</span> : s.started ? <span className="bd a">Em andamento</span> : <span className="bd v">{LEVEL[m.level]}</span>}</div>
    <b className="ac-mod-t">{m.title}</b>
    {m.subtitle && <p className="src">{m.subtitle}</p>}
    <div className="ac-mod-foot"><span className="src">{s.total} aulas · {minutes(s.mins)}</span>{prog && <span className="src num">{s.done}/{s.total}</span>}</div>
    {prog && <div className="pb"><i style={{ width: `${s.pct}%` }} /></div>}
  </Link>;
}
/** Próxima aula: a primeira não concluída, seguindo a ordem da trilha; prefere continuar a última aberta se ainda não concluída. */
export function nextLesson(modules: AcModule[], lessons: AcLessonLite[], prog: AcProgress | null) {
  const order = modules.flatMap((m) => lessons.filter((l) => l.module_id === m.id).map((l) => ({ l, m })));
  const last = prog?.user?.last_lesson_id ? order.find((x) => x.l.id === prog.user!.last_lesson_id) : undefined;
  if (last && prog?.lessons[last.l.id]?.status !== "completed") return last;
  return order.find((x) => prog?.lessons[x.l.id]?.status !== "completed") ?? null;
}
export const Disclaimer = () => <p className="note ac-disc">A TRADEON Academy oferece educação, não garantia de resultados. Trading envolve riscos; em mercado futuro e com alavancagem as perdas podem ser rápidas e, conforme o produto e a margem, superiores ao esperado. Não existe estratégia infalível, resultados passados não garantem resultados futuros e as Calls VIP não garantem rentabilidade. Priorize simulação antes de qualquer operação real.</p>;
