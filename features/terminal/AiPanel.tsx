"use client";
import { useEffect, useState } from "react";
import type { Opportunity, Result } from "@/lib/trading/opportunities";
import type { Prefill } from "./OrderForm";

type Mode = "scalp" | "day" | "swing";
const MODES: [Mode, string][] = [["scalp", "Scalp"], ["day", "Day trade"], ["swing", "Swing"]];
const ERR: Record<string, string> = { plan_required: "A análise da IA é dos planos PRO e MAX.", unauthorized: "Entre na sua conta para usar a IA.", rate_limited: "Muitas análises seguidas. Aguarde um minuto.", unavailable: "Os dados de mercado não responderam agora." };

/** IA TRADEON dentro do terminal (exclusivo): analisa SÓ este contrato com dados reais no estilo escolhido.
 *  Sem setup bom, recomenda aguardar; o "melhor disponível" vem só a pedido e marcado. "Usar no formulário" preenche lado, entrada, stop e alvo. */
export function AiPanel({ symbol, base, onUse }: { symbol: string; base: string; onUse: (p: Prefill) => void }) {
  const [mode, setMode] = useState<Mode>("day"); const [res, setRes] = useState<Result | null>(null); const [busy, setBusy] = useState(false); const [err, setErr] = useState<string | null>(null);
  useEffect(() => { setRes(null); setErr(null); }, [symbol]);
  async function run(m: Mode = mode, allowFallback = false) {
    setMode(m); setBusy(true); setErr(null);
    try { const r = await fetch("/api/trading/opportunities", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ mode: m, symbols: [base], ...(allowFallback ? { allowFallback: true } : {}) }) });
      const j = await r.json().catch(() => ({})); if (!r.ok) { setErr(ERR[j.error] ?? "Não foi possível analisar agora."); return; } setRes(j); }
    catch { setErr("Sem conexão com o servidor."); } finally { setBusy(false); }
  }
  const o: Opportunity | undefined = res?.opportunities[0];
  const px = (v: number) => v.toLocaleString("pt-BR", { maximumFractionDigits: v >= 100 ? 2 : v >= 1 ? 4 : 8 });
  return (
    <section className="ai-p" aria-label="IA TRADEON" data-testid="ai-panel">
      <div className="ai-h"><span className="ai-badge">IA TRADEON</span><span className="mt">Análise de {symbol} com dados reais · exclusivo</span></div>
      <div className="ai-modes" role="group" aria-label="Estilo">{MODES.map(([k, l]) => <button key={k} type="button" className="chip" aria-pressed={mode === k} onClick={() => setMode(k)}>{l}</button>)}
        <button type="button" className="btn sm" onClick={() => run()} disabled={busy} aria-busy={busy} data-testid="ai-run">{busy ? "Analisando…" : `Analisar ${base}`}</button></div>
      {err && <p className="note warn" role="alert">{err}</p>}
      {res && !o && <div className="ai-wait" data-testid="ai-wait"><b>Sem setup adequado em {base} agora — recomendação: aguardar.</b>
        <p className="mt">Nenhuma entrada passou nos critérios mínimos de estrutura, liquidez e risco/retorno no estilo {MODES.find((x) => x[0] === mode)?.[1]}.</p>
        {!res.request.allowFallback && <button type="button" className="btn s sm" onClick={() => run(mode, true)} disabled={busy}>Ver o melhor trade disponível mesmo assim</button>}</div>}
      {o && <div className="ai-card" data-testid="ai-card">
        <div className="ai-row"><span className={`bd ${o.side === "long" ? "up" : "dn"}`}>{o.side === "long" ? "LONG" : "SHORT"}</span><b>{o.setup}</b>{o.fallback ? <span className="bd warnb">Melhor disponível · abaixo dos critérios</span> : <span className="bd">{o.status === "pronta" ? "Pronta" : "Aguardando entrada"}</span>}<span className="ai-score">{o.score}/100</span></div>
        <dl className="ai-kv"><div><dt>Entrada</dt><dd className="mono">{px(o.entry)} <small>{o.entryType}</small></dd></div><div><dt>Stop</dt><dd className="mono dn">{px(o.stop)}</dd></div>
          <div><dt>Alvos</dt><dd className="mono up">{o.targets.map(px).join(" · ")}</dd></div><div><dt>R:R</dt><dd className="mono">{o.rr1.toFixed(1)} · {o.rr.toFixed(1)}</dd></div>
          <div><dt>Alavancagem</dt><dd className="mono">{o.sizing.leverage}x</dd></div><div><dt>Validade</dt><dd className="mono">{new Date(o.validUntil).toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" })}</dd></div></dl>
        <p className="mt ai-trig">{o.trigger}</p>
        {o.evidence.length > 0 && <ul className="ai-ev">{o.evidence.slice(0, 4).map((e, i) => <li key={i}>{e}</li>)}</ul>}
        {o.risks.length > 0 && <p className="ai-risk">Risco: {o.risks[0]}</p>}
        <button type="button" className={`btn ${o.side === "long" ? "tt-long" : "tt-short"}`} data-testid="ai-use" onClick={() => onUse({ side: o.side, type: o.entryType === "limite" ? "limit" : "market", price: o.entryType === "limite" ? o.entry : null, stop: o.stop, target: o.targets[o.targets.length - 1] ?? null, leverage: o.sizing.leverage, key: o.id })}>Usar no formulário</button>
        <p className="src">{res?.disclaimer} <a href="/desempenho" data-testid="perf-link">Ver o histórico de acerto da IA</a></p>
      </div>}
      {!res && !err && <p className="mt">Escolha o estilo e toque em Analisar. A IA define entrada, stop, alvos e alavancagem para {base}; você confere e envia.</p>}
    </section>
  );
}
