"use client";
import { Coin } from "@/components/ui/Coin";
import { secureFetch } from "@/features/security/secureFetch";
import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import type { AccountSnapshot, Position } from "@/lib/broker/types";
import type { ConnLite } from "@/features/trading/types";
import { Icon } from "@/components/ui/Icon";
import { errMsg, newId } from "./msg";

type Tab = "pos" | "ord" | "hist" | "fills" | "tools" | "olog";
type Sheet = { kind: "tpsl" | "trail" | "close" | "lev" | "margin"; p: Position } | { kind: "cancel"; symbol: string; id: string } | null;
const f = (v: number | null | undefined, d = 2) => (v == null || !Number.isFinite(v) ? "—" : v.toLocaleString("pt-BR", { minimumFractionDigits: d, maximumFractionDigits: d }));
const px = (v: number | null | undefined) => (v == null || !Number.isFinite(v) ? "--" : v.toLocaleString("pt-BR", { maximumFractionDigits: v >= 1000 ? 2 : v >= 1 ? 4 : 8 }));
const q = (v: number | null | undefined) => (v == null ? "—" : v.toLocaleString("pt-BR", { maximumFractionDigits: 8 }));
const sgn = (v: number) => (v > 0 ? "+" : "");
const num = (s: string) => { const n = Number(s.replace(",", ".")); return s.trim() && Number.isFinite(n) && n > 0 ? n : null; };

/** Conta no terminal, igual ao app da Bybit: abas Ordens / Posições / Ferramentas, cartão de posição com P&L, margem, liquidação,
 *  TP/SL da posição inteira e botões Definir TP/SL · Trailing stop · Fechar. Tudo vem da corretora (ou da conta demo); toda ação pede confirmação. */
export function AccountPanel({ conn, snap, loading, error, onRefresh, onSymbol, onAi, admin, symbol }: { conn: ConnLite | null; snap: AccountSnapshot | null; loading: boolean; error: string | null; onRefresh: () => void; onSymbol: (s: string) => void; onAi?: () => void; admin?: boolean; symbol?: string }) {
  const [tab, setTab] = useState<Tab>("pos"); const [all, setAll] = useState(true); const [sheet, setSheet] = useState<Sheet>(null);
  const [msg, setMsg] = useState<{ ok: boolean; t: string } | null>(null);
  const fut = (m: string) => m !== "Spot"; const pick = <T extends { symbol: string }>(xs: T[]) => (all || !symbol ? xs : xs.filter((x) => x.symbol === symbol));
  const pos = pick(snap?.positions.filter((p) => fut(p.market)) ?? []); const ord = pick(snap?.openOrders.filter((o) => fut(o.market)) ?? []);
  const hist = pick(snap?.closedPnl.filter((c) => fut(c.market)) ?? []); const fills = pick(snap?.trades.filter((t) => fut(t.market)) ?? []);
  const canAct = !!conn && conn.canTrade && conn.tradingEnabled;
  const totalPnl = pos.reduce((s, p) => s + (p.pnl ?? 0), 0);
  const done = (m: { ok: boolean; t: string }) => { setMsg(m); setSheet(null); setTimeout(onRefresh, 700); };
  const tabs: [Tab, string, number | null][] = [["ord", "Ordens", ord.length], ["pos", "Posições", pos.length], ["tools", "Ferramentas", null], ["olog", "Histórico de ordens", null], ["hist", "P&L fechado", null], ["fills", "Execuções", null]];
  return (
    <section className="tt-acc bxa" aria-label="Conta na corretora">
      <div className="bxa-tabs" role="tablist">{tabs.map(([k, l, n]) => <button key={k} role="tab" type="button" aria-selected={tab === k} onClick={() => setTab(k)}>{l}{snap && n !== null ? `(${n})` : ""}</button>)}
        <button type="button" className="bxa-ref" onClick={onRefresh} disabled={loading || !conn} aria-busy={loading} aria-label={loading ? "Atualizando" : "Atualizar"} title={snap ? `Atualizado ${new Date(snap.fetchedAt).toLocaleTimeString("pt-BR")}` : undefined}>⟳</button></div>
      {tab !== "tools" && conn && <div className="bxa-bar"><label className="bxa-all"><input type="checkbox" checked={all} onChange={(e) => setAll(e.target.checked)} /> Todos os mercados</label>
        {tab === "pos" && pos.length > 1 && <span className="mt">P&L total <b className={`mono ${totalPnl >= 0 ? "up" : "dn"}`}>{sgn(totalPnl)}{f(totalPnl)}</b></span>}
        {snap && <span className="mt bxa-upd">{loading ? "Atualizando…" : `Atualizado ${new Date(snap.fetchedAt).toLocaleTimeString("pt-BR")}`}</span>}</div>}
      {tab === "tools" && <div className="tt-tools" data-testid="tt-tools">
        <button type="button" className="tt-tool" onClick={onAi}><b>IA TRADEON</b><span>Analisa este contrato e preenche o formulário com entrada, stop e alvo.</span></button>
        <a className="tt-tool" href="/robos"><b>Robôs de trade</b><span>Grid, DCA e Combo rodando 24h na sua conta.</span></a>
        <a className="tt-tool" href="/oportunidades"><b>Oportunidades IA</b><span>A IA procura o melhor trade entre todos os contratos.</span></a>
        <a className="tt-tool" href="/ia-24h"><b>IA 24h</b><span>Analisa o mercado sozinha e registra cada operação.</span></a>
        {admin && <a className="tt-tool" href="/bot"><b>Bot simulado</b><span>Estratégias validadas operando em simulação 24h.</span></a>}
      </div>}
      {tab !== "tools" && <>
      {!conn && <div className="tt-empty">Conecte sua corretora em <a href="/corretora">Ativos</a> (ou use a conta demo) para ver posições e ordens aqui.</div>}
      {conn && error && <p className="note warn" role="alert">{errMsg(error)}</p>}
      {conn && !snap && !error && <div className="tt-empty">Carregando sua conta…</div>}
      {msg && <p className={`note ${msg.ok ? "" : "warn"}`} role="status">{msg.t}</p>}
      {snap && tab === "pos" && (pos.length ? <div className="bxp-list">{pos.map((x) => {
        const lev = x.leverage ?? 1; const value = x.value ?? (x.mark ?? x.entry) * x.size; const margin = x.margin ?? (x.entry * x.size) / lev; const iso = x.marginMode === "isolated"; const pnl = x.pnl ?? 0; const pct = margin ? (pnl / margin) * 100 : 0;
        return (<article key={x.symbol + x.side} className="bxp" data-testid="pos-card">
          <header><button type="button" className="bxp-sym" onClick={() => onSymbol(x.symbol)}><Coin symbol={x.symbol} size={26} />{x.symbol}</button>
            <div className="bxp-pnl"><span className="mt">P&L não realizado (USDT)</span><b className={`mono ${pnl >= 0 ? "up" : "dn"}`} data-testid="pos-pnl">{sgn(pnl)}{f(pnl)}({sgn(pct)}{f(pct)}%)</b></div></header>
          <div className="bxp-side"><span className={x.side === "long" ? "up" : "dn"}>{x.side === "long" ? "Long" : "Short"}</span><i />
            <button type="button" className="bxp-lev" disabled={!canAct} onClick={() => setSheet({ kind: "lev", p: x })} data-testid="pos-lev" aria-label={`Alavancagem ${lev}x — alterar`}>{x.marginMode === "isolated" ? "Isolada" : x.marginMode === "cross" ? "Cruzada" : "Margem"} {lev}x <span aria-hidden>✎</span></button></div>
          <dl className="bxp-grid">
            <div><dt>Quantidade ({x.symbol.replace(/USDT$/, "")})</dt><dd className="mono">{q(x.size)}</dd></div>
            <div><dt>Valor (USDT)</dt><dd className="mono">{f(value)}</dd></div>
            <div className="r"><dt>Margem (USDT)</dt><dd className="mono">{f(margin, 4)}{iso && canAct && conn?.exchange !== "demo" && <button type="button" className="bxp-plus" onClick={() => setSheet({ kind: "margin", p: x })} aria-label="Adicionar ou retirar margem" data-testid="pos-margin">⊕</button>}</dd></div>
            <div><dt>Preço de entrada</dt><dd className="mono">{px(x.entry)}</dd></div>
            <div><dt>Preço de marcação</dt><dd className="mono">{px(x.mark)}</dd></div>
            <div className="r"><dt>Liq. estimada</dt><dd className="mono liq">{px(x.liq)}</dd></div>
          </dl>
          <button type="button" className="bxp-tpsl" onClick={() => canAct && setSheet({ kind: "tpsl", p: x })} disabled={!canAct} data-testid="pos-tpsl-row">
            <span className="mt">TP/SL</span><span>Posição inteira: <b className="up">{px(x.tp)}</b>/<b className="dn">{px(x.sl)}</b>{x.trail ? <> · Trailing <b>{px(x.trail)}</b></> : null}</span><span aria-hidden>›</span></button>
          <div className="bxp-btns">
            <button type="button" disabled={!canAct} onClick={() => setSheet({ kind: "tpsl", p: x })} data-testid="pos-set-tpsl">Definir TP/SL</button>
            <button type="button" disabled={!canAct} onClick={() => setSheet({ kind: "trail", p: x })} data-testid="pos-trailing">Trailing stop</button>
            <button type="button" disabled={!canAct} onClick={() => setSheet({ kind: "close", p: x })} data-testid="pos-close">Fechar</button>
          </div>
        </article>); })}</div> : <div className="tt-empty">Nenhuma posição de futuros aberta.</div>)}
      {snap && tab === "ord" && (ord.length ? <div className="bxp-list">{ord.map((o) => (
        <article key={o.id} className="bxp bxo" data-testid="ord-card">
          <header><button type="button" className="bxp-sym" onClick={() => onSymbol(o.symbol)}><Coin symbol={o.symbol} size={26} />{o.symbol}</button><span className="mt">{new Date(o.createdAt).toLocaleString("pt-BR", { day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit", second: "2-digit" })}</span></header>
          <div className="bxp-side"><span className={o.side === "buy" ? "up" : "dn"}>{o.reduceOnly ? (o.side === "buy" ? "Fechar Short" : "Fechar Long") : o.side === "buy" ? "Abrir Long" : "Abrir Short"}</span><i /> <span>{o.type === "Limit" || o.type === "LIMIT" || o.type === "limit" ? "Limite" : o.type}</span></div>
          <dl className="bxp-grid"><div><dt>Qtd / Executado</dt><dd className="mono">{q(o.qty)} / {q(o.filled)}</dd></div><div><dt>Preço</dt><dd className="mono">{px(o.price)}</dd></div><div className="r"><dt>Somente reduzir</dt><dd>{o.reduceOnly ? "Sim" : "Não"}</dd></div></dl>
          <div className="bxp-btns one"><button type="button" disabled={!canAct} onClick={() => setSheet({ kind: "cancel", symbol: o.symbol, id: o.id })}>Cancelar</button></div>
        </article>))}</div> : <div className="tt-empty">Nenhuma ordem aberta.</div>)}
      {tab === "olog" && conn && <OrderLog symbol={all ? null : symbol ?? null} />}
      {snap && tab === "hist" && (hist.length ? <div className="bxp-list">{hist.slice(0, 50).map((c, i) => (
        <article key={c.symbol + c.time + i} className="bxp bxo"><header><b className="bxp-sym"><Coin symbol={c.symbol} size={22} />{c.symbol}</b><b className={`mono ${c.pnl >= 0 ? "up" : "dn"}`}>{sgn(c.pnl)}{f(c.pnl)} USDT</b></header>
          <div className="bxp-side"><span className={c.side === "long" ? "up" : "dn"}>Fechou {c.side === "long" ? "Long" : "Short"}</span></div>
          <dl className="bxp-grid"><div><dt>Qtd</dt><dd className="mono">{q(c.qty)}</dd></div><div><dt>Entrada → Saída</dt><dd className="mono">{px(c.entry)} → {px(c.exit)}</dd></div><div className="r"><dt>Quando</dt><dd>{new Date(c.time).toLocaleString("pt-BR", { day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" })}</dd></div></dl></article>))}</div>
        : <div className="tt-empty">Sem P&L fechado no período que a corretora devolve.</div>)}
      {snap && tab === "fills" && (fills.length ? <div className="bxp-list">{fills.slice(0, 50).map((t) => (
        <article key={t.id} className="bxp bxo"><header><b className="bxp-sym"><Coin symbol={t.symbol} size={22} />{t.symbol}</b><span className="mt">{new Date(t.time).toLocaleString("pt-BR", { day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit", second: "2-digit" })}</span></header>
          <dl className="bxp-grid"><div><dt>Lado</dt><dd className={t.side === "buy" ? "up" : "dn"}>{t.side === "buy" ? "Compra" : "Venda"}</dd></div><div><dt>Preço · Qtd</dt><dd className="mono">{px(t.price)} · {q(t.qty)}</dd></div><div className="r"><dt>Taxa</dt><dd className="mono">{t.fee != null ? `${q(t.fee)} ${t.feeAsset ?? ""}` : "—"}</dd></div></dl></article>))}</div>
        : <div className="tt-empty">Sem execuções recentes.</div>)}
      </>}
      {sheet && conn && typeof document !== "undefined" && createPortal(<PosSheet sheet={sheet} conn={conn} onClose={() => setSheet(null)} onDone={done} />, document.body)}
    </section>
  );
}

/* --------------------------------------------- folhas: TP/SL, trailing, fechar, cancelar */
function PosSheet({ sheet, conn, onClose, onDone }: { sheet: NonNullable<Sheet>; conn: ConnLite; onClose: () => void; onDone: (m: { ok: boolean; t: string }) => void }) {
  const [busy, setBusy] = useState(false); const [err, setErr] = useState<string | null>(null);
  const p = "p" in sheet ? sheet.p : null; const L = p?.side === "long"; const ref = p ? p.mark ?? p.entry : 0;
  const [tp, setTp] = useState(p?.tp ? String(p.tp) : ""); const [sl, setSl] = useState(p?.sl ? String(p.sl) : "");
  const [dist, setDist] = useState(p?.trail ? String(p.trail) : ""); const [act, setAct] = useState("");
  const [ctype, setCtype] = useState<"market" | "limit">("market"); const [cprice, setCprice] = useState(p?.mark ? String(p.mark) : ""); const [frac, setFrac] = useState(100);
  useEffect(() => { const k = (e: KeyboardEvent) => { if (e.key === "Escape") onClose(); }; window.addEventListener("keydown", k); return () => window.removeEventListener("keydown", k); }, [onClose]);
  const pnlAt = (price: number | null) => (p && price ? p.size * (price - p.entry) * (L ? 1 : -1) : null);
  const roiPct = (price: number | null) => { const v = pnlAt(price); const m = p ? (p.entry * p.size) / (p.leverage ?? 1) : 0; return v != null && m ? (v / m) * 100 : null; };
  const atRoi = (r: number, kind: "tp" | "sl") => { if (!p) return ""; const m = p.entry / (p.leverage ?? 1); const move = (m * r) / 100; const v = kind === "tp" ? (L ? p.entry + move : p.entry - move) : (L ? p.entry - move : p.entry + move); return String(+v.toPrecision(8)); };
  async function post(body: object, okText: string) {
    setBusy(true); setErr(null);
    try {
      const r = await secureFetch(`/api/broker/${conn.id}/${"id" in sheet ? "open-orders" : "positions"}`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) });
      const j = await r.json().catch(() => ({}));
      if (!r.ok) { setErr(j.message ?? errMsg(j.error)); return; }
      if (j.status === "rejected") { setErr(`Recusado pela corretora: ${j.error ?? ""}`); return; }
      onDone({ ok: true, t: j.status === "unknown" ? "Sem confirmação da corretora — confira a posição antes de repetir." : okText });
    } catch { setErr("Sem resposta do servidor. Atualize antes de repetir."); } finally { setBusy(false); }
  }
  const where = conn.exchange === "demo" ? "conta demo" : conn.env === "testnet" ? "testnet" : "conta real";
  const title = sheet.kind === "tpsl" ? "Definir TP/SL" : sheet.kind === "trail" ? "Trailing stop" : sheet.kind === "close" ? "Fechar posição" : sheet.kind === "lev" ? "Alavancagem" : sheet.kind === "margin" ? "Margem da posição" : "Cancelar ordem";
  const [lev, setLev] = useState(String(p?.leverage ?? 1)); const [mAmt, setMAmt] = useState(""); const [mDir, setMDir] = useState<"add" | "remove">("add");
  const [scope, setScope] = useState<"full" | "partial">("full"); const [pfrac, setPfrac] = useState(50);
  const levN = Math.round(Number(lev)); const newLiq = p && levN >= 1 ? (L ? p.entry * (1 - 1 / levN + 0.005) : p.entry * (1 + 1 / levN - 0.005)) : null;
  return (<div className="modal-bg tbs-bg" onClick={(e) => { if (e.target === e.currentTarget) onClose(); }}>
    <div className="tbs bxs" role="dialog" aria-modal="true" aria-label={title} data-testid="pos-sheet">
      <header><h2>{title}{p ? <small> · {p.symbol} <span className={L ? "up" : "dn"}>{L ? "Long" : "Short"} {p.leverage ?? 1}x</span></small> : null}</h2><button className="ic" aria-label="Fechar" onClick={onClose}><Icon name="close" size={18} /></button></header>
      {p && <div className="bxs-info"><span>Entrada <b className="mono">{px(p.entry)}</b></span><span>Marcação <b className="mono">{px(p.mark)}</b></span><span>Liq. <b className="mono liq">{px(p.liq)}</b></span></div>}
      {sheet.kind === "tpsl" && p && (<>
        <div className="seg" role="group" aria-label="Alcance do TP/SL">{(["full", "partial"] as const).map((k) => <button key={k} type="button" className={scope === k ? "on" : ""} onClick={() => setScope(k)} data-testid={`tpsl-${k}`}>{k === "full" ? "Posição inteira" : "Parcial"}</button>)}</div>
        {scope === "partial" && <div className="bxs-chips">{[25, 50, 75].map((r) => <button key={r} type="button" className={`chip${pfrac === r ? " on" : ""}`} aria-pressed={pfrac === r} onClick={() => setPfrac(r)}>{r}% da posição</button>)}</div>}
        <label className="field"><span>Take profit (gatilho: preço de marcação)</span><input inputMode="decimal" value={tp} onChange={(e) => setTp(e.target.value)} placeholder="Sem alvo" aria-label="Take profit da posição" /></label>
        <div className="bxs-chips">{[25, 50, 100, 200].map((r) => <button key={r} type="button" className="chip" onClick={() => setTp(atRoi(r, "tp"))}>+{r}%</button>)}{tp && <button type="button" className="chip" onClick={() => setTp("")}>Remover</button>}</div>
        {num(tp) && <p className="mt bxs-est">No alvo: <b className="up mono">{sgn(pnlAt(num(tp)) ?? 0)}{f(pnlAt(num(tp)))} USDT ({f(roiPct(num(tp)))}%)</b></p>}
        <label className="field"><span>Stop loss (gatilho: preço de marcação)</span><input inputMode="decimal" value={sl} onChange={(e) => setSl(e.target.value)} placeholder="Sem stop" aria-label="Stop loss da posição" /></label>
        <div className="bxs-chips">{[10, 25, 50, 75].map((r) => <button key={r} type="button" className="chip" onClick={() => setSl(atRoi(r, "sl"))}>-{r}%</button>)}{sl && <button type="button" className="chip" onClick={() => setSl("")}>Remover</button>}</div>
        {num(sl) && <p className="mt bxs-est">No stop: <b className="dn mono">{f(pnlAt(num(sl)))} USDT ({f(roiPct(num(sl)))}%)</b></p>}
        <p className="mt bxs-note">Vale para a posição inteira e fecha a mercado quando o gatilho for atingido. Deixe em branco para remover.</p>
        {err && <p className="note warn" role="alert">{err}</p>}
        <button className="btn bxs-go" disabled={busy || (scope === "partial" && !num(tp) && !num(sl))} onClick={() => scope === "full" ? post({ action: "tpsl", symbol: p.symbol, tp: num(tp), sl: num(sl), confirmed: true }, "TP/SL da posição atualizado.")
          : post({ action: "partial", symbol: p.symbol, tp: num(tp), sl: num(sl), fraction: pfrac / 100, clientId: newId(), confirmed: true }, `TP/SL parcial (${pfrac}%) colocado como ordem condicional.`)} data-testid="sheet-confirm">{busy ? "Enviando…" : "Confirmar"}</button></>)}
      {sheet.kind === "lev" && p && (<>
        <label className="field"><span>Nova alavancagem (máx. {conn.maxLeverage}x)</span><select value={lev} onChange={(e) => setLev(e.target.value)} aria-label="Nova alavancagem">{Array.from({ length: conn.maxLeverage }, (_, i) => i + 1).map((v) => <option key={v} value={v}>{v}x</option>)}</select></label>
        <div className="bxs-chips">{[1, 2, 3, 5, 10, 20].filter((v) => v <= conn.maxLeverage).map((v) => <button key={v} type="button" className={`chip${levN === v ? " on" : ""}`} onClick={() => setLev(String(v))}>{v}x</button>)}</div>
        <p className="mt bxs-est">Margem da posição: <b className="mono">{f((p.entry * p.size) / Math.max(1, levN))} USDT</b> · Liquidação aprox.: <b className="mono liq">{px(newLiq)}</b></p>
        <p className="mt bxs-note">Mais alavancagem usa menos margem, mas deixa a liquidação mais perto. Vale para este contrato.</p>
        {err && <p className="note warn" role="alert">{err}</p>}
        <button className="btn bxs-go" disabled={busy || levN === (p.leverage ?? 1)} onClick={() => post({ action: "leverage", symbol: p.symbol, leverage: levN, confirmed: true }, `Alavancagem alterada para ${levN}x.`)} data-testid="sheet-confirm">{busy ? "Enviando…" : "Confirmar"}</button></>)}
      {sheet.kind === "margin" && p && (<>
        <div className="seg">{(["add", "remove"] as const).map((k) => <button key={k} type="button" className={mDir === k ? "on" : ""} onClick={() => setMDir(k)}>{k === "add" ? "Adicionar" : "Retirar"}</button>)}</div>
        <label className="field"><span>Valor (USDT)</span><input inputMode="decimal" value={mAmt} onChange={(e) => setMAmt(e.target.value)} aria-label="Valor da margem" /></label>
        <p className="mt bxs-note">{mDir === "add" ? "Adicionar margem afasta a liquidação." : "Retirar margem aproxima a liquidação."} Só para posição em margem isolada.</p>
        {err && <p className="note warn" role="alert">{err}</p>}
        <button className="btn bxs-go" disabled={busy || !num(mAmt)} onClick={() => post({ action: "margin", symbol: p.symbol, amount: (mDir === "add" ? 1 : -1) * (num(mAmt) ?? 0), confirmed: true }, mDir === "add" ? "Margem adicionada." : "Margem retirada.")} data-testid="sheet-confirm">{busy ? "Enviando…" : "Confirmar"}</button></>)}
      {sheet.kind === "trail" && p && (<>
        <label className="field"><span>Distância do trailing (em preço, USDT)</span><input inputMode="decimal" value={dist} onChange={(e) => setDist(e.target.value)} placeholder="Ex.: 500" aria-label="Distância do trailing" /></label>
        <div className="bxs-chips">{[0.5, 1, 2, 3].map((r) => <button key={r} type="button" className="chip" onClick={() => setDist(String(+(ref * r / 100).toPrecision(6)))}>{r}%</button>)}{dist && <button type="button" className="chip" onClick={() => setDist("")}>Remover</button>}</div>
        <label className="field"><span>Preço de ativação (opcional)</span><input inputMode="decimal" value={act} onChange={(e) => setAct(e.target.value)} placeholder={L ? "Acima do preço atual" : "Abaixo do preço atual"} aria-label="Preço de ativação" /></label>
        <p className="mt bxs-note">O stop acompanha o preço a {num(dist) ? <b className="mono">{px(num(dist))}</b> : "uma distância fixa"} do melhor preço {L ? "alcançado (máxima)" : "alcançado (mínima)"} e fecha a posição inteira quando o preço volta essa distância.{conn.exchange === "binance" ? " Na Binance a distância vira % de retorno (0,1–10%)." : ""}</p>
        {err && <p className="note warn" role="alert">{err}</p>}
        <button className="btn bxs-go" disabled={busy} onClick={() => post({ action: "trailing", symbol: p.symbol, distance: num(dist), activation: num(act), confirmed: true }, num(dist) ? "Trailing stop definido." : "Trailing stop removido.")} data-testid="sheet-confirm">{busy ? "Enviando…" : "Confirmar"}</button></>)}
      {sheet.kind === "close" && p && (<>
        <div className="seg">{(["market", "limit"] as const).map((t) => <button key={t} type="button" className={ctype === t ? "on" : ""} onClick={() => setCtype(t)}>{t === "market" ? "Mercado" : "Limite"}</button>)}</div>
        {ctype === "limit" && <label className="field"><span>Preço (USDT)</span><input inputMode="decimal" value={cprice} onChange={(e) => setCprice(e.target.value)} aria-label="Preço de fechamento" /></label>}
        <div className="bxs-chips">{[25, 50, 75, 100].map((r) => <button key={r} type="button" className={`chip${frac === r ? " on" : ""}`} aria-pressed={frac === r} onClick={() => setFrac(r)}>{r}%</button>)}</div>
        <p className="mt bxs-est">Fechar <b className="mono">{q(p.size * frac / 100)}</b> {p.symbol.replace(/USDT$/, "")} ({frac}%) {ctype === "market" ? "a mercado" : `a ${num(cprice) ? px(num(cprice)) : "—"}`} · P&L estimado <b className={`mono ${(pnlAt(ctype === "market" ? ref : num(cprice)) ?? 0) >= 0 ? "up" : "dn"}`}>{f((pnlAt(ctype === "market" ? ref : num(cprice)) ?? 0) * frac / 100)} USDT</b></p>
        <p className="mt bxs-note">Ordem só de redução (reduceOnly) na sua {where}: nunca abre nem aumenta posição.</p>
        {err && <p className="note warn" role="alert">{err}</p>}
        <button className="btn d bxs-go" disabled={busy || (ctype === "limit" && !num(cprice))} onClick={() => post({ action: "close", symbol: p.symbol, fraction: frac / 100, clientId: newId(), price: ctype === "limit" ? num(cprice) : null, confirmed: true }, ctype === "market" ? "Fechamento enviado e aceito pela corretora." : "Ordem de fechamento a limite colocada.")} data-testid="sheet-confirm">{busy ? "Enviando…" : `Fechar ${frac}% ${ctype === "market" ? "a mercado" : "a limite"}`}</button></>)}
      {sheet.kind === "cancel" && (<><p className="mt">Cancelar a ordem em <b>{sheet.symbol}</b>? Se já houve execução parcial, a parte executada continua como posição.</p>
        {err && <p className="note warn" role="alert">{err}</p>}
        <button className="btn d bxs-go" disabled={busy} onClick={() => post({ action: "cancel", symbol: sheet.symbol, orderId: sheet.id }, "Ordem cancelada.")} data-testid="sheet-confirm">{busy ? "Enviando…" : "Cancelar ordem"}</button></>)}
    </div></div>);
}

/** Histórico de ordens enviadas pelo TRADEON (site, IA, Radar), com filtros por status e período. */
interface OrderRow { id: string; symbol: string; side: "long" | "short"; order_type: string; qty: number; price: number | null; stop_loss: number | null; take_profit: number | null; leverage: number; status: string; error: string | null; created_at: string; source: string; exchange: string; env: string }
const ST: Record<string, string> = { filled: "Executada", accepted: "Aceita", partially_filled: "Parcial", rejected: "Recusada", cancelled: "Cancelada", unknown: "Sem confirmação", pending: "Enviando" };
function OrderLog({ symbol }: { symbol: string | null }) {
  const [rows, setRows] = useState<OrderRow[] | null>(null); const [st, setSt] = useState("all"); const [days, setDays] = useState(7);
  useEffect(() => { void fetch("/api/broker/orders", { cache: "no-store" }).then(async (r) => setRows(r.ok ? (await r.json()).orders : [])).catch(() => setRows([])); }, []);
  if (!rows) return <div className="tt-empty">Carregando histórico…</div>;
  const since = Date.now() - days * 864e5;
  const list = rows.filter((o) => (!symbol || o.symbol === symbol) && Date.parse(o.created_at) >= since && (st === "all" || (st === "filled" ? ["filled", "partially_filled"].includes(o.status) : st === "open" ? o.status === "accepted" : ["rejected", "cancelled", "unknown"].includes(o.status))));
  return (<div data-testid="order-log">
    <div className="bxa-bar"><div className="bxs-chips">{[["all", "Todas"], ["filled", "Executadas"], ["open", "Abertas"], ["fail", "Canceladas/recusadas"]].map(([k, l]) => <button key={k} type="button" className={`chip${st === k ? " on" : ""}`} aria-pressed={st === k} onClick={() => setSt(k)}>{l}</button>)}</div>
      <select aria-label="Período" value={days} onChange={(e) => setDays(+e.target.value)}><option value={1}>24 horas</option><option value={7}>7 dias</option><option value={30}>30 dias</option><option value={365}>1 ano</option></select></div>
    {list.length === 0 ? <div className="tt-empty">Nenhuma ordem neste filtro.</div> : <div className="bxp-list">{list.map((o) => (
      <article key={o.id} className="bxp bxo" data-testid="olog-row"><header><b>{o.symbol}</b><span className={`bd ${o.status === "filled" ? "up" : ["rejected", "unknown"].includes(o.status) ? "r" : ""}`}>{ST[o.status] ?? o.status}</span></header>
        <div className="bxp-side"><span className={o.side === "long" ? "up" : "dn"}>{o.side === "long" ? "Long" : "Short"}</span><i /> <span>{o.order_type === "limit" ? `Limite ${px(o.price)}` : o.order_type === "conditional" ? `Condicional ${px(o.price)}` : "Mercado"} · {o.leverage}x</span><i /> <span className="mt">{o.exchange === "demo" ? "Demo" : o.env === "testnet" ? "Testnet" : "Real"} · {o.source === "radar" ? "Radar" : "Site"}</span></div>
        <dl className="bxp-grid"><div><dt>Qtd</dt><dd className="mono">{q(o.qty)}</dd></div><div><dt>Stop / Alvo</dt><dd className="mono">{px(o.stop_loss)} / {px(o.take_profit)}</dd></div><div className="r"><dt>Quando</dt><dd>{new Date(o.created_at).toLocaleString("pt-BR", { day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" })}</dd></div></dl>
        {o.error && o.status !== "filled" && <p className="mt" style={{ margin: 0, fontSize: 12 }}>{o.error}</p>}</article>))}</div>}
  </div>);
}
