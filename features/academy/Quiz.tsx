"use client";
import { pageScroller } from "@/lib/scroller";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { DidacticChart } from "./CandleChart";
import { acPost, errMsg } from "./client";
import { achLabel } from "@/lib/academy/meta";

type Q = { id: string; kind: string; prompt: string; chart: { preset?: string } | null; options: { id: string; text: string }[] };
type Rev = { id: string; prompt: string; chosen: string | null; answer: string; correct: boolean; explanation: string; chart: { preset?: string } | null; options: { id: string; text: string; why?: string }[] };
type Res = { correct: number; total: number; score_pct: number; pass_pct: number; passed: boolean; review: Rev[]; achievements: string[] };
const KIND: Record<string, string> = { mc: "Múltipla escolha", tf: "Verdadeiro ou falso", chart: "Interpretação de gráfico", calc: "Cálculo", scenario: "Situação prática", structure: "Estrutura" };
const BLOCK: Record<string, string> = { lessons_pending: "Conclua todas as aulas obrigatórias antes da avaliação geral.", modules_pending: "Seja aprovado em todas as avaliações de módulo antes da avaliação geral.", no_questions: "Ainda não há questões publicadas para esta avaliação." };

/** Quiz/avaliação montado e corrigido no banco. scope: lesson (revisão), module (avaliação do módulo) ou final. */
export function Quiz({ scope, refId, title, logged, intro }: { scope: "lesson" | "module" | "final"; refId: string | null; title: string; logged: boolean; intro?: string }) {
  const router = useRouter();
  const [st, setSt] = useState<"idle" | "loading" | "open" | "sending" | "done">("idle");
  const [qs, setQs] = useState<Q[]>([]); const [att, setAtt] = useState(""); const [pass, setPass] = useState(70);
  const [ans, setAns] = useState<Record<string, string>>({}); const [res, setRes] = useState<Res | null>(null); const [err, setErr] = useState("");
  async function start() {
    setErr(""); setSt("loading");
    const r = await acPost<{ ok: boolean; error?: string; attempt_id: string; pass_pct: number; questions: Q[] }>({ action: "quiz_start", scope, ref: refId });
    if (!r.ok) { setErr(errMsg(r.error)); setSt("idle"); return; }
    if (!r.data.ok) { setErr(BLOCK[r.data.error ?? ""] ?? errMsg(r.data.error ?? "")); setSt("idle"); return; }
    setQs(r.data.questions); setAtt(r.data.attempt_id); setPass(r.data.pass_pct); setAns({}); setRes(null); setSt("open");
  }
  async function submit() {
    setErr(""); setSt("sending");
    const r = await acPost<Res>({ action: "quiz_submit", attempt: att, answers: ans });
    if (!r.ok) { setErr(errMsg(r.error)); setSt("open"); return; }
    setRes(r.data); setSt("done"); router.refresh();
    const sc = pageScroller(), box = document.getElementById(`quiz-${scope}`);
    if (box) sc.scrollTo({ top: sc.scrollTop + box.getBoundingClientRect().top - 80, behavior: "smooth" });
  }
  if (!logged) return <section className="card ac-quiz" id={`quiz-${scope}`}><h2 className="cv-h">{title}</h2><p className="mt">Entre na sua conta para fazer {scope === "lesson" ? "o quiz" : "a avaliação"} e salvar sua nota.</p><a className="btn" href="/login?next=/aprender">Entrar</a></section>;
  const answered = qs.filter((q) => ans[q.id]).length;
  return (
    <section className="card ac-quiz" id={`quiz-${scope}`} data-testid={`quiz-${scope}`}>
      <div className="ac-quiz-h"><h2 className="cv-h">{title}</h2>{st === "open" && <span className="src">{answered} de {qs.length} respondidas · mínimo {pass}%</span>}</div>
      {st === "idle" || st === "loading" ? <>
        {intro && <p className="mt">{intro}</p>}
        <button className="btn" onClick={start} disabled={st === "loading"}>{st === "loading" ? "Preparando…" : res ? "Refazer" : "Começar"}</button>
      </> : null}
      {(st === "open" || st === "sending") && <>
        <ol className="ac-qs">{qs.map((q, n) => (
          <li key={q.id} className="ac-q">
            <span className="src">{n + 1}. {KIND[q.kind] ?? "Questão"}</span>
            <p className="ac-q-p">{q.prompt}</p>
            {q.chart?.preset && <DidacticChart name={q.chart.preset} caption={false} />}
            <div className="ac-opts" role="radiogroup" aria-label={`Questão ${n + 1}`}>
              {q.options.map((o) => <label key={o.id} className={`ac-opt ${ans[q.id] === o.id ? "on" : ""}`}><input type="radio" name={q.id} checked={ans[q.id] === o.id} onChange={() => setAns({ ...ans, [q.id]: o.id })} />{o.text}</label>)}
            </div>
          </li>))}</ol>
        <button className="btn" onClick={submit} disabled={st === "sending" || answered < qs.length}>{st === "sending" ? "Corrigindo…" : answered < qs.length ? `Responda todas (${qs.length - answered} faltando)` : "Enviar respostas"}</button>
      </>}
      {st === "done" && res && <>
        <div className={`ac-score ${res.passed ? "ok" : "no"}`} role="status">
          <b className="num">{Number(res.score_pct).toLocaleString("pt-BR")}%</b>
          <div><b>{res.passed ? "Aprovado" : "Ainda não foi desta vez"}</b><span className="src">{res.correct} de {res.total} corretas · mínimo {res.pass_pct}%</span></div>
        </div>
        {res.achievements?.length > 0 && <p className="ac-ach-new">Nova conquista: {res.achievements.map((a) => achLabel(a).t).join(", ")}</p>}
        <h3>Correção comentada</h3>
        <ol className="ac-qs">{res.review.map((q, n) => (
          <li key={q.id} className={`ac-q rev ${q.correct ? "ok" : "no"}`}>
            <span className="src">{n + 1}. {q.correct ? "✓ Correta" : "✗ Incorreta"}</span>
            <p className="ac-q-p">{q.prompt}</p>
            {q.chart?.preset && <DidacticChart name={q.chart.preset} caption={false} />}
            <ul className="ac-opts">{q.options.map((o) => <li key={o.id} className={`ac-opt ${o.id === q.answer ? "right" : o.id === q.chosen ? "wrong" : ""}`}><b>{o.text}</b>{o.why && <small>{o.why}</small>}</li>)}</ul>
            <p className="ac-expl">{q.explanation}</p>
          </li>))}</ol>
        <button className="btn s" onClick={start}>Refazer com outras questões</button>
      </>}
      {err && <p className="err" role="alert">{err}</p>}
    </section>
  );
}
