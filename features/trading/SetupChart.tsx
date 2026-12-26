"use client";
import { useEffect, useState } from "react";

interface C { t: number; o: number; h: number; l: number; c: number }
/** Velas reais (Binance) do tempo gráfico do setup com as linhas de entrada, stop e alvos. */
export function SetupChart({ symbol, tf, entry, stop, targets, side }: { symbol: string; tf: string; entry: number; stop: number; targets: number[]; side: "long" | "short" }) {
  const [cs, setCs] = useState<C[] | null>(null); const [err, setErr] = useState(false);
  useEffect(() => { let off = false; fetch(`/api/market/candles?symbol=${symbol}&tf=${tf}&limit=90`).then((r) => (r.ok ? r.json() : Promise.reject())).then((j: { candles: C[] }) => { if (!off) setCs(j.candles); }).catch(() => !off && setErr(true)); return () => { off = true; }; }, [symbol, tf]);
  if (err) return <p className="note" role="alert">Não foi possível carregar o gráfico agora.</p>;
  if (!cs) return <div className="sk" style={{ height: 240 }} aria-label="Carregando gráfico" />;
  const W = 640, H = 260, R = 64; const lv = [entry, stop, ...targets];
  const hi = Math.max(...cs.map((c) => c.h), ...lv), lo = Math.min(...cs.map((c) => c.l), ...lv); const pad = (hi - lo) * 0.06;
  const y = (v: number) => 8 + (1 - (v - (lo - pad)) / (hi - lo + 2 * pad)) * (H - 16); const bw = (W - R) / cs.length;
  const line = (v: number, col: string, label: string, dash?: string) => (<g key={label}><line x1={0} x2={W - R} y1={y(v)} y2={y(v)} stroke={col} strokeWidth="1.2" strokeDasharray={dash} vectorEffect="non-scaling-stroke" />
    <rect x={W - R + 2} y={y(v) - 9} width={R - 4} height={18} rx={5} fill={col} /><text x={W - R / 2} y={y(v) + 4} textAnchor="middle" fontSize="10.5" fontWeight="600" fill="#0B0B0D">{label}</text></g>);
  return (<figure className="stc" aria-label={`Gráfico ${tf} de ${symbol} com entrada ${entry}, stop ${stop} e alvos ${targets.join(", ")}`}>
    <svg viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="none" role="img">
      {cs.map((c, i) => { const up = c.c >= c.o, col = up ? "var(--pos)" : "var(--rd)", x = i * bw + bw / 2;
        return <g key={c.t}><line x1={x} x2={x} y1={y(c.h)} y2={y(c.l)} stroke={col} vectorEffect="non-scaling-stroke" /><rect x={x - bw * 0.32} width={bw * 0.64} y={y(Math.max(c.o, c.c))} height={Math.max(1, Math.abs(y(c.o) - y(c.c)))} fill={col} /></g>; })}
      {targets.map((t, i) => line(t, "#20C997", `Alvo ${i + 1}`, "4 3"))}
      {line(stop, "#FF6474", "Stop", "4 3")}
      {line(entry, "#F5A623", side === "long" ? "Entrada ▲" : "Entrada ▼")}
    </svg>
    <figcaption className="src">Velas de {tf} · Binance (dados públicos) · níveis do setup</figcaption>
  </figure>);
}
