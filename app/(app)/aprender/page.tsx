import type { Metadata } from "next";
import Link from "next/link";
import { getCatalog, getProgress, listChallenges, getRequirements } from "@/services/academy";
import { getSessionUser } from "@/services/session";
import { ModuleCard, Ring, nextLesson, moduleStats, Disclaimer } from "@/features/academy/ui";
import { achLabel, minutes } from "@/lib/academy/meta";
import { Icon } from "@/components/ui/Icon";

export const metadata: Metadata = { title: "TRADEON Academy — Aprenda. Pratique. Evolua." };
export const dynamic = "force-dynamic";

const ENC = ["Constância vale mais que intensidade: uma aula por dia já é progresso.", "Errar no Trading Lab é barato. Errar no mercado real, não. Aproveite o laboratório.", "Antes de buscar rentabilidade, aprenda a sobreviver: risco pequeno, stop sempre.", "Cada aula concluída é uma decisão a menos tomada no escuro."];

export default async function Academy() {
  const [cat, user] = await Promise.all([getCatalog(), getSessionUser()]);
  const [prog, labs, req] = await Promise.all([user ? getProgress() : null, listChallenges(), user ? getRequirements() : null]);
  if (!cat) return <p className="note" role="alert">Não foi possível carregar a Academy agora. Tente novamente em instantes.</p>;
  const { modules, lessons } = cat;
  const total = lessons.filter((l) => l.required).length; const done = lessons.filter((l) => prog?.lessons[l.id]?.status === "completed").length;
  const pct = total ? done / total * 100 : 0; const next = nextLesson(modules, lessons, prog);
  const allMin = lessons.reduce((a, l) => a + l.est_minutes, 0);
  const inProgress = modules.filter((m) => { const s = moduleStats(m, lessons, prog); return s.started && !s.passed; });
  const labDone = new Set(prog?.lab.map((x) => x.challenge_id)); const pendingLab = labs.filter((c) => !labDone.has(c.id)).slice(0, 3);
  const enc = ENC[new Date().getDate() % ENC.length];
  return (<>
    <section className="ac-hero" data-testid="ac-hero">
      <div className="ac-hero-in">
        <span className="ac-kicker">TRADEON ACADEMY</span>
        <h1>Aprenda. Pratique. <span>Evolua.</span></h1>
        <p>Do primeiro candle à sua evolução no mercado: {modules.length} módulos, {lessons.length} aulas (~{minutes(allMin)}), avaliações comentadas, Trading Lab com gráficos demonstrativos e certificado de conclusão.</p>
        <div className="row">
          {next ? <Link className="btn" href={`/aprender/${next.m.slug}/${next.l.slug}`}>{done ? "Continuar" : "Começar"}: {next.l.title.replace(/^Comece aqui:\s*/i, "")}</Link> : <Link className="btn" href="/aprender/certificado">Ver certificado</Link>}
          {!user && <Link className="btn s" href="/login?next=/aprender">Entrar para salvar o progresso</Link>}
          <Link className="btn s" href="/aprender/lab">Trading Lab</Link>
        </div>
      </div>
      {user && <div className="ac-hero-ring"><Ring pct={pct} size={120} /><span className="src">progresso geral</span></div>}
    </section>

    {user && prog && <section className="ac-kpis" aria-label="Seu desempenho">
      <div className="card"><span className="src">Aulas concluídas</span><b className="num">{done} / {total}</b></div>
      <div className="card"><span className="src">Tempo de estudo</span><b className="num">{minutes(Math.round((prog.user?.total_seconds ?? 0) / 60))}</b></div>
      <div className="card"><span className="src">Sequência de estudos</span><b className="num">{prog.user?.streak_days ?? 0} dia(s)</b><small className="src">melhor: {prog.user?.best_streak ?? 0} · um dia de pausa não zera</small></div>
      <div className="card"><span className="src">Módulos aprovados</span><b className="num">{Object.values(prog.modulesPassed).filter((x) => x.passed).length} / {modules.filter((m) => m.required).length}</b></div>
      <div className="card"><span className="src">Trading Lab</span><b className="num">{prog.lab.length} desafios</b>{prog.lab.length > 0 && <small className="src">média {Math.round(prog.lab.reduce((a, x) => a + x.best, 0) / prog.lab.length)}%</small>}</div>
    </section>}
    {user && <p className="ac-enc">{enc}</p>}

    {inProgress.length > 0 && <section><h2 className="ac-h2">Cursos em andamento</h2><div className="ac-mods">{inProgress.slice(0, 3).map((m) => <ModuleCard key={m.id} m={m} lessons={lessons} prog={prog} />)}</div></section>}

    <section><div className="ac-h2-row"><h2 className="ac-h2">Formação em Mercado Financeiro e Trading</h2><span className="src">Trilha progressiva — comece pelo Módulo 01</span></div>
      <div className="ac-mods">{modules.map((m) => <ModuleCard key={m.id} m={m} lessons={lessons} prog={prog} />)}</div></section>

    <section className="ac-tools">
      <Link href="/aprender/lab" className="card ac-tool"><Icon name="radar" size={20} /><div><b>Trading Lab</b><p className="src">Analise gráficos, marque zonas, monte operações simuladas e receba correção.</p></div></Link>
      <Link href="/aprender/ferramentas" className="card ac-tool"><Icon name="market" size={20} /><div><b>Calculadora e simulador</b><p className="src">Calcule risco e tamanho de posição e simule operações sem dinheiro real.</p></div></Link>
      <Link href="/aprender/glossario" className="card ac-tool"><Icon name="learn" size={20} /><div><b>Glossário</b><p className="src">Todos os termos técnicos do curso, pesquisáveis.</p></div></Link>
      <Link href="/aprender/certificado" className="card ac-tool"><Icon name="vip" size={20} /><div><b>Certificado</b><p className="src">{req ? (req.certificate ? "Certificado emitido." : `${req.lessons_done}/${req.lessons_required} aulas · ${req.modules_passed}/${req.modules_required} módulos · ${req.final_passed ? "final aprovada" : "final pendente"}`) : "Veja os requisitos do certificado de conclusão."}</p></div></Link>
    </section>

    {user && prog && <div className="ac-grid2">
      <section className="card"><h2 className="cv-h">Desafios pendentes</h2>{pendingLab.length ? <ul className="ac-ul">{pendingLab.map((c) => <li key={c.id}><Link href={`/aprender/lab/${c.id}`}>{c.title}</Link></li>)}</ul> : <p className="mt">Você já fez todos os desafios publicados. Refaça para melhorar a nota.</p>}</section>
      <section className="card"><h2 className="cv-h">Conquistas</h2>{prog.achievements.length ? <div className="ac-achs">{prog.achievements.slice(0, 8).map((a) => { const l = achLabel(a.key, modules); return <span key={a.key} className="ac-ach" title={l.d}>◆ {l.t}</span>; })}</div> : <p className="mt">Conclua sua primeira aula para ganhar a primeira conquista.</p>}</section>
      <section className="card ac-span2"><h2 className="cv-h">Histórico de aprendizado</h2>{prog.history.length ? <ul className="ac-hist">{prog.history.slice(0, 10).map((h, i) => { const ls = lessons.find((l) => l.id === h.title); return <li key={i}><span className="src">{new Date(h.at).toLocaleDateString("pt-BR")}</span> {h.kind === "lesson" ? <>Aula concluída: <b>{ls?.title ?? "aula"}</b></> : <>{h.title}: <b>{h.detail}</b></>}</li>; })}</ul> : <p className="mt">Seu histórico aparece aqui conforme você estuda.</p>}</section>
    </div>}
    <Disclaimer />
  </>);
}
