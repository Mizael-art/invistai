import type { Candle } from "@/lib/academy/gen";
import { ema, rsi, macd, bollinger, vwap } from "@/lib/academy/gen";
import type { Ann, Preset, Tone } from "@/lib/academy/charts";
import { PRESETS, presetCandles, startOf } from "@/lib/academy/charts";

/** Gráfico de candles em SVG puro (sem dependências, sem hooks): funciona no servidor e dentro de componentes de cliente.
 *  Usado nas aulas (presets didáticos), nos quizzes e no Trading Lab (com marcações do aluno por cima). */
export interface UserMark { kind: "zone" | "level" | "candle"; lo?: number; hi?: number; price?: number; i?: number; label?: string; tone?: Tone }
export interface ChartProps {
  candles: Candle[]; ann?: Ann[]; start?: number; ema?: number[]; pane?: "volume" | "rsi" | "macd"; bb?: boolean; vwap?: boolean;
  crosses?: [number, number]; divergence?: { i0: number; i1: number }; width?: number; height?: number; marks?: UserMark[];
  revealFrom?: number; range?: [number, number]; title?: string; badge?: string; decimals?: number; id?: string;
}

const TONE: Record<Tone, string> = { g: "var(--pos)", r: "var(--rd)", w: "var(--mt)", m: "var(--pu)", a: "var(--am)" };
const EMA_C = ["#7CC4FF", "#FFC266", "#C9B8FF", "#FF8FA3"];

export function fmt(v: number, d?: number) {
  const dd = d ?? (Math.abs(v) >= 1000 ? 0 : Math.abs(v) >= 10 ? 2 : 4);
  return v.toLocaleString("pt-BR", { minimumFractionDigits: dd, maximumFractionDigits: dd });
}

export function layout(n: number, width: number, height: number, hasPane: boolean) {
  const padL = 8, padR = 62, padT = 26, mainH = hasPane ? height * 0.72 : height - 40, paneTop = padT + mainH + 18, paneH = hasPane ? height - paneTop - 22 : 0;
  const cw = (width - padL - padR) / Math.max(n, 1);
  return { padL, padR, padT, mainH, paneTop, paneH, cw, x: (i: number) => padL + cw * i + cw / 2 };
}

export function rangeOf(c: Candle[], extra: number[] = []): [number, number] {
  const lo = Math.min(...c.map((k) => k.l), ...extra), hi = Math.max(...c.map((k) => k.h), ...extra); const pad = (hi - lo) * 0.08 || 1; return [lo - pad, hi + pad];
}
export function CandleChart(p: ChartProps) {
  const W = p.width ?? 760, H = p.height ?? (p.pane ? 400 : 330);
  const c = p.candles; const n = c.length; const start = p.start ?? 100; const P = (pct: number) => start * (1 + pct / 100);
  const L = layout(n, W, H, !!p.pane);
  const closes = c.map((k) => k.c);
  const bb = p.bb ? bollinger(closes, 20, 2) : null; const vw = p.vwap ? vwap(c) : null;
  const emas = (p.ema ?? []).map((per) => ema(closes, per));
  // escala de preço com folga para anotações
  const extra: number[] = [];
  for (const a of p.ann ?? []) {
    if (a.t === "hline") extra.push(P(a.p)); if (a.t === "zone") extra.push(P(a.p0), P(a.p1));
    if (a.t === "pos") { extra.push(P(a.entry), P(a.stop)); (Array.isArray(a.tp) ? a.tp : [a.tp]).forEach((t) => extra.push(P(t))); }
  }
  for (const m of p.marks ?? []) { if (m.lo !== undefined) extra.push(m.lo); if (m.hi !== undefined) extra.push(m.hi); if (m.price !== undefined) extra.push(m.price); }
  bb?.forEach((b) => b && extra.push(b.up, b.dn));
  let lo = Math.min(...c.map((k) => k.l), ...extra), hi = Math.max(...c.map((k) => k.h), ...extra);
  const padP = (hi - lo) * 0.08 || 1; lo -= padP; hi += padP;
  if (p.range) { lo = p.range[0]; hi = p.range[1]; }
  const y = (v: number) => L.padT + (hi - v) / (hi - lo) * L.mainH;
  const d = p.decimals;
  const swing = (i: number, at: "h" | "l") => {
    let best = Math.max(0, Math.min(n - 1, i));
    for (let k = Math.max(0, i - 2); k <= Math.min(n - 1, i + 2); k++) if (at === "h" ? c[k].h > c[best].h : c[k].l < c[best].l) best = k;
    return { i: best, v: at === "h" ? c[best].h : c[best].l };
  };
  const ticks = Array.from({ length: 5 }, (_, k) => lo + (hi - lo) * (k + 0.5) / 5);
  const xEnd = W - L.padR;
  const nodes: React.ReactNode[] = [];
  let key = 0; const K = () => `a${key++}`;
  const tag = (x: number, yy: number, text: string, tone: Tone = "w", anchor: "start" | "middle" | "end" = "middle") => (
    <text key={K()} x={x} y={yy} textAnchor={anchor} fontSize={11} fontWeight={600} fill={TONE[tone]} style={{ paintOrder: "stroke", stroke: "var(--sf)", strokeWidth: 3 }}>{text}</text>);

  for (const a of p.ann ?? []) {
    if (a.t === "zone") {
      const x0 = a.i0 !== undefined ? L.x(a.i0) - L.cw / 2 : L.padL, x1 = a.i1 !== undefined ? L.x(a.i1) + L.cw / 2 : xEnd; const t = a.tone ?? "a";
      nodes.push(<rect key={K()} x={x0} y={y(P(Math.max(a.p0, a.p1)))} width={x1 - x0} height={Math.abs(y(P(a.p0)) - y(P(a.p1)))} fill={TONE[t]} opacity={0.14} />);
      nodes.push(<line key={K()} x1={x0} x2={x1} y1={y(P(Math.max(a.p0, a.p1)))} y2={y(P(Math.max(a.p0, a.p1)))} stroke={TONE[t]} strokeOpacity={0.5} strokeDasharray="3 3" />);
      if (a.label) nodes.push(tag(x0 + 6, y(P(Math.max(a.p0, a.p1))) - 5, a.label, t, "start"));
    } else if (a.t === "hline") {
      const x0 = a.i0 !== undefined ? L.x(a.i0) : L.padL, x1 = a.i1 !== undefined ? L.x(a.i1) : xEnd; const t = a.tone ?? "w";
      nodes.push(<line key={K()} x1={x0} x2={x1} y1={y(P(a.p))} y2={y(P(a.p))} stroke={TONE[t]} strokeDasharray="5 4" strokeWidth={1.3} />);
      if (a.label) nodes.push(tag(x0 + 6, y(P(a.p)) - 5, a.label, t, "start"));
    } else if (a.t === "seg") {
      const s = swing(a.i0, a.at); const t = a.tone ?? "w";
      nodes.push(<line key={K()} x1={L.x(s.i)} x2={L.x(a.i1)} y1={y(s.v)} y2={y(s.v)} stroke={TONE[t]} strokeWidth={1.4} strokeDasharray="6 3" />);
      if (a.label) nodes.push(tag((L.x(s.i) + L.x(a.i1)) / 2, y(s.v) + (a.at === "h" ? -6 : 14), a.label, t));
    } else if (a.t === "tline") {
      const pts = a.pts.map((i) => swing(i, a.at)); const f = pts[0], l = pts[1] ?? pts[0]; const slope = (l.v - f.v) / Math.max(l.i - f.i, 1);
      const iEnd = Math.min(n - 1 + (a.extend ?? 0), n - 1 + 6); const t = a.tone ?? "g";
      nodes.push(<line key={K()} x1={L.x(f.i)} y1={y(f.v)} x2={L.x(iEnd)} y2={y(f.v + slope * (iEnd - f.i))} stroke={TONE[t]} strokeWidth={1.6} />);
      if (a.label) nodes.push(tag(L.x(iEnd) - 4, y(f.v + slope * (iEnd - f.i)) + 14, a.label, t, "end"));
    } else if (a.t === "mark") {
      const s = swing(a.i, a.at); const t = a.tone ?? "w"; const yy = a.at === "h" ? y(s.v) - 9 : y(s.v) + 17;
      nodes.push(<circle key={K()} cx={L.x(s.i)} cy={a.at === "h" ? y(s.v) - 3 : y(s.v) + 3} r={2.4} fill={TONE[t]} />);
      nodes.push(tag(L.x(s.i), yy, a.label, t));
    } else if (a.t === "label") {
      nodes.push(tag(L.x(a.i), y(P(a.p)), a.text, a.tone ?? "w"));
    } else if (a.t === "arrow") {
      const t = a.tone ?? "w"; const x0 = L.x(a.i0), y0 = y(P(a.p0)), x1 = L.x(a.i1), y1 = y(P(a.p1));
      nodes.push(<line key={K()} x1={x0} y1={y0} x2={x1} y2={y1} stroke={TONE[t]} strokeWidth={1.4} markerEnd="url(#arw)" />);
      if (a.label) nodes.push(tag(x0, y0 - 6, a.label, t));
    } else if (a.t === "fvg") {
      for (let k = a.i0; k + 2 <= Math.min(a.i1, n - 1); k++) {
        const up = (a.dir ?? "up") === "up"; const g0 = up ? c[k].h : c[k + 2].h, g1 = up ? c[k + 2].l : c[k].l;
        if (g1 > g0) {
          nodes.push(<rect key={K()} x={L.x(k) - L.cw / 2} y={y(g1)} width={xEnd - (L.x(k) - L.cw / 2)} height={y(g0) - y(g1)} fill="var(--pu)" opacity={0.18} />);
          nodes.push(tag(L.x(k) + 4, y(g1) - 5, a.label ?? "FVG", "m", "start")); break;
        }
      }
    } else if (a.t === "ob") {
      const k = c[Math.min(a.i, n - 1)]; const t = a.tone ?? "g"; const x0 = L.x(a.i) - L.cw / 2, x1 = Math.min(L.x(a.i + (a.extend ?? 12)), xEnd);
      nodes.push(<rect key={K()} x={x0} y={y(k.h)} width={x1 - x0} height={Math.max(y(k.l) - y(k.h), 2)} fill={TONE[t]} opacity={0.16} stroke={TONE[t]} strokeOpacity={0.5} />);
      if (a.label) nodes.push(tag(x0 + 4, y(k.h) - 5, a.label, t, "start"));
    } else if (a.t === "pd") {
      const s0 = swing(a.i0, "l"), s1 = swing(a.i1, "h"); const mid = (s0.v + s1.v) / 2; const x0 = L.x(s0.i);
      nodes.push(<rect key={K()} x={x0} y={y(s1.v)} width={xEnd - x0} height={y(mid) - y(s1.v)} fill="var(--rd)" opacity={0.08} />);
      nodes.push(<rect key={K()} x={x0} y={y(mid)} width={xEnd - x0} height={y(s0.v) - y(mid)} fill="var(--g-tx)" opacity={0.08} />);
      nodes.push(<line key={K()} x1={x0} x2={xEnd} y1={y(mid)} y2={y(mid)} stroke="var(--mt)" strokeDasharray="4 4" />);
      nodes.push(tag(xEnd - 6, y(s1.v) + 14, "Premium", "r", "end"), tag(xEnd - 6, y(mid) - 5, "Equilíbrio 50%", "w", "end"), tag(xEnd - 6, y(s0.v) - 6, "Discount", "g", "end"));
    } else if (a.t === "fib") {
      const s0 = swing(a.i0, "l"), s1 = swing(a.i1, "h"); const x0 = L.x(s1.i);
      for (const r of [0, 0.236, 0.382, 0.5, 0.618, 0.786, 1]) {
        const v = s1.v - (s1.v - s0.v) * r; const gold = r === 0.5 || r === 0.618;
        nodes.push(<line key={K()} x1={x0} x2={xEnd} y1={y(v)} y2={y(v)} stroke={gold ? "var(--am)" : "var(--mt)"} strokeOpacity={gold ? 0.9 : 0.5} strokeDasharray={r === 0 || r === 1 ? undefined : "3 3"} />);
        nodes.push(tag(xEnd - 4, y(v) - 3, `${(r * 100).toLocaleString("pt-BR", { maximumFractionDigits: 1 })}%`, gold ? "a" : "w", "end"));
      }
      const g0 = s1.v - (s1.v - s0.v) * 0.5, g1 = s1.v - (s1.v - s0.v) * 0.618;
      nodes.push(<rect key={K()} x={x0} y={y(g0)} width={xEnd - x0} height={y(g1) - y(g0)} fill="var(--am)" opacity={0.1} />);
    } else if (a.t === "pos") {
      const x0 = L.x(a.i0) - L.cw / 2, x1 = a.i1 !== undefined ? L.x(a.i1) + L.cw / 2 : xEnd; const tps = Array.isArray(a.tp) ? a.tp : [a.tp]; const far = tps[tps.length - 1];
      nodes.push(<rect key={K()} x={x0} y={Math.min(y(P(a.entry)), y(P(far)))} width={x1 - x0} height={Math.abs(y(P(far)) - y(P(a.entry)))} fill="var(--g-tx)" opacity={0.12} />);
      nodes.push(<rect key={K()} x={x0} y={Math.min(y(P(a.entry)), y(P(a.stop)))} width={x1 - x0} height={Math.abs(y(P(a.stop)) - y(P(a.entry)))} fill="var(--rd)" opacity={0.14} />);
      const line = (v: number, label: string, t: Tone) => { nodes.push(<line key={K()} x1={x0} x2={x1} y1={y(P(v))} y2={y(P(v))} stroke={TONE[t]} strokeWidth={1.3} />); nodes.push(tag(x0 + 4, y(P(v)) - 4, `${label} ${fmt(P(v), d)}`, t, "start")); };
      line(a.entry, "Entrada", "w"); line(a.stop, "Stop", "r");
      tps.forEach((t, i) => line(t, tps.length > 1 ? `TP${i + 1}` : "Alvo", "g"));
    }
  }
  // indicador inferior
  let pane: React.ReactNode = null;
  if (p.pane) {
    const py = (v: number, a: number, b: number) => L.paneTop + (b - v) / (b - a || 1) * L.paneH; const els: React.ReactNode[] = [];
    if (p.pane === "volume") {
      const mv = Math.max(...c.map((k) => k.v)); const avg = c.map((_, i) => (i < 19 ? null : c.slice(i - 19, i + 1).reduce((s, k) => s + k.v, 0) / 20));
      c.forEach((k, i) => els.push(<rect key={`v${i}`} x={L.x(i) - L.cw * 0.35} y={py(k.v, 0, mv)} width={L.cw * 0.7} height={L.paneTop + L.paneH - py(k.v, 0, mv)} fill={k.c >= k.o ? "var(--pos)" : "var(--rd)"} opacity={0.45} />));
      els.push(<polyline key="va" fill="none" stroke="var(--am)" strokeWidth={1.2} points={avg.map((v, i) => (v === null ? "" : `${L.x(i)},${py(v, 0, mv)}`)).filter(Boolean).join(" ")} />);
      els.push(<text key="vt" x={L.padL + 2} y={L.paneTop - 4} fontSize={10.5} fill="var(--mt)">Volume · média 20</text>);
    } else if (p.pane === "rsi") {
      const r = rsi(closes, 14);
      [30, 50, 70].forEach((lv) => els.push(<line key={`r${lv}`} x1={L.padL} x2={xEnd} y1={py(lv, 0, 100)} y2={py(lv, 0, 100)} stroke="var(--bd2)" strokeDasharray={lv === 50 ? "2 4" : "4 3"} />));
      els.push(<polyline key="rl" fill="none" stroke="var(--pu)" strokeWidth={1.5} points={r.map((v, i) => (v === null ? "" : `${L.x(i)},${py(v, 0, 100)}`)).filter(Boolean).join(" ")} />);
      if (p.divergence) {
        const pk = (i: number) => { let b = i; for (let k = Math.max(14, i - 3); k <= Math.min(n - 1, i + 3); k++) if ((r[k] ?? 0) > (r[b] ?? 0)) b = k; return b; };
        const a0 = pk(p.divergence.i0), a1 = pk(p.divergence.i1);
        els.push(<line key="dv" x1={L.x(a0)} y1={py(r[a0] ?? 50, 0, 100)} x2={L.x(a1)} y2={py(r[a1] ?? 50, 0, 100)} stroke="var(--rd)" strokeWidth={1.6} />);
      }
      els.push(<text key="rt" x={L.padL + 2} y={L.paneTop - 4} fontSize={10.5} fill="var(--mt)">RSI 14 · 70 / 50 / 30</text>);
    } else {
      const m = macd(closes); const vals = m.flatMap((x) => (x ? [x.macd, x.signal, x.hist] : [])); const a = Math.min(...vals, 0), b = Math.max(...vals, 0);
      els.push(<line key="z" x1={L.padL} x2={xEnd} y1={py(0, a, b)} y2={py(0, a, b)} stroke="var(--bd2)" />);
      m.forEach((x, i) => x && els.push(<rect key={`h${i}`} x={L.x(i) - L.cw * 0.3} y={Math.min(py(x.hist, a, b), py(0, a, b))} width={L.cw * 0.6} height={Math.abs(py(x.hist, a, b) - py(0, a, b))} fill={x.hist >= 0 ? "var(--pos)" : "var(--rd)"} opacity={0.45} />));
      els.push(<polyline key="ml" fill="none" stroke="#7CC4FF" strokeWidth={1.4} points={m.map((x, i) => (x ? `${L.x(i)},${py(x.macd, a, b)}` : "")).filter(Boolean).join(" ")} />);
      els.push(<polyline key="sl" fill="none" stroke="var(--am)" strokeWidth={1.2} points={m.map((x, i) => (x ? `${L.x(i)},${py(x.signal, a, b)}` : "")).filter(Boolean).join(" ")} />);
      els.push(<text key="mt" x={L.padL + 2} y={L.paneTop - 4} fontSize={10.5} fill="var(--mt)">MACD 12 26 9 · linha, sinal e histograma</text>);
    }
    pane = <g>{els}</g>;
  }
  const crossNodes: React.ReactNode[] = [];
  if (p.crosses) {
    const a = ema(closes, p.crosses[0]), b = ema(closes, p.crosses[1]);
    for (let i = 1; i < n; i++) { const pa = a[i - 1], pb = b[i - 1], ca = a[i], cb = b[i]; if (pa == null || pb == null || ca == null || cb == null) continue;
      if ((pa - pb) * (ca - cb) < 0) crossNodes.push(<g key={`x${i}`}><circle cx={L.x(i)} cy={y(ca)} r={5} fill="none" stroke={ca > cb ? "var(--pos)" : "var(--rd)"} strokeWidth={1.6} /></g>); }
  }
  const userNodes = (p.marks ?? []).map((m, i) => {
    const t = TONE[m.tone ?? "m"];
    if (m.kind === "zone" && m.lo !== undefined && m.hi !== undefined) return <g key={`u${i}`}><rect x={L.padL} y={y(Math.max(m.lo, m.hi))} width={xEnd - L.padL} height={Math.abs(y(m.lo) - y(m.hi))} fill={t} opacity={0.16} stroke={t} strokeDasharray="4 3" />{m.label && tag(L.padL + 6, y(Math.max(m.lo, m.hi)) - 5, m.label, m.tone ?? "m", "start")}</g>;
    if (m.kind === "level" && m.price !== undefined) return <g key={`u${i}`}><line x1={L.padL} x2={xEnd} y1={y(m.price)} y2={y(m.price)} stroke={t} strokeWidth={1.6} />{tag(xEnd - 6, y(m.price) - 5, `${m.label ?? ""} ${fmt(m.price, d)}`.trim(), m.tone ?? "m", "end")}</g>;
    if (m.kind === "candle" && m.i !== undefined) return <rect key={`u${i}`} x={L.x(m.i) - L.cw / 2} y={L.padT} width={L.cw} height={L.mainH} fill={t} opacity={0.14} />;
    return null;
  });
  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="ac-chart" role="img" aria-label={p.title ?? "Gráfico demonstrativo"} id={p.id}>
      <defs><marker id="arw" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="6" markerHeight="6" orient="auto"><path d="M0 0L10 5L0 10z" fill="var(--mt)" /></marker></defs>
      <rect x={0} y={0} width={W} height={H} fill="transparent" />
      {ticks.map((t, i) => <g key={`t${i}`}><line x1={L.padL} x2={xEnd} y1={y(t)} y2={y(t)} stroke="var(--bd)" /><text x={xEnd + 6} y={y(t) + 4} fontSize={10.5} fill="var(--mt)">{fmt(t, d)}</text></g>)}
      {p.revealFrom !== undefined && p.revealFrom < n && <rect x={L.x(p.revealFrom) - L.cw / 2} y={L.padT - 8} width={xEnd - (L.x(p.revealFrom) - L.cw / 2)} height={L.mainH + 16} fill="var(--pu)" opacity={0.06} />}
      {bb && <g><polyline fill="none" stroke="#7CC4FF" strokeOpacity={0.7} points={bb.map((b, i) => (b ? `${L.x(i)},${y(b.up)}` : "")).filter(Boolean).join(" ")} /><polyline fill="none" stroke="#7CC4FF" strokeOpacity={0.7} points={bb.map((b, i) => (b ? `${L.x(i)},${y(b.dn)}` : "")).filter(Boolean).join(" ")} /><polyline fill="none" stroke="var(--am)" strokeOpacity={0.7} strokeDasharray="3 3" points={bb.map((b, i) => (b ? `${L.x(i)},${y(b.mid)}` : "")).filter(Boolean).join(" ")} /></g>}
      {(p.ann ?? []).length > 0 && <g>{nodes.filter((nd) => (nd as { type?: string })?.type === "rect")}</g>}
      {c.map((k, i) => { const up = k.c >= k.o; const col = up ? "var(--pos)" : "var(--rd)"; const top = y(Math.max(k.o, k.c)); const bh = Math.max(Math.abs(y(k.o) - y(k.c)), 1);
        return <g key={i}><line x1={L.x(i)} x2={L.x(i)} y1={y(k.h)} y2={y(k.l)} stroke={col} strokeWidth={1} /><rect x={L.x(i) - L.cw * 0.34} y={top} width={L.cw * 0.68} height={bh} fill={col} rx={1} /></g>; })}
      {emas.map((e, j) => <polyline key={`e${j}`} fill="none" stroke={EMA_C[j % EMA_C.length]} strokeWidth={1.5} points={e.map((v, i) => (v === null ? "" : `${L.x(i)},${y(v)}`)).filter(Boolean).join(" ")} />)}
      {vw && <polyline fill="none" stroke="var(--am)" strokeWidth={1.8} points={vw.map((v, i) => `${L.x(i)},${y(v)}`).join(" ")} />}
      {crossNodes}
      <g>{nodes.filter((nd) => (nd as { type?: string })?.type !== "rect")}</g>
      {userNodes}
      {pane}
      {(p.ema?.length || p.vwap) && <g>{(p.ema ?? []).map((per, j) => <text key={`l${j}`} x={L.padL + 4 + j * 64} y={14} fontSize={10.5} fontWeight={600} fill={EMA_C[j % EMA_C.length]}>EMA {per}</text>)}{p.vwap && <text x={L.padL + 4 + (p.ema?.length ?? 0) * 64} y={14} fontSize={10.5} fontWeight={600} fill="var(--am)">VWAP</text>}</g>}
      {p.badge && <text x={xEnd} y={14} textAnchor="end" fontSize={10.5} fontWeight={600} fill="var(--pu)">{p.badge}</text>}
    </svg>
  );
}

/** Gráfico de uma aula/questão a partir do nome do preset. */
export function DidacticChart({ name, caption = true }: { name: string; caption?: boolean }) {
  const pr: Preset | undefined = PRESETS[name];
  if (!pr) return <p className="note">Ilustração indisponível ({name}).</p>;
  return (
    <figure className="ac-fig">
      <CandleChart candles={presetCandles(pr)} ann={pr.ann} start={startOf(pr)} ema={pr.ema} pane={pr.pane} bb={pr.bb} vwap={pr.vwap} crosses={pr.crosses} divergence={pr.divergence} title={pr.title} badge="Gráfico demonstrativo" decimals={startOf(pr) >= 1000 ? 0 : 2} />
      {caption && <figcaption><b>{pr.title}.</b> {pr.caption}</figcaption>}
    </figure>
  );
}
