"use client";
import { useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import type { Candle } from "@/lib/academy/gen";
import { CandleChart, layout, rangeOf, fmt, type UserMark } from "./CandleChart";
import { acPost, errMsg, num } from "./client";
import { calcRisk } from "@/lib/academy/risk";
import { achLabel } from "@/lib/academy/meta";

type Task = { id: string; type: string; prompt: string; options?: { id: string; text: string }[]; unit?: string; help?: string; min?: number };
type Data = { symbol: string; tf: string; data_kind: string; context: string | null; candles: Candle[]; ema: number[] | null; pane: "volume" | "rsi" | "macd" | null; tasks: Task[] };
type Trade = { side: "long" | "short"; entry: string; stop: string; tp: string; risk_pct: string; capital: string; leverage: string };
type BD = { id: string; type: string; points: number; got: number; answer: unknown; notes: string[]; expected: Record<string, unknown>; explain: string };
type Res = { score: number; max: number; pct: number; breakdown: BD[]; trade: null | { rr: number; result: string; r: number; bars: number; filled: boolean; risk_money: number; qty: number; notional: number; margin: number; pnl: number; margin_exceeds: boolean }; reveal: { candles?: Candle[] }; debrief: string; achievements: string[] };
type Pick = { task: string; field: "zone" | "level" | "candle" | "entry" | "stop" | "tp"; first?: number } | null;

const NOTE: Record<string, string> = { side_ok: "Direção coerente com o contexto", side_bad: "Direção contrária ao contexto do desafio", stop_ok: "Stop além do ponto de invalidação", stop_bad: "Stop antes do ponto de invalidação (dentro da zona/estrutura)", rr_ok: "R:R atende ao mínimo", rr_bad: "R:R abaixo do mínimo", risk_ok: "Risco por operação dentro do limite", risk_bad: "Risco por operação acima do limite", entry_ok: "Entrada na região planejada", entry_bad: "Entrada fora da região planejada", invalid_levels: "Níveis incoerentes (stop/alvo do lado errado ou vazios)" };
const RESULT: Record<string, string> = { alvo: "Alvo atingido", stop: "Stop atingido", aberta: "Ainda aberta no fim da continuação", nao_executada: "Ordem não executada (o preço não chegou à entrada)" };
const W = 760;

export function LabRunner({ id, title, prompt, data, logged, best }: { id: string; title: string; prompt: string; data: Data; logged: boolean; best: number | null }) {
  const router = useRouter();
  const [a, setA] = useState<Record<string, unknown>>({}); const [trade, setTrade] = useState<Trade>({ side: "long", entry: "", stop: "", tp: "", risk_pct: "1", capital: "1000", leverage: "3" });
  const [pick, setPick] = useState<Pick>(null); const [res, setRes] = useState<Res | null>(null); const [busy, setBusy] = useState(false); const [err, setErr] = useState("");
  const svgBox = useRef<HTMLDivElement>(null);
  const c = data.candles; const hasChart = c.length > 0; const H = data.pane ? 400 : 330;
  const all = res?.reveal?.candles?.length ? [...c, ...res.reveal.candles] : c;
  const range = useMemo(() => (hasChart ? rangeOf(all) : ([0, 1] as [number, number])), [all, hasChart]);
  const dec = c[0] && c[0].c >= 1000 ? 0 : 2;
  const set = (k: string, v: unknown) => setA((p) => ({ ...p, [k]: v }));
  const tradeTask = data.tasks.find((t) => t.type === "trade");

  function onClick(e: React.MouseEvent) {
    if (!pick || !svgBox.current || res) return;
    const r = svgBox.current.getBoundingClientRect(); const sx = (e.clientX - r.left) / r.width * W, sy = (e.clientY - r.top) / r.height * H;
    const L = layout(c.length, W, H, !!data.pane); const price = range[1] - (sy - L.padT) / L.mainH * (range[1] - range[0]); const idx = Math.max(0, Math.min(c.length - 1, Math.floor((sx - L.padL) / L.cw)));
    const p = Number(price.toFixed(dec === 0 ? 0 : 2));
    if (pick.field === "zone") { if (pick.first === undefined) { setPick({ ...pick, first: p }); return; } set(pick.task, { lo: String(Math.min(pick.first, p)), hi: String(Math.max(pick.first, p)) }); }
    else if (pick.field === "level") set(pick.task, String(p));
    else if (pick.field === "candle") set(pick.task, idx);
    else setTrade((t) => ({ ...t, [pick.field]: String(p) }));
    setPick(null);
  }
  const marks: UserMark[] = [];
  for (const t of data.tasks) {
    const v = a[t.id] as { lo?: string; hi?: string } | string | number | undefined;
    if (t.type === "zone" && v && typeof v === "object" && v.lo && v.hi) marks.push({ kind: "zone", lo: num(v.lo), hi: num(v.hi), label: "Sua zona", tone: "m" });
    if (t.type === "level" && v !== undefined && v !== "" && !t.unit) marks.push({ kind: "level", price: num(String(v)), label: "Seu nível", tone: "m" });
    if (t.type === "candle" && typeof v === "number") marks.push({ kind: "candle", i: v, tone: "m" });
  }
  if (tradeTask) { if (num(trade.entry) > 0) marks.push({ kind: "level", price: num(trade.entry), label: "Entrada", tone: "w" }); if (num(trade.stop) > 0) marks.push({ kind: "level", price: num(trade.stop), label: "Stop", tone: "r" }); if (num(trade.tp) > 0) marks.push({ kind: "level", price: num(trade.tp), label: "Alvo", tone: "g" }); }
  if (pick?.field === "zone" && pick.first !== undefined) marks.push({ kind: "level", price: pick.first, label: "1º clique", tone: "a" });

  async function submit() {
    setErr(""); setBusy(true);
    const answers: Record<string, unknown> = {};
    for (const t of data.tasks) {
      const v = a[t.id];
      if (t.type === "zone" && v && typeof v === "object") answers[t.id] = { lo: num((v as { lo: string }).lo), hi: num((v as { hi: string }).hi) };
      else if (t.type === "level" || t.type === "range") { if (v !== undefined && v !== "") answers[t.id] = num(String(v)); }
      else if (t.type === "trade") answers[t.id] = { side: trade.side, entry: num(trade.entry), stop: num(trade.stop), tp: num(trade.tp), risk_pct: num(trade.risk_pct), capital: num(trade.capital), leverage: num(trade.leverage) };
      else if (v !== undefined) answers[t.id] = v;
    }
    const r = await acPost<Res>({ action: "lab_submit", id, answers });
    setBusy(false);
    if (!r.ok) { setErr(errMsg(r.error)); return; }
    setRes(r.data); setPick(null); router.refresh();
  }
  const risk = tradeTask ? calcRisk({ capital: num(trade.capital), riskPct: num(trade.risk_pct), entry: num(trade.entry), stop: num(trade.stop), target: num(trade.tp), leverage: num(trade.leverage) }) : null;
  const bd = (tid: string) => res?.breakdown.find((b) => b.id === tid);
  const pickBtn = (task: string, field: NonNullable<Pick>["field"], label: string) => hasChart && !res && <button type="button" className={`btn s sm ${pick?.task === task && pick.field === field ? "on" : ""}`} onClick={() => setPick(pick?.task === task && pick.field === field ? null : { task, field })}>{pick?.task === task && pick.field === field ? (field === "zone" ? (pick.first === undefined ? "Clique no 1º limite…" : "Clique no 2º limite…") : "Clique no gráfico…") : label}</button>;

  return (
    <div className="ac-lab" data-testid="lab-runner">
      <div className="card">
        <div className="ac-lab-meta"><b>{data.symbol}</b><span className="src">{data.tf}</span><span className="bd v">Dados simulados — não é cotação ao vivo</span>{best !== null && <span className="bd">Sua melhor nota: {Math.round(best)}%</span>}</div>
        <p>{prompt}</p>{data.context && <p className="src">{data.context}</p>}
        {hasChart && <div ref={svgBox} className={`ac-lab-chart ${pick ? "picking" : ""}`} onClick={onClick}>
          <CandleChart candles={all} range={range} ema={data.ema ?? undefined} pane={data.pane ?? undefined} marks={marks} revealFrom={res ? c.length : undefined} badge={res ? "Continuação revelada" : "Gráfico demonstrativo"} decimals={dec} title={title} />
        </div>}
        {pick && <p className="src">Modo de marcação ativo: clique no gráfico. <button className="lk" onClick={() => setPick(null)}>Cancelar</button></p>}
      </div>
      <ol className="ac-tasks">{data.tasks.map((t, n) => { const b = bd(t.id); return (
        <li key={t.id} className={`card ac-task ${b ? (b.got >= b.points ? "ok" : b.got > 0 ? "half" : "no") : ""}`}>
          <div className="ac-task-h"><b>{n + 1}. {t.prompt}</b>{b && <span className="bd">{fmt(b.got, 1)} / {fmt(b.points, 0)} pts</span>}</div>
          {t.help && !res && <p className="src">{t.help}</p>}
          {(t.type === "choice" || t.type === "multi") && <div className="ac-opts">{t.options?.map((o) => {
            const multi = t.type === "multi"; const cur = (a[t.id] as string[] | string | undefined); const on = multi ? (cur as string[] | undefined)?.includes(o.id) : cur === o.id;
            const exp = b?.expected?.correct; const right = Array.isArray(exp) ? exp.includes(o.id) : exp === o.id;
            return <label key={o.id} className={`ac-opt ${on ? "on" : ""} ${b ? (right ? "right" : on ? "wrong" : "") : ""}`}><input type={multi ? "checkbox" : "radio"} name={t.id} disabled={!!res} checked={!!on} onChange={() => set(t.id, multi ? (on ? ((cur as string[]) ?? []).filter((x) => x !== o.id) : [...((cur as string[]) ?? []), o.id]) : o.id)} />{o.text}</label>; })}</div>}
          {t.type === "zone" && <div className="ac-row"><label className="field"><span>Topo</span><input inputMode="decimal" disabled={!!res} value={(a[t.id] as { hi?: string })?.hi ?? ""} onChange={(e) => set(t.id, { ...(a[t.id] as object), hi: e.target.value })} /></label><label className="field"><span>Base</span><input inputMode="decimal" disabled={!!res} value={(a[t.id] as { lo?: string })?.lo ?? ""} onChange={(e) => set(t.id, { ...(a[t.id] as object), lo: e.target.value })} /></label>{pickBtn(t.id, "zone", "Marcar no gráfico")}</div>}
          {(t.type === "level" || t.type === "range") && <div className="ac-row"><label className="field"><span>{t.unit ? `Valor (${t.unit})` : "Preço"}</span><input inputMode="decimal" disabled={!!res} value={(a[t.id] as string) ?? ""} onChange={(e) => set(t.id, e.target.value)} /></label>{t.type === "level" && !t.unit && pickBtn(t.id, "level", "Marcar no gráfico")}</div>}
          {t.type === "candle" && <div className="ac-row"><span className="src">{typeof a[t.id] === "number" ? `Candle selecionado: nº ${(a[t.id] as number) + 1}` : "Nenhum candle selecionado."}</span>{pickBtn(t.id, "candle", "Selecionar no gráfico")}</div>}
          {t.type === "text" && <textarea className="ac-ta" rows={5} disabled={!!res} value={(a[t.id] as string) ?? ""} onChange={(e) => set(t.id, e.target.value)} placeholder="Escreva aqui…" />}
          {t.type === "trade" && <div className="ac-trade">
            <div className="seg" role="group" aria-label="Lado">{(["long", "short"] as const).map((s) => <button key={s} type="button" disabled={!!res} className={trade.side === s ? "on" : ""} onClick={() => setTrade({ ...trade, side: s })}>{s === "long" ? "LONG (compra)" : "SHORT (venda)"}</button>)}</div>
            <div className="ac-row wrap">
              {(["entry", "stop", "tp"] as const).map((k) => <label key={k} className="field"><span>{k === "entry" ? "Entrada" : k === "stop" ? "Stop loss" : "Take profit"}</span><input inputMode="decimal" disabled={!!res} value={trade[k]} onChange={(e) => setTrade({ ...trade, [k]: e.target.value })} />{pickBtn(t.id, k, "no gráfico")}</label>)}
              <label className="field"><span>Capital fictício (USDT)</span><input inputMode="decimal" disabled={!!res} value={trade.capital} onChange={(e) => setTrade({ ...trade, capital: e.target.value })} /></label>
              <label className="field"><span>Risco (%)</span><input inputMode="decimal" disabled={!!res} value={trade.risk_pct} onChange={(e) => setTrade({ ...trade, risk_pct: e.target.value })} /></label>
              <label className="field"><span>Alavancagem demonstrativa (×)</span><input inputMode="decimal" disabled={!!res} value={trade.leverage} onChange={(e) => setTrade({ ...trade, leverage: e.target.value })} /></label>
            </div>
            {risk && <p className="src">Quantidade: <b>{risk.qty.toLocaleString("pt-BR", { maximumSignificantDigits: 5 })}</b> · risco {risk.riskMoney.toLocaleString("pt-BR", { maximumFractionDigits: 2 })} USDT · margem {risk.margin.toLocaleString("pt-BR", { maximumFractionDigits: 2 })} USDT · R:R {risk.rr && risk.rr > 0 ? risk.rr.toLocaleString("pt-BR", { maximumFractionDigits: 2 }) : "—"}{risk.liqBeforeStop ? " · ⚠ liquidação antes do stop" : ""}</p>}
          </div>}
          {b && <div className="ac-fb">
            {b.notes?.length > 0 && <ul>{b.notes.map((x) => <li key={x} className={x.endsWith("_ok") ? "up" : "dn"}>{NOTE[x] ?? x}</li>)}</ul>}
            {t.type === "zone" && b.expected.lo !== undefined && <p className="src">Zona esperada: {fmt(Number(b.expected.lo), dec)} – {fmt(Number(b.expected.hi), dec)}</p>}
            {t.type === "level" && b.expected.price !== undefined && <p className="src">Referência: {fmt(Number(b.expected.price), dec)} (tolerância ±{String(b.expected.tol)})</p>}
            <p>{b.explain}</p></div>}
        </li>); })}</ol>
      {res ? <section className="card ac-lab-res" role="status">
        <div className={`ac-score ${res.pct >= 60 ? "ok" : "no"}`}><b className="num">{Math.round(res.pct)}%</b><div><b>{fmt(res.score, 1)} de {fmt(res.max, 0)} pontos</b><span className="src">A nota avalia identificação, justificativa e gestão de risco — não só a direção.</span></div></div>
        {res.trade && <div className="ac-sim-out"><b>Resultado hipotético da operação simulada</b>
          <p>{RESULT[res.trade.result] ?? res.trade.result}{res.trade.result !== "nao_executada" ? ` · ${res.trade.r > 0 ? "+" : ""}${fmt(res.trade.r, 2)}R · ${res.trade.pnl >= 0 ? "+" : ""}${fmt(res.trade.pnl, 2)} USDT fictícios` : ""}</p>
          <p className="src">R:R planejado {fmt(res.trade.rr, 2)} · risco {fmt(res.trade.risk_money, 2)} USDT · quantidade {res.trade.qty} · nocional {fmt(res.trade.notional, 2)} · margem {fmt(res.trade.margin, 2)}{res.trade.margin_exceeds ? " · margem maior que o capital!" : ""}. Regra conservadora: se stop e alvo cabem no mesmo candle, conta o stop. Sem taxas.</p></div>}
        <p><b>Correção:</b> {res.debrief}</p>
        {res.achievements?.length > 0 && <p className="ac-ach-new">Nova conquista: {res.achievements.map((x) => achLabel(x).t).join(", ")}</p>}
        <p className="src">Operação simulada, com dados demonstrativos. Nenhuma ordem real foi enviada.</p>
        <div className="row"><button className="btn s" onClick={() => { setRes(null); setA({}); }}>Refazer</button><Link className="btn" href="/aprender/lab">Outros desafios</Link></div>
      </section> : <div className="row">
        {logged ? <button className="btn" onClick={submit} disabled={busy}>{busy ? "Corrigindo…" : "Enviar e revelar"}</button> : <Link className="btn" href={`/login?next=/aprender/lab/${id}`}>Entre para enviar</Link>}
        {err && <p className="err" role="alert">{err}</p>}
      </div>}
    </div>
  );
}
