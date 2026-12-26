"use client";
import { Coin } from "@/components/ui/Coin";
import { useState } from "react";
import { SetupChart } from "./SetupChart";
import type { Opportunity } from "./types";

const f = (n: number | null | undefined, d = 2) => (n === null || n === undefined || !Number.isFinite(n) ? "—" : n.toLocaleString("pt-BR", { minimumFractionDigits: d, maximumFractionDigits: d }));
const p = (n: number) => n.toLocaleString("pt-BR", { maximumFractionDigits: n >= 100 ? 2 : n >= 1 ? 4 : 8 });
const hm = (iso: string) => new Date(iso).toLocaleString("pt-BR", { timeZone: "America/Sao_Paulo", day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" });

/** Cartão de setup: o essencial à vista (entrada, stop, alvos, R:R, risco e tamanho) e a análise completa sob demanda. */
export function SetupCard({ op, busy, onRefresh, onTrade }: { op: Opportunity; busy: boolean; onRefresh: () => void; onTrade: () => void }) {
  const [view, setView] = useState<"none" | "full" | "chart">("none");
  const pct = (x: number) => `${x >= op.entry ? "+" : ""}${f(((x - op.entry) / op.entry) * 100, 2)}%`;
  return (<article className="sc" data-testid="setup-card" aria-labelledby={`sc-${op.id}`}>
    <header className="sc-h">
      <span className="sc-rank" aria-label={`Posição ${op.rank}`}>{op.rank}</span>
      <div className="sc-t"><h3 id={`sc-${op.id}`}><Coin symbol={op.display} size={28} />{op.display} <span className={`dirb ${op.side}`}>{op.side === "long" ? "Long" : "Short"}</span></h3>
        <span className="src">{op.modeLabel} · {op.market === "futures" ? "Futuros perpétuos" : "Spot"} · {op.setup}</span></div>
      {op.fallback ? <span className="sc-st fb" data-testid="sc-fallback">Melhor disponível · abaixo dos critérios</span> : <span className={`sc-st ${op.status}`}>{op.status === "pronta" ? "Pronta para entrada" : "Aguardando entrada"}</span>}
    </header>
    <div className="sc-g">
      <div><span>Entrada {op.entryType === "limite" ? "(limite)" : "(mercado)"}</span><b className="num">{p(op.entry)}</b></div>
      <div><span>Stop-loss</span><b className="num dn">{p(op.stop)}</b><small className="num">{pct(op.stop)}</small></div>
      {op.targets.map((t, i) => <div key={t}><span>Alvo {i + 1}</span><b className="num up">{p(t)}</b><small className="num">{pct(t)}</small></div>)}
      <div><span>R:R (alvo 1 · final)</span><b className="num">{f(op.rr1, 1)} · {f(op.rr, 1)}</b></div>
      <div><span>Risco no stop</span><b className="num">{f(op.sizing.lossAtStop)} USDT</b><small>limite {f(op.riskUsd)}</small></div>
      <div><span>Tamanho</span><b className="num">{op.sizing.qty.toLocaleString("pt-BR", { maximumFractionDigits: 8 })}</b><small className="num">{f(op.sizing.notional)} USDT</small></div>
      {op.market === "futures" && <div><span>Alavancagem · margem</span><b className="num">{op.sizing.leverage}x</b><small className="num">{f(op.sizing.margin)} USDT</small></div>}
      <div><span>Pontuação</span><b className="num">{op.score}/100</b><small>critérios, não probabilidade</small></div>
    </div>
    <p className="sc-note" role="status">{op.statusNote} <span className="src">Análise {hm(op.analyzedAt)} · válida até {hm(op.validUntil)}</span></p>
    <div className="sc-a">
      <button type="button" className="btn s sm" aria-expanded={view === "full"} onClick={() => setView(view === "full" ? "none" : "full")}>Ver análise completa</button>
      <button type="button" className="btn s sm" aria-expanded={view === "chart"} onClick={() => setView(view === "chart" ? "none" : "chart")}>Ver no gráfico</button>
      <button type="button" className="btn s sm" onClick={onRefresh} disabled={busy} aria-busy={busy}>{busy ? "Atualizando…" : "Atualizar análise"}</button>
      <button type="button" className="btn sm" onClick={onTrade} data-testid="sc-trade">Fazer trade</button>
    </div>
    {view === "chart" && <SetupChart symbol={op.symbol} tf={op.tf[1]} entry={op.entry} stop={op.stop} targets={op.targets} side={op.side} />}
    {view === "full" && (<div className="sc-full">
      <section><h4>Por que está em {op.rank}º</h4><ul className="sc-parts">{op.scoreParts.map((x) => <li key={x.label}><span>{x.label}</span><i style={{ width: `${x.value}%` }} /><b className="num">{x.value}</b><small>peso {Math.round(x.weight * 100)}%</small></li>)}</ul></section>
      <section><h4>Justificativa técnica e confirmações</h4><ul>{op.evidence.map((e) => <li key={e}>{e}</li>)}</ul></section>
      <section><h4>Principais riscos</h4>{op.risks.length ? <ul>{op.risks.map((e) => <li key={e}>{e}</li>)}</ul> : <p className="mt">Nenhum risco específico além do risco de mercado.</p>}</section>
      <section><h4>Invalidação</h4><ul>{op.invalidation.map((e) => <li key={e}>{e}</li>)}</ul><p className="mt"><b>Cenário alternativo:</b> {op.alternative}</p></section>
      <section><h4>Custos e dados</h4><ul>
        <li>Gatilho: {op.trigger}. Horizonte: {op.horizon}.</li>
        <li>Taxas estimadas (entrada + saída): {f(op.sizing.feesEst)} USDT · slippage estimado: {f(op.sizing.slipEst)} USDT{op.spreadPct !== null ? ` · spread ${f(op.spreadPct, 3)}%` : ""}.</li>
        {op.funding && <li>Funding: {op.funding.note}</li>}
        <li>Volume 24h: {f(op.quoteVolume / 1e6, 0)} mi USDT. Última vela fechada: {hm(op.candlesClosedAt)}. Fonte: {op.source}.</li>
        {!op.rulesVerified && <li>Regras de quantidade/preço da corretora não verificadas para este ativo.</li>}
      </ul></section>
    </div>)}
  </article>);
}
