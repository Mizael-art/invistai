"use client";
import { useSyncExternalStore } from "react";
import { callNow } from "@/lib/callView";

// Uma consulta de preços para todas as calls da tela, a cada 10 s, só enquanto houver call visível.
let px: Map<string, number> = new Map(); const EMPTY = px; const subs = new Set<() => void>(); let timer: ReturnType<typeof setInterval> | undefined;
const pull = () => { if (document.visibilityState !== "visible") return; void fetch("/api/futures/tickers").then((r) => r.json()).then((j: { tickers?: { symbol: string; last: number | null }[] }) => { if (!j.tickers) return; px = new Map(j.tickers.flatMap((t) => (t.last ? [[t.symbol, t.last] as [string, number]] : []))); subs.forEach((f) => f()); }).catch(() => null); };
const sub = (f: () => void) => { subs.add(f); if (!timer) { pull(); timer = setInterval(pull, 10_000); } return () => { subs.delete(f); if (!subs.size) { clearInterval(timer); timer = undefined; } }; };
const none = () => () => undefined;

export interface LiveProps { symbol: string | null; direction: "long" | "short"; entry: number; stop: number; trail?: number | null; tps: number[]; hit: number; leverage: number | null; active: boolean; exit: number | null; result: number | null; lang: "pt" | "en"; id: React.ReactNode; tags: React.ReactNode }
/** Cabeçalho da call no visual padrão dos trades: moeda, lado, ROI estimado e a régua do stop ao último alvo. */
export function CallLive({ symbol, direction, entry, stop, trail = null, tps, hit, leverage, active, exit, result, lang, id, tags }: LiveProps) {
  const map = useSyncExternalStore(active && symbol ? sub : none, () => px, () => EMPTY); const now = active ? (symbol ? map.get(symbol) ?? null : null) : exit; const pt = lang === "pt", lev = leverage ?? 1;
  const v = callNow({ direction, entry, stop, trail, tps, leverage }, now); const loc = pt ? "pt-BR" : "en-US"; const f = (n: number) => n.toLocaleString(loc, { maximumFractionDigits: n >= 100 ? 2 : n >= 1 ? 4 : 8 });
  const roi = active ? (now === null ? null : ((direction === "long" ? 1 : -1) * (now - entry)) / entry * 100 * lev) : result, r2 = roi === null ? null : Math.round(roi * 100) / 100;
  const past = active && v.state === "stop";
  const label = `Stop ${f(trail ?? stop)}, ${pt ? "entrada" : "entry"} ${f(entry)}${now !== null ? `, ${active ? (pt ? "atual" : "now") : pt ? "saída" : "exit"} ${f(now)}` : ""}, ${tps.map((t, i) => `TP${i + 1} ${f(t)}${hit > i ? (pt ? " atingido" : " hit") : ""}`).join(", ")}`;
  return (<div className="tc-s" data-testid="call-live" data-state={active ? v.state ?? "" : "off"}>
    <div className="tc-h">{id}<span className="tc-r"><b className={`num ${r2 === null || r2 === 0 ? "" : r2 > 0 ? "up" : "dn"}`} data-testid="call-roi">{r2 === null ? "—" : `${r2 > 0 ? "+" : r2 < 0 ? "−" : ""}${Math.abs(r2).toLocaleString(loc, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}%`}</b><small>{active ? (pt ? "ROI est." : "Est. ROI") : "ROI"} · {f(lev)}x</small></span></div>
    {(tags || past) && <div className="cl-tags">{tags}{past && <span className="cl-past">{pt ? "Passou do stop" : "Past the stop"}</span>}</div>}
    <div className="tc-bar" role="img" aria-label={label}>{v.nowAt !== null && <i className={r2 !== null && r2 < 0 ? "dn" : "up"} style={{ left: `${Math.min(v.entryAt, v.nowAt)}%`, width: `${Math.abs(v.nowAt - v.entryAt)}%` }} data-testid="call-now" />}<u style={{ left: `${v.entryAt}%` }} />{v.tpsAt.map((x, i) => <s key={i} className={hit > i ? "ok" : ""} style={{ left: `${Math.min(x, 99)}%` }} />)}</div>
    <p className="cl-line">{now !== null && <span data-testid="call-px">{active ? (pt ? "atual" : "now") : pt ? "saída" : "exit"} {f(now)}</span>}</p>
  </div>);
}
