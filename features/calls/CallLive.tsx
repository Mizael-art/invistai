"use client";
import { useSyncExternalStore } from "react";
import { callNow } from "@/lib/callView";
import { Icon } from "@/components/ui/Icon";

// Uma consulta de preços para todas as calls da tela, a cada 10 s, só enquanto houver call visível.
let px: Map<string, number> = new Map(); const EMPTY = px; const subs = new Set<() => void>(); let timer: ReturnType<typeof setInterval> | undefined;
const pull = () => { if (document.visibilityState !== "visible") return; void fetch("/api/futures/tickers").then((r) => r.json()).then((j: { tickers?: { symbol: string; last: number | null }[] }) => { if (!j.tickers) return; px = new Map(j.tickers.flatMap((t) => (t.last ? [[t.symbol, t.last] as [string, number]] : []))); subs.forEach((f) => f()); }).catch(() => null); };
const sub = (f: () => void) => { subs.add(f); if (!timer) { pull(); timer = setInterval(pull, 10_000); } return () => { subs.delete(f); if (!subs.size) { clearInterval(timer); timer = undefined; } }; };
const none = () => () => undefined;

export interface LiveProps { symbol: string | null; direction: "long" | "short"; entry: number; stop: number; tps: number[]; hit: number; leverage: number | null; active: boolean; exit: number | null; result: number | null; time: string; lang: "pt" | "en"; id: React.ReactNode; tags: React.ReactNode; fold?: boolean }
/** Cabeçalho da call: moeda e lado, ROI estimado, régua (stop, entrada, preço de agora e alvos) e a linha com os preços. */
export function CallLive({ symbol, direction, entry, stop, tps, hit, leverage, active, exit, result, time, lang, id, tags, fold = true }: LiveProps) {
  const map = useSyncExternalStore(active && symbol ? sub : none, () => px, () => EMPTY); const now = active ? (symbol ? map.get(symbol) ?? null : null) : exit; const pt = lang === "pt", lev = leverage ?? 1;
  const v = callNow({ direction, entry, stop, tps, leverage }, now); const loc = pt ? "pt-BR" : "en-US"; const f = (n: number) => n.toLocaleString(loc, { maximumFractionDigits: n >= 100 ? 2 : n >= 1 ? 4 : 8 });
  const roi = active ? (now === null ? null : ((direction === "long" ? 1 : -1) * (now - entry)) / entry * 100 * lev) : result, r2 = roi === null ? null : Math.round(roi * 100) / 100;
  const past = active && v.state === "stop", at = (x: number) => `${3 + x * 0.94}%`;   // folga nas pontas: marcador nunca encosta na borda
  const label = `${pt ? "Stop" : "Stop"} ${f(stop)}, ${pt ? "entrada" : "entry"} ${f(entry)}${now !== null ? `, ${active ? (pt ? "atual" : "now") : pt ? "saída" : "exit"} ${f(now)}` : ""}, ${tps.map((t, i) => `TP${i + 1} ${f(t)}${hit > i ? (pt ? " atingido" : " hit") : ""}`).join(", ")}`;
  return (<div className="cl" data-testid="call-live" data-state={active ? v.state ?? "" : "off"}>
    <div className="cl-top">{id}<span className="cl-roi"><b className={r2 === null || r2 === 0 ? "" : r2 > 0 ? "up" : "dn"} data-testid="call-roi">{r2 === null ? "—" : `${r2 > 0 ? "+" : r2 < 0 ? "−" : ""}${Math.abs(r2).toLocaleString(loc, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}%`}</b><small>{active ? (pt ? "ROI est." : "Est. ROI") : "ROI"} · {f(lev)}x</small></span>{fold && <Icon name="chevronDown" size={18} />}</div>
    <div className="cl-tags">{tags}{past && <span className="cl-past">{pt ? "Passou do stop" : "Past the stop"}</span>}</div>
    <div className="cl-bar" role="img" aria-label={label}>
      <i className="m st" style={{ left: at(0) }} /><i className="m en" style={{ left: at(v.entryAt) }} />
      {v.tpsAt.map((x, i) => <i key={i} className={`m tp${hit > i ? " ok" : ""}`} style={{ left: at(x) }} />)}
      {v.nowAt !== null && <i className="m now" style={{ left: at(v.nowAt) }} />}</div>
    <p className="cl-line mono"><span>{pt ? "entrada" : "entry"} {f(entry)}</span>{now !== null && <span data-testid="call-px">{active ? (pt ? "atual" : "now") : pt ? "saída" : "exit"} {f(now)}</span>}<span>{time}</span></p>
  </div>);
}
