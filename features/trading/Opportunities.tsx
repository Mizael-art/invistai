"use client";
import { useEffect, useRef, useState } from "react";
import { TRADE_KEY } from "./TradeCard";
import { SetupCard } from "./SetupCard";
import { TradeTicket } from "./TradeTicket";
import type { ConnLite, Mode, Opportunity, Result } from "./types";

const MODES: [Mode, string, string][] = [["scalp", "Scalp", "minutos a horas · 1h/15m/5m"], ["day", "Day trade", "no dia · 4h/1h/15m"], ["swing", "Swing", "dias a semanas · 1d/4h/1h"], ["hold", "Hold", "semanas a meses · futuros 1x, só compra"]];
import { creditsOut } from "@/lib/plans";
import { tellCredits } from "@/features/credits/CreditsPill";
const ERR: Record<string, string> = { unauthorized: "Entre na sua conta para usar.", plan_required: "Disponível nos planos Pro e Max.", analysis_quota: "Seus créditos de IA acabaram.", rate_limited: "Muitas análises seguidas. Aguarde um minuto.", invalid: "Revise os parâmetros.", unavailable: "Os dados de mercado não responderam agora. Tente de novo." };
type R = Result & { understood: string[] };

/** IA de oportunidades: o usuário escolhe só o estilo (scalp, day, swing ou hold). A IA define ativo, entrada, stop, alvos,
 *  alavancagem e tamanho pelo risco (dentro dos limites da corretora dele). Sem setup que passe nos critérios, recomenda aguardar;
 *  o usuário pode pedir o "melhor disponível mesmo assim", que vem marcado como abaixo dos critérios. */
export function Opportunities({ conns }: { conns: ConnLite[]; defaultCapital?: number | null }) {
  const [mode, setMode] = useState<Mode>("day");
  const [res, setRes] = useState<R | null>(null); const [state, setState] = useState<"idle" | "loading" | "error">("idle"); const [err, setErr] = useState("");
  const [busyId, setBusyId] = useState<string | null>(null); const [ticket, setTicket] = useState<Opportunity | null>(null); const top = useRef<HTMLDivElement>(null);
  const send = conns.find((c) => c.tradingEnabled) ?? null;
  // Vindo do "Copiar trade" no chat da IA: abre a ordem já preenchida, uma vez.
  useEffect(() => { if (!/[?&]copiar=1/.test(location.search)) return; try { const o = JSON.parse(sessionStorage.getItem(TRADE_KEY) ?? "null") as Opportunity | null; sessionStorage.removeItem(TRADE_KEY); history.replaceState(null, "", "/oportunidades"); if (o?.symbol && o.targets?.length && o.sizing?.qty > 0) { setMode(o.mode); setTicket(o); } } catch { /* nada para copiar */ } }, []);
  async function run(extra: Record<string, unknown> = {}) {
    const r = await fetch("/api/trading/opportunities", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ mode, ...extra }) });
    const j = await r.json().catch(() => ({ error: "unavailable" })); if (!r.ok) throw new Error(j.error === "analysis_quota" && j.credits ? creditsOut(j.credits, "analysis") : ERR[j.error] ?? ERR.unavailable); if (j.credits) tellCredits(j.credits.left); return j as R;
  }
  async function submit(m: Mode = mode, allowFallback = false) {
    setMode(m); setState("loading"); setErr("");
    try { const j = await run({ mode: m, ...(allowFallback ? { allowFallback: true } : {}) }); setRes(j); setState("idle"); }
    catch (x) { setErr(x instanceof TypeError ? ERR.unavailable : (x as Error).message); setState("error"); }
  }
  async function refresh(op: Opportunity) {
    setBusyId(op.id);
    try { const j = await run({ symbols: [op.symbol.replace(/USDT$/, "")], mode: op.mode, allowFallback: op.fallback });
      setRes((r) => r && { ...r, opportunities: r.opportunities.map((o) => (o.id === op.id ? j.opportunities[0] ? { ...j.opportunities[0], rank: o.rank } : o : o)) }); }
    catch { /* mantém o cartão */ }
    setBusyId(null);
  }
  const dropped = res ? Object.entries(res.discarded).sort((a, b) => b[1] - a[1]) : [];
  return (<>
    <div ref={top} className="card op-f" aria-label="Escolha o estilo">
      <b className="op-q">Qual estilo de trade você quer?</b>
      <div className="op-modes" role="radiogroup" aria-label="Estilo de operação">{MODES.map(([m, l, d]) => (
        <button key={m} type="button" role="radio" aria-checked={mode === m} className={`op-m${mode === m ? " on" : ""}`} onClick={() => setMode(m)} disabled={state === "loading"}><b>{l}</b><small>{d}</small></button>))}</div>
      <button className="btn op-go" type="button" onClick={() => submit()} disabled={state === "loading"} aria-busy={state === "loading"} data-testid="op-run">{state === "loading" ? "A IA está montando o trade…" : "Encontrar trade"}</button>
      <p className="src" style={{ margin: 0 }}>A IA escolhe o ativo e define entrada, stop, alvos, alavancagem e tamanho. Risco por trade: {send ? `até 2% do saldo livre, no máximo ${Math.floor(send.maxRiskUsd)} USDT` : "10 USDT"}. Nada é enviado sem você confirmar.</p>
    </div>
    {state === "loading" && <div className="card op-load" role="status"><div className="sk" style={{ height: 14, width: "60%" }} /><p className="mt">Lendo velas fechadas, livro de ofertas e regras dos contratos… isso leva alguns segundos.</p></div>}
    {state === "error" && <p className="note" role="alert" data-testid="op-err">{err}</p>}
    {res && state !== "loading" && (<section aria-label="Resultado" data-testid="op-result">
      <div className="op-sum">
        <p><b>{MODES.find(([m]) => m === res.request.mode)?.[1]}</b> · risco {res.request.riskUsd.toLocaleString("pt-BR", { maximumFractionDigits: 2 })} USDT · futuros · alavancagem até {res.request.maxLeverage}x</p>
        <p className="src">{res.scanned} ativos examinados · {res.opportunities.length} trade(s) · {new Date(res.generatedAt).toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" })} · {res.source}</p>
        {res.warnings.map((w) => <p key={w} className="note" role="status">{w}</p>)}
      </div>
      {res.opportunities.length === 0 ? (<div className="card empty" data-testid="op-none"><b>Nenhum setup adequado agora — a recomendação é aguardar.</b>
        <span>A IA não encontrou entrada que passe nos critérios mínimos de liquidez, estrutura e risco/retorno. Forçar um trade agora tende a piorar o resultado.</span>
        {!res.request.allowFallback && <button type="button" className="btn s" style={{ marginTop: 10 }} data-testid="op-fallback" onClick={() => submit(res.request.mode, true)}>Ver o melhor trade disponível mesmo assim</button>}</div>)
        : <div className="op-list">{res.opportunities.map((o) => <SetupCard key={o.id} op={o} busy={busyId === o.id} onRefresh={() => refresh(o)} onTrade={() => setTicket(o)} />)}</div>}
      {dropped.length > 0 && <details className="op-dd"><summary>O que a IA descartou</summary><ul className="op-drop">{dropped.map(([k, n]) => <li key={k}>{k}: {n}</li>)}</ul></details>}
      <p className="src">{res.disclaimer} <a href="/desempenho/ia" data-testid="perf-link">Ver o histórico de acerto da IA</a></p>
    </section>)}
    {ticket && <TradeTicket op={ticket} conns={conns} onClose={() => setTicket(null)} />}
  </>);
}
