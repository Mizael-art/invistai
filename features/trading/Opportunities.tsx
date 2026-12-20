"use client";
import { useRef, useState } from "react";
import { SetupCard } from "./SetupCard";
import { TradeTicket } from "./TradeTicket";
import type { ConnLite, Mode, Opportunity, Result } from "./types";

const MODES: [Mode, string, string][] = [["scalp", "Scalp", "minutos a horas · 1h/15m/5m"], ["day", "Day trade", "no dia · 4h/1h/15m"], ["swing", "Swing", "dias a semanas · 1d/4h/1h"], ["hold", "Hold", "meses · semanal/diário, só spot"]];
const EXAMPLES = ["Quero um trade para fazer agora", "Encontre um setup de scalp com risco de 10 USDT", "Analise BTC, ETH e SOL e compare os setups", "Operação conservadora, R:R de pelo menos 2:1", "Analise o mercado e encontre uma posição para hold"];
const ERR: Record<string, string> = { unauthorized: "Entre na sua conta para usar.", plan_required: "Disponível nos planos PRO e MAX.", rate_limited: "Muitas análises seguidas. Aguarde um minuto.", invalid: "Revise os parâmetros.", unavailable: "Os dados de mercado não responderam agora. Tente de novo." };
type R = Result & { understood: string[] };

/** IA de oportunidades: pedido em linguagem natural + parâmetros explícitos → até 3 setups revalidados, com tamanho e risco. */
export function Opportunities({ conns, defaultCapital }: { conns: ConnLite[]; defaultCapital: number | null }) {
  const [text, setText] = useState(""); const [mode, setMode] = useState<Mode>("day"); const [market, setMarket] = useState<"futures" | "spot">("futures");
  const [symbols, setSymbols] = useState(""); const [risk, setRisk] = useState(10); const [capital, setCapital] = useState<string>(defaultCapital ? String(Math.floor(defaultCapital)) : "");
  const [lev, setLev] = useState(5); const [rr, setRr] = useState<string>("");
  const [res, setRes] = useState<R | null>(null); const [state, setState] = useState<"idle" | "loading" | "error">("idle"); const [err, setErr] = useState("");
  const [busyId, setBusyId] = useState<string | null>(null); const [ticket, setTicket] = useState<Opportunity | null>(null); const form = useRef<HTMLFormElement>(null);
  const body = (extra: Record<string, unknown> = {}) => ({ mode, market: mode === "hold" ? "spot" : market, riskUsd: risk, maxLeverage: lev, capitalUsd: capital ? +capital : null, minRR: rr ? +rr : null,
    symbols: symbols.trim() ? symbols.toUpperCase().split(/[\s,;/]+/).map((s) => s.replace(/USDT$/, "")).filter((s) => /^[A-Z0-9]{2,12}$/.test(s)).slice(0, 10) : null, ...extra });
  async function run(extra: Record<string, unknown> = {}) {
    const r = await fetch("/api/trading/opportunities", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body(extra)) });
    const j = await r.json().catch(() => ({ error: "unavailable" })); if (!r.ok) throw new Error(j.error ?? "unavailable"); return j as R;
  }
  async function submit(e?: React.FormEvent) {
    e?.preventDefault(); setState("loading"); setErr("");
    try {
      const j = await run(text.trim() ? { text: text.trim() } : {}); setRes(j); setState("idle");
      // o pedido em texto ajusta o formulário para o usuário ver (e mudar) o que foi entendido
      setMode(j.request.mode); setMarket(j.request.market); setRisk(j.request.riskUsd); setLev(j.request.maxLeverage); if (j.request.minRR) setRr(String(j.request.minRR)); if (j.request.symbols) setSymbols(j.request.symbols.join(", ")); if (j.request.capitalUsd) setCapital(String(j.request.capitalUsd));
    } catch (x) { setErr(ERR[(x as Error).message] ?? ERR.unavailable); setState("error"); }
  }
  async function refresh(op: Opportunity) {
    setBusyId(op.id);
    try { const j = await run({ symbols: [op.symbol.replace(/USDT$/, "")], mode: op.mode, market: op.market });
      setRes((r) => r && { ...r, opportunities: r.opportunities.map((o) => (o.id === op.id ? j.opportunities[0] ? { ...j.opportunities[0], rank: o.rank } : { ...o, status: "aguardando_entrada", statusNote: "Na reanálise o setup não se confirmou mais (invalidado, expirado ou preço já passou). Descartado." } : o)) }); }
    catch { /* mantém o cartão; a mensagem geral já cobre falhas */ }
    setBusyId(null);
  }
  const dropped = res ? Object.entries(res.discarded).sort((a, b) => b[1] - a[1]) : [];
  return (<>
    <form ref={form} className="card op-f" onSubmit={submit} aria-label="Pedido para a IA">
      <label className="field"><span>Descreva o que você quer</span>
        <textarea value={text} onChange={(e) => setText(e.target.value)} rows={2} maxLength={500} placeholder="Ex.: quero um scalp em BTC ou ETH com risco de 10 USDT e R:R de pelo menos 2:1" /></label>
      <div className="op-ex" aria-label="Exemplos">{EXAMPLES.map((x) => <button key={x} type="button" className="chip" onClick={() => setText(x)}>{x}</button>)}</div>
      <div className="op-modes" role="radiogroup" aria-label="Tipo de operação">{MODES.map(([m, l, d]) => (
        <button key={m} type="button" role="radio" aria-checked={mode === m} className={`op-m${mode === m ? " on" : ""}`} onClick={() => { setMode(m); if (m === "hold") setMarket("spot"); }}><b>{l}</b><small>{d}</small></button>))}</div>
      <div className="op-p">
        <label className="field"><span>Mercado</span><select value={mode === "hold" ? "spot" : market} disabled={mode === "hold"} onChange={(e) => setMarket(e.target.value as "futures" | "spot")}><option value="futures">Futuros perpétuos (USDT)</option><option value="spot">Spot</option></select></label>
        <label className="field"><span>Ativos (vazio = mais líquidos)</span><input value={symbols} onChange={(e) => setSymbols(e.target.value)} placeholder="BTC, ETH, SOL" /></label>
        <label className="field"><span>Risco máximo (USDT)</span><input type="number" min={0.5} step={0.5} value={risk} onChange={(e) => setRisk(+e.target.value)} required /></label>
        <label className="field"><span>Capital (USDT, opcional)</span><input type="number" min={1} value={capital} onChange={(e) => setCapital(e.target.value)} placeholder={defaultCapital ? "" : "ex.: 500"} /></label>
        <label className="field"><span>Alavancagem máxima</span><input type="number" min={1} max={50} value={mode === "hold" || market === "spot" ? 1 : lev} disabled={mode === "hold" || market === "spot"} onChange={(e) => setLev(Math.max(1, Math.min(50, +e.target.value || 1)))} /></label>
        <label className="field"><span>R:R mínimo (vazio = padrão)</span><input type="number" min={1} max={10} step={0.1} value={rr} onChange={(e) => setRr(e.target.value)} placeholder={mode === "scalp" ? "1,5" : "2"} /></label>
      </div>
      <div className="row sp" style={{ gap: 10 }}><p className="src" style={{ margin: 0 }}>Os limites que você define nunca são alterados pela IA. Nada é enviado à corretora sem você confirmar.</p>
        <button className="btn" type="submit" disabled={state === "loading"} aria-busy={state === "loading"} data-testid="op-run">{state === "loading" ? "Analisando o mercado…" : "Encontrar oportunidades"}</button></div>
    </form>
    {state === "loading" && <div className="card op-load" role="status"><div className="sk" style={{ height: 14, width: "60%" }} /><p className="mt">Lendo velas fechadas, livro de ofertas e regras dos contratos… isso leva alguns segundos.</p></div>}
    {state === "error" && <p className="note" role="alert" data-testid="op-err">{err}</p>}
    {res && state !== "loading" && (<section aria-label="Resultado" data-testid="op-result">
      <div className="op-sum">
        {res.understood.length > 0 && <p><b>Entendi:</b> {res.understood.join(" · ")}</p>}
        <p className="src">{res.scanned} ativos examinados · {res.eligible} elegíveis · {res.opportunities.length} selecionado(s) · {new Date(res.generatedAt).toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" })} · {res.source}</p>
        {res.warnings.map((w) => <p key={w} className="note" role="status">{w}</p>)}
      </div>
      {res.opportunities.length === 0 ? (<div className="card empty" data-testid="op-none"><b>Nenhuma operação atende aos seus critérios agora.</b>
        <span>Não é obrigatório operar. Tente outro horizonte, amplie os ativos ou volte mais tarde.</span>
        {dropped.length > 0 && <ul className="op-drop">{dropped.slice(0, 6).map(([k, n]) => <li key={k}>{k}: {n}</li>)}</ul>}</div>)
        : <div className="op-list">{res.opportunities.map((o) => <SetupCard key={o.id} op={o} busy={busyId === o.id} onRefresh={() => refresh(o)} onTrade={() => setTicket(o)} onAdjust={() => form.current?.scrollIntoView({ behavior: "smooth", block: "start" })} />)}</div>}
      {dropped.length > 0 && res.opportunities.length > 0 && <details className="op-dd"><summary>Por que outros ativos ficaram de fora</summary><ul className="op-drop">{dropped.map(([k, n]) => <li key={k}>{k}: {n}</li>)}</ul></details>}
      <p className="src">{res.disclaimer}</p>
    </section>)}
    {ticket && <TradeTicket op={ticket} conns={conns} onClose={() => setTicket(null)} />}
  </>);
}
