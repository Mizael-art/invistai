"use client";
import { useRef, useState, type KeyboardEvent, type PointerEvent } from "react";
import { ticks, type Day } from "@/lib/performance";

const MES = ["jan", "fev", "mar", "abr", "mai", "jun", "jul", "ago", "set", "out", "nov", "dez"], dia = (d: string) => `${+d.slice(8)} ${MES[+d.slice(5, 7) - 1]}`;
const nf = (v: number, d: number) => Math.abs(v).toLocaleString("pt-BR", { minimumFractionDigits: d, maximumFractionDigits: d }), sg = (v: number, d = 2) => (+Math.abs(v).toFixed(d) === 0 ? "" : v < 0 ? "−" : "+");
const tone = (v: number) => (Math.abs(v) < 0.005 ? "" : v > 0 ? "up" : "dn");
/** Resultado dia a dia: toque ou arraste para ver qualquer dia. Acumulado em linha ou cada dia em barra, em dólar ou em % do saldo do começo. */
export function PnlChart({ days, base }: { days: Day[]; base: number | null }) {
  const [view, setView] = useState<"sum" | "day">("sum"), [pct, setPct] = useState(false), [sel, setSel] = useState(days.length - 1), box = useRef<HTMLDivElement>(null);
  const N = days.length, k = pct && base ? 100 / base : 1, raw = (d: Day) => (view === "sum" ? d.sum : d.pnl), v = days.map((d) => raw(d) * k), T = ticks(Math.min(...v), Math.max(...v)), lo = T[0], hi = T[T.length - 1];
  const X = (i: number) => (view === "sum" ? (i / (N - 1)) * 100 : ((i + 0.5) / N) * 100), Y = (n: number) => ((hi - n) / (hi - lo)) * 100, step = T[1] - T[0], dec = step >= 1 && Number.isInteger(step) ? 0 : step >= 0.1 ? 1 + +!Number.isInteger(+(step * 10).toFixed(6)) : 2;
  const s = days[Math.min(sel, N - 1)], y = v[Math.min(sel, N - 1)], fmt = (n: number) => (pct ? `${sg(n * k)}${nf(n * k, 2)}%` : `${sg(n)}US$ ${nf(n, 2)}`), end = v[N - 1], cor = end < 0 ? "dn" : "up", line = v.map((n, i) => `${i ? "L" : "M"}${X(i).toFixed(2)} ${Y(n).toFixed(2)}`).join("");
  const at = (e: PointerEvent) => { const r = box.current!.getBoundingClientRect(), f = (e.clientX - r.left) / r.width; setSel(Math.max(0, Math.min(N - 1, view === "sum" ? Math.round(f * (N - 1)) : Math.floor(f * N)))); };
  const key = (e: KeyboardEvent) => { const n = { ArrowLeft: sel - 1, ArrowRight: sel + 1, Home: 0, End: N - 1 }[e.key]; if (n === undefined) return; e.preventDefault(); setSel(Math.max(0, Math.min(N - 1, n))); };
  return (<div className="pc" data-testid="pc">
    <div className="pc-t"><div className="pf-seg" role="group" aria-label="O que mostrar">{([["sum", "Acumulado"], ["day", "Por dia"]] as const).map(([a, t]) => <button key={a} type="button" className={view === a ? "on" : ""} aria-pressed={view === a} onClick={() => setView(a)} data-testid={`pc-${a}`}>{t}</button>)}</div>
      {base !== null && <div className="pf-seg pc-u" role="group" aria-label="Unidade">{([false, true] as const).map((a) => <button key={String(a)} type="button" className={pct === a ? "on" : ""} aria-pressed={pct === a} onClick={() => setPct(a)} data-testid={a ? "pc-pct" : "pc-usd"}>{a ? "%" : "US$"}</button>)}</div>}</div>
    <div className="pc-r" data-testid="pc-read"><div><span>{sel >= N - 1 ? "Hoje" : dia(s.day)}</span><small>{s.n ? `${s.n} ${s.n === 1 ? "trade fechado" : "trades fechados"}` : "Nenhum trade fechado"}</small></div><div><span>No dia</span><b className={`num ${tone(s.pnl)}`}>{fmt(s.pnl)}</b></div><div><span>Acumulado</span><b className={`num ${tone(s.sum)}`}>{fmt(s.sum)}</b></div></div>
    <div className="pc-g"><div className="pc-y num" aria-hidden="true">{T.map((n) => <span key={n} style={{ top: `${Y(n)}%` }}>{n < 0 ? "−" : ""}{nf(n, dec)}{pct ? "%" : ""}</span>)}</div>
      <div ref={box} className={`pc-b ${cor}`} role="slider" tabIndex={0} aria-label="Dia do gráfico" aria-valuemin={1} aria-valuemax={N} aria-valuenow={sel + 1} aria-valuetext={`${dia(s.day)}: no dia ${fmt(s.pnl)}, acumulado ${fmt(s.sum)}`} data-testid="pc-plot"
        onPointerDown={(e) => { if (e.pointerType !== "mouse") e.currentTarget.setPointerCapture(e.pointerId); at(e); }} onPointerMove={at} onPointerLeave={(e) => { if (e.pointerType === "mouse") setSel(N - 1); }} onKeyDown={key}>
        <svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">{T.map((n) => <path key={n} d={`M0 ${Y(n)}H100`} className={Math.abs(n) < 1e-9 ? "z" : "gr"} vectorEffect="non-scaling-stroke" />)}
          {view === "sum" ? <><path d={`${line}L100 ${Y(0)}L0 ${Y(0)}Z`} className="ar" /><path d={line} className="ln" vectorEffect="non-scaling-stroke" /></> : null}</svg>
        {view === "day" && v.map((n, i) => (Math.abs(n) > 1e-9 ? <i key={i} className={`br ${n > 0 ? "up" : "dn"}${i === sel ? " on" : ""}`} style={{ left: `${X(i)}%`, width: `min(${(100 / N) * 0.68}%, 28px)`, top: `${Math.min(Y(n), Y(0))}%`, height: `max(2px, ${Math.abs(Y(n) - Y(0))}%)` }} /> : null))}
        <i className="cx" style={{ left: `${X(sel)}%` }} />{view === "sum" && <i className="pt" style={{ left: `${X(sel)}%`, top: `${Y(y)}%` }} />}
      </div>
      <div className="pc-x" aria-hidden="true"><span>{dia(days[0].day)}</span><span>{dia(days[Math.floor((N - 1) / 2)].day)}</span><span>hoje</span></div></div>
    <p className="src">Toque ou arraste no gráfico para ver cada dia.</p>
  </div>);
}
