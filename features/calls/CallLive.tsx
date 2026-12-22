"use client";
import { useSyncExternalStore } from "react";
import { callNow } from "@/lib/callView";

// Uma consulta de preços para todas as calls da tela, a cada 10 s, só enquanto houver call visível.
let px: Map<string, number> = new Map(); const EMPTY = px; const subs = new Set<() => void>(); let timer: ReturnType<typeof setInterval> | undefined;
const pull = () => { if (document.visibilityState !== "visible") return; void fetch("/api/futures/tickers").then((r) => r.json()).then((j: { tickers?: { symbol: string; last: number | null }[] }) => { if (!j.tickers) return; px = new Map(j.tickers.flatMap((t) => (t.last ? [[t.symbol, t.last] as [string, number]] : []))); subs.forEach((f) => f()); }).catch(() => null); };
const sub = (f: () => void) => { subs.add(f); if (!timer) { pull(); timer = setInterval(pull, 10_000); } return () => { subs.delete(f); if (!subs.size) { clearInterval(timer); timer = undefined; } }; };
const none = () => () => undefined;

/** Régua da call: do stop (esquerda) ao último alvo (direita), com a entrada e onde o preço está agora. */
export function CallLive({ symbol, direction, entry, stop, tps, hit, leverage, active, exit, lang }: { symbol: string | null; direction: "long" | "short"; entry: number; stop: number; tps: number[]; hit: number; leverage: number | null; active: boolean; exit: number | null; lang: "pt" | "en" }) {
  const map = useSyncExternalStore(active && symbol ? sub : none, () => px, () => EMPTY); const now = active ? (symbol ? map.get(symbol) ?? null : null) : exit; const pt = lang === "pt";
  const v = callNow({ direction, entry, stop, tps, leverage }, now); const f = (n: number) => n.toLocaleString(pt ? "pt-BR" : "en-US", { maximumFractionDigits: n >= 100 ? 2 : n >= 1 ? 4 : 8 }); const p = (n: number) => `${n > 0 ? "+" : ""}${n.toLocaleString(pt ? "pt-BR" : "en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}%`;
  const say = v.state === null ? "" : v.state === "stop" ? (pt ? "Preço passou do stop: não entre" : "Past the stop: do not enter") : v.state === "entry" ? (pt ? "Preço na entrada" : "Price at entry") : v.state === "for" ? (pt ? `${p(v.move!)} a favor da call` : `${p(v.move!)} in favor`) : (pt ? `${p(v.move!)} contra a call` : `${p(v.move!)} against`);
  return (<div className="cl" data-testid="call-live" data-state={active ? v.state ?? "" : "off"}>
    {now !== null && <div className="cl-now"><span><small>{active ? (pt ? "Preço agora" : "Price now") : (pt ? "Saída" : "Exit")}</small><b className="mono" data-testid="call-px">{f(now)}</b></span>
      <span className={`cl-say ${v.state === "for" ? "up" : v.state === "against" || v.state === "stop" ? "dn" : ""}`}><b>{say}</b>{active && leverage && leverage > 1 && v.move !== null && v.state !== "entry" && v.state !== "stop" ? <small>{pt ? `≈ ${p(v.move * leverage)} na margem com ${leverage}x` : `≈ ${p(v.move * leverage)} on margin at ${leverage}x`}</small> : null}</span></div>}
    <div className="cl-bar" aria-hidden="true"><i className="cl-r" style={{ width: `${v.entryAt}%` }} /><i className="cl-g" style={{ left: `${v.entryAt}%` }} />
      <span className="cl-m st" style={{ left: 0 }}><u>Stop</u></span><span className="cl-m en" style={{ left: `${v.entryAt}%` }}><u>{pt ? "Entrada" : "Entry"}</u></span>
      {v.tpsAt.map((x, i) => <span key={i} className={`cl-m tp${hit > i ? " ok" : ""}`} style={{ left: `${x}%` }}><u>{hit > i ? "✓" : ""}{tps.length > 1 ? `TP${i + 1}` : "TP"}</u></span>)}
      {v.nowAt !== null && <b className="cl-dot" style={{ left: `${v.nowAt}%` }} />}</div>
  </div>);
}
