"use client";
import { useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { decimals, type Instrument, type Ticker } from "@/lib/futures/market";
import type { ConnLite } from "@/features/trading/types";
import type { Level } from "./Chart";
import { errMsg, newId } from "./msg";

const FEE = { bybit: { taker: 0.00055, maker: 0.0002 }, binance: { taker: 0.0005, maker: 0.0002 }, demo: { taker: 0.00055, maker: 0.0002 } };
const SLIP = 0.001; const MMR = 0.005;
const floorStep = (v: number, s: number) => (s > 0 ? Math.floor(v / s + 1e-9) * s : v);
const num = (s: string) => { const v = Number(s.replace(/\s/g, "").replace(",", ".")); return Number.isFinite(v) && v > 0 ? v : null; };
type Side = "long" | "short";
type Sent = { status: string; error: string | null; env?: string; avgPrice?: number | null };
export interface Prefill { side: Side; type: "market" | "limit"; price: number | null; stop: number; target: number | null; leverage: number; key: string }
export interface PosLite { side: Side; size: number }

/** Formulário de ordem no estilo do app da Bybit (margem · alavancagem, disponível, tipo, quantidade com troca de unidade, régua 0–100%,
 *  Valor/Custo/Liquidação, TP/SL, Somente reduzir, Long e Short). Diferença TRADEON: toda ordem de abertura sai com stop-loss
 *  (proteção obrigatória), a perda no stop é mostrada antes e checada contra o seu limite, e a IA pode preencher o formulário. */
export function OrderForm({ inst, ticker, conn, available, pickedPrice, onDraft, onSent, prefill, position, initialSide }: {
  inst: Instrument | null; ticker: Ticker | null; conn: ConnLite | null; available: number | null; pickedPrice: number | null;
  onDraft: (l: Level[]) => void; onSent: () => void; prefill?: Prefill | null; position?: PosLite | null; initialSide?: Side | null;
}) {
  const [type, setType] = useState<"market" | "limit">("market"); const [price, setPrice] = useState(""); const [qty, setQty] = useState("");
  const [unit, setUnit] = useState<"coin" | "usdt">("coin"); const [lev, setLev] = useState(5); const [sl, setSl] = useState(""); const [tp, setTp] = useState("");
  const [pct, setPct] = useState(0); const [reduce, setReduce] = useState(false); const [focus, setFocus] = useState<Side>(initialSide ?? "long");
  const [confirm, setConfirm] = useState<Side | null>(null); const [busy, setBusy] = useState(false); const [sent, setSent] = useState<Sent | null>(null); const [err, setErr] = useState<string | null>(null);
  const [marginInfo, setMarginInfo] = useState(false); const [aiTag, setAiTag] = useState(false);
  const cid = useRef(newId());
  const tick = inst?.tickSize ?? 0.01; const dp = decimals(tick); const qdp = decimals(inst?.qtyStep ?? 0.001);
  const maxLev = Math.max(1, Math.min(inst?.maxLeverage ?? 1, conn?.maxLeverage ?? inst?.maxLeverage ?? 1));
  useEffect(() => { if (inst) setLev((l) => Math.min(l, maxLev)); }, [maxLev, inst]);
  useEffect(() => { if (pickedPrice) { setType("limit"); setPrice(pickedPrice.toFixed(dp)); } }, [pickedPrice, dp]);
  useEffect(() => { setPrice(""); setQty(""); setSl(""); setTp(""); setPct(0); setSent(null); setErr(null); setReduce(false); setAiTag(false); }, [inst?.symbol]);
  useEffect(() => { if (initialSide) setFocus(initialSide); }, [initialSide]);
  useEffect(() => { if (!prefill) return; setFocus(prefill.side); setType(prefill.type); setPrice(prefill.price ? prefill.price.toFixed(dp) : ""); setSl(prefill.stop.toFixed(dp)); setTp(prefill.target ? prefill.target.toFixed(dp) : ""); setLev(Math.min(prefill.leverage, maxLev)); setReduce(false); setAiTag(true); }, [prefill, dp, maxLev]);

  const refFor = (side: Side) => (type === "market" ? (side === "long" ? ticker?.ask1 ?? ticker?.last : ticker?.bid1 ?? ticker?.last) ?? null : num(price));
  const ex = conn?.exchange ?? "bybit";
  const calcFor = (side: Side) => {
    const ref = refFor(side); if (!ref || !inst) return null; const q0 = num(qty);
    const q = q0 ? floorStep(unit === "coin" ? q0 : q0 / ref, inst.qtyStep) : 0; const notional = q * ref;
    const feeOpen = notional * FEE[ex][type === "market" ? "taker" : "maker"]; const margin = notional / lev; const long = side === "long";
    const liq = long ? ref * (1 - 1 / lev + MMR) : ref * (1 + 1 / lev - MMR); const slv = num(sl), tpv = num(tp);
    const loss = slv && q ? q * Math.abs(ref - slv) + notional * FEE[ex].taker * 2 + (type === "market" ? notional * SLIP : 0) : null;
    const gain = tpv && q ? q * Math.abs(tpv - ref) - notional * FEE[ex].taker * 2 : null;
    const slBad = slv !== null && (long ? slv >= ref : slv <= ref), tpBad = tpv !== null && (long ? tpv <= ref : tpv >= ref), slBeyondLiq = slv !== null && (long ? slv <= liq : slv >= liq);
    return { ref, q, notional, feeOpen, margin, liq, loss, gain, slBad, tpBad, slBeyondLiq, rr: loss && gain && loss > 0 ? gain / loss : null };
  };
  const c = { long: calcFor("long"), short: calcFor("short") }; const shown = c[focus];
  const block = !conn ? "Conecte uma corretora com permissão de futuros para enviar ordens." : !conn.canTrade ? "A chave conectada é só leitura." : !conn.tradingEnabled ? "O envio de ordens está desligado nesta conexão." : null;
  const why = (side: Side): string | null => {
    const k = c[side]; if (!k || !inst) return "Sem preço agora.";
    if (type === "limit" && !num(price)) return "Informe o preço.";
    if (!(k.q > 0)) return "Informe a quantidade."; if (k.q < inst.minQty) return `Mínimo: ${inst.minQty} ${inst.base}.`;
    if (reduce) { if (!position || position.size <= 0) return "Sem posição para reduzir."; if ((side === "long" ? "short" : "long") !== position.side) return `Reduzir só fecha a posição ${position.side === "long" ? "Long" : "Short"}.`; return null; }
    if (!num(sl)) return "Defina o stop-loss (obrigatório)."; if (k.slBad) return "Stop do lado errado."; if (k.tpBad) return "Alvo do lado errado."; if (k.slBeyondLiq) return "Stop além da liquidação.";
    if (conn && k.loss != null && k.loss > conn.maxRiskUsd * 1.02) return "Perda no stop passa do seu limite.";
    return null;
  };
  const wl = why("long"), ws = why("short");

  useEffect(() => {
    const l: Level[] = []; const slv = num(sl), tpv = num(tp), pv = type === "limit" ? num(price) : null;
    if (pv) l.push({ price: pv, kind: "draft-entry", label: "Entrada" }); if (slv && !reduce) l.push({ price: slv, kind: "draft-sl", label: "SL" }); if (tpv && !reduce) l.push({ price: tpv, kind: "draft-tp", label: "TP" });
    onDraft(l);
  }, [sl, tp, price, type, reduce, onDraft]);

  const setFromPct = (p: number) => { setPct(p); const ref = refFor(focus); if (!inst || !ref) return;
    if (reduce && position) { setQty((floorStep(position.size * p / 100, inst.qtyStep)).toFixed(qdp)); setUnit("coin"); return; }
    if (!available) return; const notional = available * lev * (p / 100) * 0.98;
    setQty(unit === "usdt" ? notional.toFixed(2) : floorStep(notional / ref, inst.qtyStep).toFixed(qdp)); };
  const swapUnit = () => { const ref = refFor(focus); const q0 = num(qty); setUnit((u) => (u === "coin" ? "usdt" : "coin")); if (q0 && ref && inst) setQty(unit === "coin" ? (q0 * ref).toFixed(2) : floorStep(q0 / ref, inst.qtyStep).toFixed(qdp)); };
  const slPct = (p: number) => { const ref = refFor(focus); if (ref) setSl((focus === "long" ? ref * (1 - p / 100) : ref * (1 + p / 100)).toFixed(dp)); };

  async function send(side: Side) {
    const k = c[side]; if (!conn || !inst || !k) return; setBusy(true); setErr(null);
    try {
      const r = reduce && position
        ? await fetch(`/api/broker/${conn.id}/positions`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ action: "close", symbol: inst.symbol, fraction: Math.min(1, k.q / position.size), clientId: cid.current, confirmed: true }) })
        : await fetch(`/api/broker/${conn.id}/orders`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ clientId: cid.current, symbol: inst.symbol, side, type,
            qty: Number(k.q.toFixed(qdp)), price: type === "limit" ? num(price) : null, stopLoss: num(sl), takeProfit: num(tp), leverage: lev, confirmed: true }) });
      const j = await r.json().catch(() => ({}));
      if (!r.ok) { setErr(errMsg(j.error)); if (j.error !== "unavailable") cid.current = newId(); return; }
      setSent(j); cid.current = newId(); setConfirm(null); onSent();
    } catch { setErr("Sem resposta do servidor. Confira em Ordens antes de reenviar."); }
    finally { setBusy(false); }
  }
  const f = (v: number | null | undefined, d = 2) => (v == null || !Number.isFinite(v) ? "—" : v.toLocaleString("pt-BR", { minimumFractionDigits: d, maximumFractionDigits: d }));
  const env = conn?.env === "testnet" ? "testnet" : "conta real";
  const levOpts = useMemo(() => Array.from({ length: maxLev }, (_, i) => i + 1).filter((x) => x <= 10 || x % 5 === 0 || x === maxLev), [maxLev]);
  const k = confirm ? c[confirm] : null;
  const overRisk = !reduce && !!conn && shown?.loss != null && shown.loss > conn.maxRiskUsd * 1.02;

  return (
    <section className="tt-form bx" aria-label="Nova ordem">
      <div className="bx-row2">
        <button type="button" className="bx-dd" onClick={() => setMarginInfo((v) => !v)} aria-expanded={marginInfo}>Margem<span aria-hidden>▾</span></button>
        <label className="bx-dd tt-lev"><span className="sr-only">Alavancagem</span><select value={lev} onChange={(e) => { setLev(+e.target.value); setPct(0); }} aria-label="Alavancagem">{levOpts.map((x) => <option key={x} value={x}>{x}x</option>)}</select></label>
      </div>
      {marginInfo && <p className="bx-info">Isolada ou cruzada segue a configuração da sua conta na {ex === "binance" ? "Binance" : "Bybit"}. Altere lá; aqui o risco é controlado pelo stop obrigatório e pelo seu limite por ordem.</p>}
      <div className="tt-kv bx-avail"><span>Disponível</span><b className="mono">{available != null ? `${f(available, 4)} USDT` : "—"}</b></div>
      <label className="bx-dd bx-type"><span className="sr-only">Tipo de ordem</span><select value={type} onChange={(e) => setType(e.target.value as "market" | "limit")} aria-label="Tipo de ordem"><option value="market">Mercado</option><option value="limit">Limite</option></select></label>
      {type === "limit" && <label className="bx-in"><input className="mono" inputMode="decimal" value={price} onChange={(e) => setPrice(e.target.value)} placeholder="Preço" aria-label="Preço" /><span>USDT</span></label>}
      <label className="bx-in"><input className="mono" inputMode="decimal" value={qty} onChange={(e) => { setQty(e.target.value); setPct(0); }} placeholder="Quantidade" aria-label="Quantidade" />
        <button type="button" className="bx-unit" onClick={swapUnit} aria-label={`Unidade: ${unit === "coin" ? inst?.base ?? "moeda" : "USDT"} (trocar)`}>{unit === "coin" ? inst?.base ?? "—" : "USDT"} ⇄</button></label>
      <div className="bx-slider"><input type="range" min={0} max={100} step={1} value={pct} onChange={(e) => setFromPct(+e.target.value)} aria-label="Percentual do disponível" disabled={!available && !reduce} style={{ ["--p" as string]: `${pct}%` }} />
        <div className="bx-dots" aria-hidden>{[0, 25, 50, 75, 100].map((d) => <button type="button" key={d} tabIndex={-1} className={pct >= d ? "on" : ""} onClick={() => setFromPct(d)} />)}</div>
        {pct > 0 && <span className="bx-pct mono">{pct}%</span>}</div>
      <dl className="bx-box tt-sum">
        <div><dt>Valor</dt><dd className="mono">{shown && shown.q ? `${f(shown.notional)} USDT` : "0 USDT"}</dd></div>
        <div><dt>Custo (margem)</dt><dd className="mono">{shown && shown.q ? `${f(shown.margin + shown.feeOpen)} USDT` : "0 USDT"}</dd></div>
        <div><dt>Liquidação (est.)</dt><dd className="mono">{shown && shown.q ? f(shown.liq, dp) : "—"}</dd></div>
        {!reduce && <div className="bx-risk"><dt>Perda no stop <i className="bx-tag">TRADEON</i></dt><dd className={`mono ${overRisk ? "dn" : ""}`}>{shown?.loss != null ? `${f(shown.loss)} USDT${shown.rr ? ` · R:R ${shown.rr.toFixed(2)}` : ""}` : "—"}</dd></div>}
      </dl>
      {overRisk && conn && <p className="note warn" role="alert">A perda no stop passa do seu limite por ordem ({f(conn.maxRiskUsd)} USDT). Reduza a quantidade ou aproxime o stop.</p>}
      {!reduce && <div className="tt-sltp bx-tpsl">
        <label className="bx-chk"><input type="checkbox" checked readOnly aria-describedby="tpsl-note" /> TP/SL <small id="tpsl-note">stop obrigatório no TRADEON</small>{aiTag && <i className="bx-tag ai">preenchido pela IA</i>}</label>
        <label className="bx-in sm"><input className="mono" inputMode="decimal" value={tp} onChange={(e) => setTp(e.target.value)} placeholder="Take profit (opcional)" aria-label="Take profit" aria-invalid={!!shown?.tpBad} /></label>
        <label className="bx-in sm"><input className="mono" inputMode="decimal" value={sl} onChange={(e) => setSl(e.target.value)} placeholder="Stop loss" aria-label="Stop loss" aria-invalid={!!shown && (shown.slBad || shown.slBeyondLiq)} /></label>
        <div className="tt-pct">{[0.5, 1, 2, 3].map((p) => <button type="button" key={p} className="chip" onClick={() => slPct(p)}>SL {p}%</button>)}</div>
      </div>}
      <label className="bx-chk"><input type="checkbox" checked={reduce} onChange={(e) => { setReduce(e.target.checked); setPct(0); setQty(""); }} disabled={!position} /> Somente reduzir{!position && <small>sem posição</small>}</label>
      {block && <p className="note">{block} <a href="/corretora">Minha corretora</a></p>}
      <button type="button" className="btn tt-go tt-long" disabled={!!block || !!wl} onFocus={() => setFocus("long")} onMouseEnter={() => setFocus("long")} onClick={() => { setFocus("long"); setConfirm("long"); }} title={wl ?? undefined}>{reduce ? "Comprar (reduzir)" : "Long"}</button>
      <button type="button" className="btn tt-go tt-short" disabled={!!block || !!ws} onFocus={() => setFocus("short")} onMouseEnter={() => setFocus("short")} onClick={() => { setFocus("short"); setConfirm("short"); }} title={ws ?? undefined}>{reduce ? "Vender (reduzir)" : "Short"}</button>
      {!block && wl && ws && <p className="mt tt-hint">{wl === ws ? wl : `Long: ${wl} · Short: ${ws}`}</p>}
      {sent && <p className={`note ${sent.status === "rejected" ? "warn" : ""}`} role="status">{sent.status === "rejected" ? `Recusada pela corretora: ${sent.error ?? ""}` : sent.status === "unknown" ? "Sem confirmação da corretora — confira em Ordens antes de reenviar." : sent.status === "filled" ? `Executada pela corretora${sent.avgPrice ? ` a ${f(sent.avgPrice, dp)}` : ""}.` : "Ordem aceita pela corretora."}</p>}
      {confirm && k && inst && typeof document !== "undefined" && createPortal(
        <div className="tt-modal" role="dialog" aria-modal="true" aria-label="Confirmar ordem">
          <div className="tt-mbox">
            <h3>{reduce ? `Reduzir posição ${inst.symbol}` : `Confirmar ${confirm === "long" ? "LONG" : "SHORT"} ${inst.symbol}`}</h3>
            <p className="mt">Esta ordem vai para a sua <b>{env}</b> na {ex === "binance" ? "Binance" : "Bybit"}. Confira antes de enviar.</p>
            <dl className="tt-sum">
              <div><dt>Tipo</dt><dd>{reduce ? "Mercado · somente reduzir" : type === "market" ? "Mercado" : `Limite a ${price}`}</dd></div>
              <div><dt>Quantidade</dt><dd className="mono">{k.q.toFixed(qdp)} {inst.base}</dd></div>
              {!reduce && <><div><dt>Valor · Alavancagem</dt><dd className="mono">{f(k.notional)} USDT · {lev}x</dd></div>
                <div><dt>Stop-loss</dt><dd className="mono dn">{sl}</dd></div><div><dt>Take-profit</dt><dd className="mono up">{tp || "—"}</dd></div>
                <div><dt>Perda estimada no stop</dt><dd className="mono">{f(k.loss)} USDT</dd></div></>}
            </dl>
            {err && <p className="note warn" role="alert">{err}</p>}
            <div className="row"><button type="button" className="btn s" onClick={() => { setConfirm(null); setErr(null); }} disabled={busy}>Cancelar</button>
              <button type="button" className={`btn ${confirm === "long" ? "tt-long" : "tt-short"}`} onClick={() => send(confirm)} aria-busy={busy} disabled={busy}>{busy ? "Enviando…" : `Enviar ${confirm === "long" ? "Long" : "Short"}`}</button></div>
          </div>
        </div>, document.body)}
    </section>
  );
}
