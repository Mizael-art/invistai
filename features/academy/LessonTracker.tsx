"use client";
import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { acPost, errMsg } from "./client";
import { pageScroller } from "@/lib/scroller";
import { achLabel } from "@/lib/academy/meta";

/** Conta o tempo de leitura (só com a aba visível e com atividade recente) e conclui a aula no banco. */
export function LessonTracker({ lessonId, minutes, done, seconds, logged, nextHref, nextTitle }: { lessonId: string; minutes: number; done: boolean; seconds: number; logged: boolean; nextHref: string | null; nextTitle: string | null }) {
  const router = useRouter();
  const need = Math.min(Math.max(Math.round(minutes * 60 * 0.3), 30), 180);
  const [sec, setSec] = useState(seconds); const [isDone, setDone] = useState(done); const [msg, setMsg] = useState(""); const [busy, setBusy] = useState(false); const [ach, setAch] = useState<string[]>([]);
  const acc = useRef(0); const lastAct = useRef(Date.now()); const scroll = useRef(0);
  useEffect(() => {
    if (!logged) return;
    const act = () => { lastAct.current = Date.now(); };
    const onScroll = () => { act(); const h = pageScroller(); scroll.current = Math.max(scroll.current, Math.round((h.scrollTop + h.clientHeight) / Math.max(h.scrollHeight, 1) * 100)); };
    document.addEventListener("scroll", onScroll, { capture: true, passive: true }); window.addEventListener("pointermove", act); window.addEventListener("keydown", act); window.addEventListener("touchstart", act, { passive: true });
    const tick = setInterval(() => { if (document.visibilityState === "visible" && Date.now() - lastAct.current < 120_000) { acc.current += 1; setSec((s) => s + 1); } }, 1000);
    const flush = () => { const s = Math.min(acc.current, 120); if (s <= 0) return; acc.current -= s; void acPost({ action: "touch", lesson: lessonId, seconds: s, scroll: Math.min(scroll.current, 100) }); };
    const beat = setInterval(flush, 15_000); const first = setTimeout(() => { void acPost({ action: "touch", lesson: lessonId, seconds: 0, scroll: 0 }); }, 1500);
    const onHide = () => { if (document.visibilityState === "hidden") flush(); };
    document.addEventListener("visibilitychange", onHide);
    return () => { flush(); clearInterval(tick); clearInterval(beat); clearTimeout(first); document.removeEventListener("scroll", onScroll, true); window.removeEventListener("pointermove", act); window.removeEventListener("keydown", act); window.removeEventListener("touchstart", act); document.removeEventListener("visibilitychange", onHide); };
  }, [logged, lessonId]);
  async function complete() {
    setBusy(true); setMsg("");
    const s = Math.min(acc.current, 120); if (s > 0) { acc.current -= s; await acPost({ action: "touch", lesson: lessonId, seconds: s, scroll: Math.min(scroll.current, 100) }); }
    const r = await acPost<{ ok: boolean; error?: string; need_seconds?: number; seconds?: number; achievements?: string[] }>({ action: "complete", lesson: lessonId });
    setBusy(false);
    if (!r.ok) { setMsg(errMsg(r.error)); return; }
    if (!r.data.ok) { const left = Math.max((r.data.need_seconds ?? need) - (r.data.seconds ?? sec), 1); setMsg(`Continue lendo: faltam cerca de ${left < 60 ? `${left} s` : `${Math.ceil(left / 60)} min`} de leitura para concluir esta aula.`); return; }
    setDone(true); setAch(r.data.achievements ?? []); router.refresh();
  }
  if (!logged) return <div className="card ac-track"><p className="mt">Você está lendo como visitante. <Link href="/login?next=/aprender">Entre</Link> para salvar o progresso, fazer os quizzes e conquistar o certificado.</p>{nextHref && <Link className="btn s" href={nextHref}>Próxima aula →</Link>}</div>;
  const pct = Math.min(100, Math.round(sec / need * 100));
  return (
    <div className="card ac-track" data-testid="lesson-track">
      {isDone ? <p className="ac-done">✓ Aula concluída{ach.length ? ` · Nova conquista: ${ach.map((a) => achLabel(a).t).join(", ")}` : ""}</p> : <>
        <div className="ac-track-row"><span className="src">Tempo de leitura</span><div className="pb" style={{ flex: 1 }}><i style={{ width: `${pct}%` }} /></div><span className="src num">{pct}%</span></div>
        <button className="btn" onClick={complete} disabled={busy}>{busy ? "Salvando…" : "Marcar aula como concluída"}</button>
      </>}
      {msg && <p className="mt" role="status">{msg}</p>}
      {nextHref && <Link className={`btn ${isDone ? "" : "s"}`} href={nextHref}>Próxima: {nextTitle} →</Link>}
    </div>
  );
}
