import type { Metadata } from "next";
import Link from "next/link";
import { listChallenges, getProgress } from "@/services/academy";
import { getSessionUser } from "@/services/session";
import { Crumbs } from "@/features/academy/ui";
import { LAB_CAT, LAB_KIND, LEVEL } from "@/lib/academy/meta";

export const metadata: Metadata = { title: "TRADEON Trading Lab — Academy" };
export const dynamic = "force-dynamic";

export default async function Lab({ searchParams }: { searchParams: Promise<{ cat?: string; nivel?: string }> }) {
  const sp = await searchParams; const [all, user] = await Promise.all([listChallenges(), getSessionUser()]);
  const prog = user ? await getProgress() : null; const best = new Map(prog?.lab.map((x) => [x.challenge_id, x]) ?? []);
  const items = all.filter((c) => (!sp.cat || c.category === sp.cat) && (!sp.nivel || c.difficulty === sp.nivel));
  const cats = [...new Set(all.map((c) => c.category))];
  const byCat = cats.map((k) => { const cs = all.filter((c) => c.category === k); const d = cs.filter((c) => best.has(c.id)); return { k, n: cs.length, done: d.length, avg: d.length ? d.reduce((a, c) => a + best.get(c.id)!.best, 0) / d.length : null }; });
  const done = prog?.lab.length ?? 0; const avg = done ? prog!.lab.reduce((a, x) => a + x.best, 0) / done : 0;
  const need = Math.min(8, all.length);
  const q = (o: Record<string, string | undefined>) => { const u = new URLSearchParams(); const v = { cat: sp.cat, nivel: sp.nivel, ...o }; for (const [k, x] of Object.entries(v)) if (x) u.set(k, x); const s = u.toString(); return s ? `?${s}` : ""; };
  return (<>
    <Crumbs items={[["Academy", "/aprender"], ["Trading Lab", null]]} />
    <section className="ac-hero sm"><div className="ac-hero-in"><span className="ac-kicker">TRADEON TRADING LAB</span><h1>Pratique antes de arriscar.</h1>
      <p>Gráficos demonstrativos com revelação progressiva: analise, marque zonas no gráfico, monte operações simuladas e receba correção. A nota avalia identificação, justificativa e gestão de risco — não só se você "acertou a direção".</p>
      <p className="src">Todo o ambiente é educacional: dados simulados, sem dinheiro real e sem conexão com corretoras.</p></div></section>
    {user && <section className="ac-kpis">
      <div className="card"><span className="src">Desafios concluídos</span><b className="num">{done} / {all.length}</b></div>
      <div className="card"><span className="src">Média (melhor nota de cada)</span><b className="num">{Math.round(avg)}%</b></div>
      <div className="card"><span className="src">Para o certificado</span><b className="num">{Math.min(done, need)} / {need}</b><small className="src">média mínima 60%</small></div>
    </section>}
    {user && done > 0 && <section className="card"><h2 className="cv-h">Evolução por categoria</h2><div className="tw"><table className="ac-table"><thead><tr><th>Categoria</th><th>Feitos</th><th>Média</th></tr></thead><tbody>{byCat.map((r) => <tr key={r.k}><td>{LAB_CAT[r.k] ?? r.k}</td><td>{r.done}/{r.n}</td><td>{r.avg === null ? "—" : `${Math.round(r.avg)}%`}</td></tr>)}</tbody></table></div></section>}
    <div className="ac-filters">
      <div className="seg"><Link href={`/aprender/lab${q({ cat: undefined })}`} className={!sp.cat ? "on" : ""}>Todas</Link>{cats.map((k) => <Link key={k} href={`/aprender/lab${q({ cat: k })}`} className={sp.cat === k ? "on" : ""}>{LAB_CAT[k] ?? k}</Link>)}</div>
      <div className="seg">{[undefined, "iniciante", "intermediario", "avancado"].map((n) => <Link key={n ?? "all"} href={`/aprender/lab${q({ nivel: n })}`} className={sp.nivel === n ? "on" : ""}>{n ? LEVEL[n] : "Todos os níveis"}</Link>)}</div>
    </div>
    <div className="ac-mods">{items.map((c) => { const b = best.get(c.id); return (
      <Link key={c.id} href={`/aprender/lab/${c.id}`} className="card ac-mod" data-testid="lab-item">
        <div className="ac-mod-top"><span className="ac-mod-code">{LAB_CAT[c.category] ?? c.category}</span><span className="bd v">{LEVEL[c.difficulty]}</span></div>
        <b className="ac-mod-t">{c.title}</b><p className="src">{LAB_KIND[c.kind] ?? c.kind}</p>
        <div className="ac-mod-foot">{b ? <span className="bd">Melhor nota {Math.round(b.best)}% · {b.attempts} tentativa(s)</span> : <span className="src">Não iniciado</span>}</div>
      </Link>); })}</div>
    {!items.length && <p className="note">Nenhum desafio neste filtro.</p>}
  </>);
}
