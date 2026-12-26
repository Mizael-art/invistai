"use client";
import { useEffect, useMemo, useRef, useState } from "react";
import type { History, Period } from "@/lib/market/history";

const PER: Period[] = ["1D", "1S", "1M", "3M", "1A"];
type L = { periods: Record<Period, string>; loading: string; error: string; retry: string; empty: string; source: string; label: string };

/** Gráfico principal do Início: linha dourada com dados reais (Binance, par em USDT), períodos 1D/1S/1M/3M/1A,
 *  eixo de preço à direita, bolha do último preço e dica com data/hora/preço ao passar o dedo ou o mouse. */
export function HeroChart({ symbol, initial, lang, labels, height = 220 }: { symbol: string; initial: History | null; lang: "pt" | "en"; labels: L; height?: number }) {
  const [period, setPeriod] = useState<Period>(initial?.period ?? "1S");
  const [data, setData] = useState<History | null>(initial);
  const [state, setState] = useState<"ok" | "loading" | "error">(initial ? "ok" : "loading");
  const [hover, setHover] = useState<number | null>(null);
  const svg = useRef<SVGSVGElement>(null);
  const loc = lang === "pt" ? "pt-BR" : "en-US";
  const load = async (p: Period) => {
    setPeriod(p); setState("loading"); setHover(null);
    try {
      const r = await fetch(`/api/market/history?symbol=${symbol}&period=${p}`);
      if (!r.ok) throw new Error(String(r.status));
      setData((await r.json()) as History); setState("ok");
    } catch { setState("error"); }
  };
  useEffect(() => { if (!initial) void load("1S"); }, []);   // eslint-disable-line react-hooks/exhaustive-deps

  const W = 600, H = height, padT = 14, padB = 10, axisW = 0;
  const pts = data?.points ?? [];
  const g = useMemo(() => {
    if (pts.length < 2) return null;
    const vs = pts.map((p) => p[1]); let min = Math.min(...vs), max = Math.max(...vs);
    const span0 = max - min || max * 0.01 || 1; min -= span0 * 0.08; max += span0 * 0.08; const span = max - min;
    const x = (i: number) => (i / (pts.length - 1)) * (W - axisW), y = (v: number) => padT + (1 - (v - min) / span) * (H - padT - padB);
    const line = pts.map((p, i) => `${x(i).toFixed(1)},${y(p[1]).toFixed(1)}`).join(" ");
    const ticks = [0, 1, 2, 3].map((k) => min + (span * (k + 0.5)) / 4);
    return { x, y, line, ticks, min, max };
  }, [pts, H]);
  const fmtP = (v: number) => v.toLocaleString(loc, { minimumFractionDigits: v >= 100 ? 2 : 4, maximumFractionDigits: v >= 100 ? 2 : v >= 1 ? 4 : 8 });
  // eixo: casas suficientes para os rótulos não se repetirem quando a variação do período é pequena
  const step = g && g.ticks.length > 1 ? Math.abs(g.ticks[1] - g.ticks[0]) : 0;
  const fmtAx = (v: number) => v >= 10000 && step >= 500 ? `${(v / 1000).toLocaleString(loc, { maximumFractionDigits: step >= 5000 ? 0 : 1 })}k`
    : v.toLocaleString(loc, { maximumFractionDigits: Math.max(0, Math.min(8, Math.ceil(-Math.log10(step || 1)) + 1)) });
  const fmtT = (t: number) => new Date(t).toLocaleString(loc, period === "1D" || period === "1S" ? { day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" } : { day: "2-digit", month: "short", year: period === "1A" ? "2-digit" : undefined });
  const onMove = (e: React.PointerEvent) => {
    if (!g || !svg.current) return; const r = svg.current.getBoundingClientRect();
    const i = Math.round(((e.clientX - r.left) / r.width) * (pts.length - 1)); setHover(Math.max(0, Math.min(pts.length - 1, i)));
  };
  const last = pts.length ? pts[pts.length - 1] : null; const hi = hover ?? null;
  const chg = pts.length > 1 ? ((pts[pts.length - 1][1] - pts[0][1]) / pts[0][1]) * 100 : null;
  return (<div className="hc">
    <div className="hc-plot" aria-busy={state === "loading"}>
      {g && last ? (<>
        <svg ref={svg} viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="none" className="hc-svg" role="img" aria-label={`${labels.label} — ${period}`}
          onPointerMove={onMove} onPointerDown={onMove} onPointerLeave={() => setHover(null)}>
          <defs><linearGradient id="hcg" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="var(--chart-line)" stopOpacity=".28" /><stop offset="1" stopColor="var(--chart-line)" stopOpacity="0" /></linearGradient></defs>
          {g.ticks.map((t) => <line key={t} x1="0" x2={W} y1={g.y(t)} y2={g.y(t)} stroke="var(--chart-grid)" vectorEffect="non-scaling-stroke" />)}
          <polygon fill="url(#hcg)" points={`0,${H} ${g.line} ${W},${H}`} />
          <polyline fill="none" stroke="var(--chart-line)" strokeWidth="2.25" strokeLinejoin="round" strokeLinecap="round" vectorEffect="non-scaling-stroke" points={g.line} />
          {hi !== null && <line x1={g.x(hi)} x2={g.x(hi)} y1={0} y2={H} stroke="var(--mt)" strokeDasharray="3 4" vectorEffect="non-scaling-stroke" />}
        </svg>
        <div className="hc-ax" aria-hidden="true">{g.ticks.slice().reverse().map((t) => <span key={t} style={{ top: `${(g.y(t) / H) * 100}%` }}>{fmtAx(t)}</span>)}</div>
        <span className="hc-dot" style={{ left: `${(g.x(hi ?? pts.length - 1) / W) * 100}%`, top: `${(g.y(pts[hi ?? pts.length - 1][1]) / H) * 100}%` }} aria-hidden="true" />
        <span className={`hc-tip${hi !== null ? " on" : ""}`} style={{ left: `${Math.min(86, Math.max(14, (g.x(hi ?? pts.length - 1) / W) * 100))}%`, top: `${(g.y(pts[hi ?? pts.length - 1][1]) / H) * 100}%` }} role="status">
          <b className="num">{fmtP(pts[hi ?? pts.length - 1][1])}</b>{hi !== null && !data?.noTime && <small>{fmtT(pts[hi][0])}</small>}</span>
      </>) : state === "error" ? (
        <div className="hc-msg" role="alert"><span>{labels.error}</span><button type="button" className="btn s sm" onClick={() => load(period)}>{labels.retry}</button></div>
      ) : state === "loading" ? <div className="sk" style={{ height: H }} aria-label={labels.loading} /> : <div className="hc-msg">{labels.empty}</div>}
    </div>
    <div className="hc-per" role="group" aria-label={labels.label}>
      {PER.map((p) => <button key={p} type="button" className={p === period ? "on" : ""} aria-pressed={p === period} disabled={state === "loading" && p === period} onClick={() => p !== period && load(p)} title={labels.periods[p]}>{p}</button>)}
    </div>
    {data && <p className="src hc-src">{labels.source}: {data.source} · {data.display}{chg !== null ? <> · {period}: <span className={chg >= 0 ? "up" : "dn"}>{chg >= 0 ? "+" : ""}{chg.toLocaleString(loc, { maximumFractionDigits: 2 })}%</span></> : null}</p>}
  </div>);
}
