"use client";
import { useState } from "react";
import type { AccountSnapshot } from "@/lib/broker/types";
import type { ConnLite } from "@/features/trading/types";
import { errMsg, newId } from "./msg";

type Tab = "pos" | "ord" | "hist" | "fills" | "tools";
/** Posições, ordens abertas e histórico vindos da corretora (sem dados ilustrativos). Fechar e cancelar pedem confirmação. */
export function AccountPanel({ conn, snap, loading, error, onRefresh, onSymbol, onAi, admin }: { conn: ConnLite | null; snap: AccountSnapshot | null; loading: boolean; error: string | null; onRefresh: () => void; onSymbol: (s: string) => void; onAi?: () => void; admin?: boolean }) {
  const [tab, setTab] = useState<Tab>("pos"); const [ask, setAsk] = useState<{ kind: "close"; symbol: string; side: string; size: number; frac: number } | { kind: "cancel"; symbol: string; id: string } | null>(null);
  const [busy, setBusy] = useState(false); const [msg, setMsg] = useState<{ ok: boolean; t: string } | null>(null);
  const fut = (m: string) => m !== "Spot";
  const pos = snap?.positions.filter((p) => fut(p.market)) ?? []; const ord = snap?.openOrders.filter((o) => fut(o.market)) ?? [];
  const hist = snap?.closedPnl.filter((c) => fut(c.market)) ?? []; const fills = snap?.trades.filter((t) => fut(t.market)) ?? [];
  const f = (v: number | null | undefined, d = 2) => (v == null || !Number.isFinite(v) ? "—" : v.toLocaleString("pt-BR", { minimumFractionDigits: d, maximumFractionDigits: d }));
  const p = (v: number | null | undefined) => (v == null ? "—" : v.toLocaleString("pt-BR", { maximumFractionDigits: 8 }));
  const canAct = !!conn && conn.canTrade && conn.tradingEnabled;

  async function run() {
    if (!ask || !conn) return; setBusy(true); setMsg(null);
    try {
      const r = ask.kind === "close"
        ? await fetch(`/api/broker/${conn.id}/positions`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ action: "close", symbol: ask.symbol, fraction: ask.frac, clientId: newId(), confirmed: true }) })
        : await fetch(`/api/broker/${conn.id}/open-orders`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ action: "cancel", symbol: ask.symbol, orderId: ask.id }) });
      const j = await r.json().catch(() => ({}));
      if (!r.ok) setMsg({ ok: false, t: errMsg(j.error) });
      else if (ask.kind === "close") setMsg(j.status === "rejected" ? { ok: false, t: `Recusado pela corretora: ${j.error ?? ""}` } : j.status === "unknown" ? { ok: false, t: "Sem confirmação da corretora — confira a posição antes de repetir." } : { ok: true, t: "Fechamento enviado e aceito pela corretora." });
      else setMsg({ ok: true, t: "Ordem cancelada na corretora." });
      setAsk(null); setTimeout(onRefresh, 800);
    } catch { setMsg({ ok: false, t: "Sem resposta do servidor. Atualize antes de repetir." }); }
    finally { setBusy(false); }
  }

  const tabs: [Tab, string, number | null][] = [["ord", "Ordens", ord.length], ["pos", "Posições", pos.length], ["hist", "P&L fechado", hist.length], ["fills", "Execuções", fills.length], ["tools", "Ferramentas", null]];
  return (
    <section className="tt-acc" aria-label="Conta na corretora">
      <div className="tt-acc-h"><div className="seg sm" role="tablist">{tabs.map(([k, l, n]) => <button key={k} role="tab" type="button" aria-selected={tab === k} onClick={() => setTab(k)}>{l}{snap && n !== null ? ` (${n})` : ""}</button>)}</div>
        <div className="row">{snap && <span className="mt tt-upd">Atualizado {new Date(snap.fetchedAt).toLocaleTimeString("pt-BR")}</span>}<button type="button" className="chip" onClick={onRefresh} disabled={loading || !conn} aria-busy={loading}>{loading ? "Atualizando…" : "Atualizar"}</button></div></div>
      {tab === "tools" && <div className="tt-tools" data-testid="tt-tools">
        <button type="button" className="tt-tool" onClick={onAi}><b>IA TRADEON</b><span>Analisa este contrato e preenche o formulário com entrada, stop e alvo.</span></button>
        <a className="tt-tool" href="/oportunidades"><b>Oportunidades IA</b><span>A IA procura o melhor trade entre todos os contratos.</span></a>
        <a className="tt-tool" href="/achador"><b>Achador de calls</b><span>Sinais confirmados 24h, com stop e alvos.</span></a>
        {admin && <a className="tt-tool" href="/bot"><b>Bot simulado</b><span>Estratégias validadas operando em simulação 24h.</span></a>}
      </div>}
      {tab !== "tools" && <>
      {!conn && <div className="tt-empty">Conecte sua corretora em <a href="/corretora">Minha corretora</a> para ver posições e ordens aqui.</div>}
      {conn && error && <p className="note warn" role="alert">{errMsg(error)}</p>}
      {conn && !snap && !error && <div className="tt-empty">Carregando sua conta…</div>}
      {msg && <p className={`note ${msg.ok ? "" : "warn"}`} role="status">{msg.t}</p>}
      {snap && tab === "pos" && (pos.length ? <div className="tt-tbl" role="table">
        <div className="tt-tr tt-bhead" role="row"><span>Contrato</span><span>Tamanho</span><span>Entrada</span><span>Marcação</span><span>Liq.</span><span>P&L</span><span>SL / TP</span><span /></div>
        {pos.map((x) => <div key={x.symbol + x.side} className="tt-tr" role="row">
          <button type="button" className="tt-sym" onClick={() => onSymbol(x.symbol)}><b>{x.symbol}</b> <span className={`bd ${x.side === "long" ? "up" : "dn"}`}>{x.side === "long" ? "Long" : "Short"} {x.leverage ? `${x.leverage}x` : ""}</span></button>
          <span className="mono">{p(x.size)}</span><span className="mono">{p(x.entry)}</span><span className="mono">{p(x.mark)}</span><span className="mono">{p(x.liq)}</span>
          <span className={`mono ${(x.pnl ?? 0) >= 0 ? "up" : "dn"}`}>{f(x.pnl)} {x.pnlPct != null ? `(${f(x.pnlPct)}%)` : ""}</span>
          <span className="mono">{p(x.sl)} / {p(x.tp)}</span>
          <span className="tt-act">{[1, 0.5, 0.25].map((fr) => <button key={fr} type="button" className="chip" disabled={!canAct} onClick={() => setAsk({ kind: "close", symbol: x.symbol, side: x.side, size: x.size, frac: fr })}>{fr === 1 ? "Fechar" : `${fr * 100}%`}</button>)}</span>
        </div>)}</div> : <div className="tt-empty">Nenhuma posição de futuros aberta.</div>)}
      {snap && tab === "ord" && (ord.length ? <div className="tt-tbl" role="table">
        <div className="tt-tr tt-bhead" role="row"><span>Contrato</span><span>Lado</span><span>Tipo</span><span>Preço</span><span>Qtd</span><span>Executado</span><span>Criada</span><span /></div>
        {ord.map((o) => <div key={o.id} className="tt-tr" role="row"><button type="button" className="tt-sym" onClick={() => onSymbol(o.symbol)}><b>{o.symbol}</b></button>
          <span className={o.side === "buy" ? "up" : "dn"}>{o.side === "buy" ? "Compra" : "Venda"}{o.reduceOnly ? " · reduzir" : ""}</span><span>{o.type}</span><span className="mono">{p(o.price)}</span><span className="mono">{p(o.qty)}</span><span className="mono">{p(o.filled)}</span>
          <span className="mt">{new Date(o.createdAt).toLocaleString("pt-BR")}</span><span className="tt-act"><button type="button" className="chip" disabled={!canAct} onClick={() => setAsk({ kind: "cancel", symbol: o.symbol, id: o.id })}>Cancelar</button></span></div>)}</div>
        : <div className="tt-empty">Nenhuma ordem aberta.</div>)}
      {snap && tab === "hist" && (hist.length ? <div className="tt-tbl" role="table">
        <div className="tt-tr tt-bhead" role="row"><span>Contrato</span><span>Lado</span><span>Qtd</span><span>Entrada</span><span>Saída</span><span>P&L</span><span>Data</span><span /></div>
        {hist.slice(0, 50).map((c, i) => <div key={c.symbol + c.time + i} className="tt-tr" role="row"><b>{c.symbol}</b><span>{c.side === "long" ? "Long" : "Short"}</span><span className="mono">{p(c.qty)}</span><span className="mono">{p(c.entry)}</span><span className="mono">{p(c.exit)}</span>
          <span className={`mono ${c.pnl >= 0 ? "up" : "dn"}`}>{f(c.pnl)}</span><span className="mt">{new Date(c.time).toLocaleString("pt-BR")}</span><span /></div>)}</div>
        : <div className="tt-empty">Sem P&L fechado no período que a corretora devolve.</div>)}
      {snap && tab === "fills" && (fills.length ? <div className="tt-tbl" role="table">
        <div className="tt-tr tt-bhead" role="row"><span>Contrato</span><span>Lado</span><span>Preço</span><span>Qtd</span><span>Taxa</span><span>Data</span><span /><span /></div>
        {fills.slice(0, 50).map((t) => <div key={t.id} className="tt-tr" role="row"><b>{t.symbol}</b><span className={t.side === "buy" ? "up" : "dn"}>{t.side === "buy" ? "Compra" : "Venda"}</span><span className="mono">{p(t.price)}</span><span className="mono">{p(t.qty)}</span>
          <span className="mono">{t.fee != null ? `${p(t.fee)} ${t.feeAsset ?? ""}` : "—"}</span><span className="mt">{new Date(t.time).toLocaleString("pt-BR")}</span><span /><span /></div>)}</div>
        : <div className="tt-empty">Sem execuções recentes.</div>)}
      </>}
      {ask && <div className="tt-modal" role="dialog" aria-modal="true" aria-label="Confirmar">
        <div className="tt-mbox">{ask.kind === "close" ? (<><h3>Fechar {ask.frac === 1 ? "toda a" : `${ask.frac * 100}% da`} posição {ask.symbol}?</h3>
          <p className="mt">Envia uma ordem a <b>mercado</b> só de redução (reduceOnly) para ~{p(ask.size * ask.frac)} da posição {ask.side === "long" ? "Long" : "Short"} na sua {conn?.env === "testnet" ? "testnet" : "conta real"}. O preço final depende do livro no momento.</p></>)
          : (<><h3>Cancelar a ordem em {ask.symbol}?</h3><p className="mt">A ordem será cancelada na corretora. Se já houve execução parcial, a parte executada continua como posição.</p></>)}
          <div className="row"><button type="button" className="btn s" onClick={() => setAsk(null)} disabled={busy}>Voltar</button><button type="button" className="btn d" onClick={run} aria-busy={busy} disabled={busy}>{busy ? "Enviando…" : "Confirmar"}</button></div></div></div>}
    </section>
  );
}
