"use client";
import { useEffect, useMemo, useRef, useState } from "react";
import { decimals, type Instrument, type Ticker } from "@/lib/futures/market";
import type { ConnLite } from "@/features/trading/types";
import type { Level } from "./Chart";
import { errMsg, newId } from "./msg";

const FEE = { bybit: { taker: 0.00055, maker: 0.0002 }, binance: { taker: 0.0005, maker: 0.0002 } };
const SLIP = 0.001; const MMR = 0.005;
const floorStep = (v: number, s: number) => (s > 0 ? Math.floor(v / s + 1e-9) * s : v);
const num = (s: string) => { const v = Number(s.replace(/\s/g, "").replace(",", ".")); return Number.isFinite(v) && v > 0 ? v : null; };
type Sent = { status: string; error: string | null; env?: string; avgPrice?: number | null };

/** Formulário de ordem de futuros. Stop-loss é obrigatório (regra da plataforma). Os números aqui são estimativas;
 *  o servidor recalcula com dados ao vivo da corretora e recusa o que passar dos seus limites. */
export function OrderForm({ inst, ticker, conn, available, pickedPrice, onDraft, onSent }: {
  inst: Instrument | null; ticker: Ticker | null; conn: ConnLite | null; available: number | null; pickedPrice: number | null;
  onDraft: (l: Level[]) => void; onSent: () => void;
}) {
  const [side, setSide] = useState<"long" | "short">("long"); const [type, setType] = useState<"market" | "limit">("market");
  const [price, setPrice] = useState(""); const [qty, setQty] = useState(""); const [unit, setUnit] = useState<"coin" | "usdt">("usdt");
  const [lev, setLev] = useState(5); const [sl, setSl] = useState(""); const [tp, setTp] = useState(""); const [pct, setPct] = useState(0);
  const [confirm, setConfirm] = useState(false); const [busy, setBusy] = useState(false); const [sent, setSent] = useState<Sent | null>(null); const [err, setErr] = useState<string | null>(null);
  const cid = useRef(newId());
  const tick = inst?.tickSize ?? 0.01; const dp = decimals(tick); const qdp = decimals(inst?.qtyStep ?? 0.001);
  const maxLev = Math.max(1, Math.min(inst?.maxLeverage ?? 1, conn?.maxLeverage ?? inst?.maxLeverage ?? 1));
  useEffect(() => { if (inst) setLev((l) => Math.min(l, maxLev)); }, [maxLev, inst]);
  useEffect(() => { if (pickedPrice) { setType("limit"); setPrice(pickedPrice.toFixed(dp)); } }, [pickedPrice, dp]);
  useEffect(() => { setPrice(""); setQty(""); setSl(""); setTp(""); setPct(0); setSent(null); setErr(null); }, [inst?.symbol]);

  const ref = type === "market" ? (side === "long" ? ticker?.ask1 ?? ticker?.last : ticker?.bid1 ?? ticker?.last) ?? null : num(price);
  const calc = useMemo(() => {
    if (!ref || !inst) return null; const q0 = num(qty); if (!q0) return { ref };
    const rawQty = unit === "coin" ? q0 : q0 / ref; const q = floorStep(rawQty, inst.qtyStep); const notional = q * ref;
    const fee = FEE[conn?.exchange ?? "bybit"][type === "market" ? "taker" : "maker"]; const feeOpen = notional * fee; const margin = notional / lev;
    const slv = num(sl), tpv = num(tp); const long = side === "long";
    const liq = long ? ref * (1 - 1 / lev + MMR) : ref * (1 + 1 / lev - MMR);
    const loss = slv ? q * Math.abs(ref - slv) + notional * FEE[conn?.exchange ?? "bybit"].taker * 2 + (type === "market" ? notional * SLIP : 0) : null;
    const gain = tpv ? q * Math.abs(tpv - ref) - notional * FEE[conn?.exchange ?? "bybit"].taker * 2 : null;
    const slBad = slv !== null && (long ? slv >= ref : slv <= ref); const tpBad = tpv !== null && (long ? tpv <= ref : tpv >= ref);
    const slBeyondLiq = slv !== null && (long ? slv <= liq : slv >= liq);
    return { ref, q, notional, feeOpen, margin, liq, loss, gain, slBad, tpBad, slBeyondLiq, rr: loss && gain && loss > 0 ? gain / loss : null };
  }, [ref, inst, qty, unit, lev, sl, tp, side, type, conn?.exchange]);

  // linhas de rascunho no gráfico
  useEffect(() => {
    const l: Level[] = []; const slv = num(sl), tpv = num(tp), pv = type === "limit" ? num(price) : null;
    if (pv) l.push({ price: pv, kind: "draft-entry", label: "Entrada" }); if (slv) l.push({ price: slv, kind: "draft-sl", label: "SL" }); if (tpv) l.push({ price: tpv, kind: "draft-tp", label: "TP" });
    onDraft(l);
  }, [sl, tp, price, type, onDraft]);

  const setFromPct = (p: number) => { setPct(p); if (!available || !ref || !inst) return; const notional = available * lev * (p / 100) * 0.98;
    setQty(unit === "usdt" ? notional.toFixed(2) : floorStep(notional / ref, inst.qtyStep).toFixed(qdp)); };
  const slPct = (p: number) => { if (!ref) return; setSl((side === "long" ? ref * (1 - p / 100) : ref * (1 + p / 100)).toFixed(dp)); };
  const tpPct = (p: number) => { if (!ref) return; setTp((side === "long" ? ref * (1 + p / 100) : ref * (1 - p / 100)).toFixed(dp)); };

  const block = !conn ? "Conecte uma corretora com permissão de futuros para enviar ordens." : !conn.canTrade ? "A chave conectada é só leitura." : !conn.tradingEnabled ? "O envio de ordens está desligado nesta conexão." : null;
  const invalid = !calc || !("q" in calc) ? "Informe a quantidade." : !(calc.q! > 0) || calc.q! < (inst?.minQty ?? 0) ? `Quantidade mínima: ${inst?.minQty} ${inst?.base}.` : !num(sl) ? "Defina o stop-loss (obrigatório)." : calc.slBad ? "O stop está do lado errado do preço." : calc.tpBad ? "O alvo está do lado errado do preço." : calc.slBeyondLiq ? "O stop está além da liquidação estimada — reduza a alavancagem." : null;
  const overRisk = calc && "loss" in calc && calc.loss != null && conn ? calc.loss > conn.maxRiskUsd * 1.02 : false;
  const env = conn?.env === "testnet" ? "testnet" : "conta real";

  async function send() {
    if (!conn || !inst || !calc || !("q" in calc)) return; setBusy(true); setErr(null);
    try {
      const r = await fetch(`/api/broker/${conn.id}/orders`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ clientId: cid.current, symbol: inst.symbol, side, type,
        qty: Number(calc.q!.toFixed(qdp)), price: type === "limit" ? num(price) : null, stopLoss: num(sl), takeProfit: num(tp), leverage: lev, confirmed: true }) });
      const j = await r.json().catch(() => ({}));
      if (!r.ok) { setErr(errMsg(j.error)); if (j.error !== "unavailable") cid.current = newId(); return; }
      setSent(j); cid.current = newId(); setConfirm(false); onSent();
    } catch { setErr("Sem resposta do servidor. Confira em Ordens antes de reenviar."); }
    finally { setBusy(false); }
  }
  const f = (v: number | null | undefined, d = 2) => (v == null || !Number.isFinite(v) ? "—" : v.toLocaleString("pt-BR", { minimumFractionDigits: d, maximumFractionDigits: d }));

  return (
    <section className="tt-form" aria-label="Nova ordem">
      <div className="tt-fh"><span className="bd" title="O modo de margem (isolada/cruzada) segue a configuração da sua conta na corretora">Margem: conforme a conta</span>
        <label className="tt-lev">Alavancagem <select value={lev} onChange={(e) => { setLev(+e.target.value); setPct(0); }} aria-label="Alavancagem">{Array.from({ length: maxLev }, (_, i) => i + 1).filter((x) => x <= 10 || x % 5 === 0 || x === maxLev).map((x) => <option key={x} value={x}>{x}x</option>)}</select></label></div>
      <div className="tt-side-sw" role="group" aria-label="Direção"><button type="button" className="long" aria-pressed={side === "long"} onClick={() => setSide("long")}>Long</button><button type="button" className="short" aria-pressed={side === "short"} onClick={() => setSide("short")}>Short</button></div>
      <div className="seg tt-type" role="group" aria-label="Tipo de ordem"><button type="button" aria-pressed={type === "market"} onClick={() => setType("market")}>Mercado</button><button type="button" aria-pressed={type === "limit"} onClick={() => setType("limit")}>Limite</button></div>
      {type === "limit" && <label className="tt-f">Preço (USDT)<input className="in mono" inputMode="decimal" value={price} onChange={(e) => setPrice(e.target.value)} placeholder={ticker?.last?.toFixed(dp) ?? ""} /></label>}
      {type === "market" && <div className="tt-f"><span>Preço</span><div className="in tt-ro mono">Mercado · ~{f(ref, dp)}</div></div>}
      <label className="tt-f">Quantidade<div className="tt-qty"><input className="in mono" inputMode="decimal" value={qty} onChange={(e) => { setQty(e.target.value); setPct(0); }} placeholder="0" />
        <select className="tt-sel" value={unit} onChange={(e) => { setUnit(e.target.value as "coin" | "usdt"); setQty(""); setPct(0); }} aria-label="Unidade"><option value="usdt">USDT</option><option value="coin">{inst?.base ?? "Moeda"}</option></select></div></label>
      <div className="tt-pct" role="group" aria-label="Percentual do saldo">{[10, 25, 50, 75, 100].map((p) => <button type="button" key={p} className="chip" aria-pressed={pct === p} disabled={!available} onClick={() => setFromPct(p)}>{p}%</button>)}</div>
      <div className="tt-kv"><span>Disponível</span><b className="mono">{available != null ? `${f(available)} USDT` : "—"}</b></div>
      <fieldset className="tt-sltp"><legend>Stop-loss <em>(obrigatório)</em> e alvo</legend>
        <label className="tt-f">Stop-loss<input className="in mono" inputMode="decimal" value={sl} onChange={(e) => setSl(e.target.value)} placeholder="Preço" aria-invalid={!!calc && "slBad" in calc && (calc.slBad || calc.slBeyondLiq)} /></label>
        <div className="tt-pct">{[0.5, 1, 2, 3].map((p) => <button type="button" key={p} className="chip" onClick={() => slPct(p)}>-{p}%</button>)}</div>
        <label className="tt-f">Take-profit<input className="in mono" inputMode="decimal" value={tp} onChange={(e) => setTp(e.target.value)} placeholder="Preço (opcional)" /></label>
        <div className="tt-pct">{[1, 2, 4, 6].map((p) => <button type="button" key={p} className="chip" onClick={() => tpPct(p)}>+{p}%</button>)}</div>
      </fieldset>
      <dl className="tt-sum">
        <div><dt>Valor</dt><dd className="mono">{calc && "notional" in calc ? `${f(calc.notional)} USDT` : "—"}</dd></div>
        <div><dt>Margem</dt><dd className="mono">{calc && "margin" in calc ? `${f(calc.margin)} USDT` : "—"}</dd></div>
        <div><dt>Taxa de abertura (est.)</dt><dd className="mono">{calc && "feeOpen" in calc ? `${f(calc.feeOpen, 3)} USDT` : "—"}</dd></div>
        <div><dt>Liquidação (est.)</dt><dd className="mono">{calc && "liq" in calc ? f(calc.liq, dp) : "—"}</dd></div>
        <div><dt>Perda no stop</dt><dd className={`mono ${overRisk ? "dn" : ""}`}>{calc && "loss" in calc && calc.loss != null ? `${f(calc.loss)} USDT` : "—"}</dd></div>
        <div><dt>Ganho no alvo · R:R</dt><dd className="mono">{calc && "gain" in calc && calc.gain != null ? `${f(calc.gain)} USDT${calc.rr ? ` · ${calc.rr.toFixed(2)}` : ""}` : "—"}</dd></div>
      </dl>
      {overRisk && conn && <p className="note warn" role="alert">A perda no stop passa do seu limite por ordem ({f(conn.maxRiskUsd)} USDT). A ordem será recusada — reduza a quantidade ou aproxime o stop.</p>}
      {block && <p className="note">{block} <a href="/corretora">Minha corretora</a></p>}
      <button type="button" className={`btn tt-go ${side === "long" ? "tt-long" : "tt-short"}`} disabled={!!block || !!invalid || overRisk} onClick={() => setConfirm(true)}>{side === "long" ? "Abrir Long" : "Abrir Short"}{inst ? ` ${inst.base}` : ""}</button>
      {!block && invalid && <p className="mt tt-hint">{invalid}</p>}
      {sent && <p className={`note ${sent.status === "rejected" ? "warn" : ""}`} role="status">{sent.status === "rejected" ? `Recusada pela corretora: ${sent.error ?? ""}` : sent.status === "unknown" ? "Sem confirmação da corretora — confira em Ordens antes de reenviar." : sent.status === "filled" ? `Executada pela corretora${sent.avgPrice ? ` a ${f(sent.avgPrice, dp)}` : ""}.` : "Ordem aceita pela corretora."}</p>}
      {confirm && calc && "q" in calc && inst && (
        <div className="tt-modal" role="dialog" aria-modal="true" aria-label="Confirmar ordem">
          <div className="tt-mbox">
            <h3>Confirmar {side === "long" ? "LONG" : "SHORT"} {inst.symbol}</h3>
            <p className="mt">Esta ordem vai para a sua <b>{env}</b> na {conn?.exchange === "binance" ? "Binance" : "Bybit"}. Confira antes de enviar.</p>
            <dl className="tt-sum">
              <div><dt>Tipo</dt><dd>{type === "market" ? "Mercado" : `Limite a ${price}`}</dd></div>
              <div><dt>Quantidade</dt><dd className="mono">{calc.q!.toFixed(qdp)} {inst.base}</dd></div>
              <div><dt>Valor · Alavancagem</dt><dd className="mono">{f(calc.notional)} USDT · {lev}x</dd></div>
              <div><dt>Stop-loss</dt><dd className="mono dn">{sl}</dd></div>
              <div><dt>Take-profit</dt><dd className="mono up">{tp || "—"}</dd></div>
              <div><dt>Perda estimada no stop</dt><dd className="mono">{f(calc.loss)} USDT</dd></div>
            </dl>
            {err && <p className="note warn" role="alert">{err}</p>}
            <div className="row"><button type="button" className="btn s" onClick={() => { setConfirm(false); setErr(null); }} disabled={busy}>Cancelar</button>
              <button type="button" className={`btn ${side === "long" ? "tt-long" : "tt-short"}`} onClick={send} aria-busy={busy} disabled={busy}>{busy ? "Enviando…" : `Enviar ${side === "long" ? "Long" : "Short"}`}</button></div>
          </div>
        </div>)}
    </section>
  );
}
