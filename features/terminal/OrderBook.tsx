"use client";
import { useMemo, useState } from "react";
import { aggregate, decimals, type Book, type Ticker } from "@/lib/futures/market";
import type { Trade } from "./useStream";

/** Livro de ofertas ao vivo (Bybit, 50 níveis) com agrupamento de preço, profundidade acumulada, spread e proporção compra/venda. */
export function OrderBook({ book, ticker, tick, trades, onPrice }: { book: Book | null; ticker: Ticker | null; tick: number; trades: Trade[]; onPrice: (p: number) => void }) {
  const [tab, setTab] = useState<"book" | "trades">("book"); const [mult, setMult] = useState(1); const rows = 12;
  const step = tick * mult; const dp = decimals(step);
  const { asks, bids, maxCum, buyPct } = useMemo(() => {
    if (!book) return { asks: [], bids: [], maxCum: 1, buyPct: null as number | null };
    const a = aggregate(book.asks, step, "ask").slice(0, rows), b = aggregate(book.bids, step, "bid").slice(0, rows);
    let ca = 0; const ac = a.map((l) => ({ ...l, cum: (ca += l.q) })); let cb = 0; const bc = b.map((l) => ({ ...l, cum: (cb += l.q) }));
    const tb = book.bids.reduce((s, l) => s + l.q, 0), ta = book.asks.reduce((s, l) => s + l.q, 0);
    return { asks: ac.reverse(), bids: bc, maxCum: Math.max(ca, cb, 1e-12), buyPct: tb + ta > 0 ? (tb / (tb + ta)) * 100 : null };
  }, [book, step]);
  const f = (v: number) => v.toLocaleString("pt-BR", { minimumFractionDigits: dp, maximumFractionDigits: dp });
  const q = (v: number) => v.toLocaleString("pt-BR", { maximumFractionDigits: v >= 100 ? 0 : 4 });
  const best = { a: book?.asks[0]?.p, b: book?.bids[0]?.p }; const spread = best.a && best.b ? best.a - best.b : null;
  return (
    <section className="tt-book" aria-label="Livro de ofertas">
      <div className="tt-bh">
        <div className="seg sm" role="tablist"><button role="tab" aria-selected={tab === "book"} onClick={() => setTab("book")}>Livro</button><button role="tab" aria-selected={tab === "trades"} onClick={() => setTab("trades")}>Negócios</button></div>
        {tab === "book" && <select aria-label="Agrupar preço" value={mult} onChange={(e) => setMult(+e.target.value)} className="tt-sel">{[1, 10, 100, 1000].map((m) => <option key={m} value={m}>{(tick * m).toLocaleString("pt-BR", { maximumFractionDigits: 8 })}</option>)}</select>}
      </div>
      {tab === "book" ? (<>
        <div className="tt-brow tt-bhead"><span>Preço (USDT)</span><span>Qtd</span><span>Total</span></div>
        {!book && <div className="tt-empty">Conectando ao livro…</div>}
        <div className="tt-side ask">{asks.map((l) => <button type="button" key={l.p} className="tt-brow" onClick={() => onPrice(l.p)} style={{ ["--d" as string]: `${(l.cum / maxCum) * 100}%` }}><span className="dn">{f(l.p)}</span><span>{q(l.q)}</span><span>{q(l.cum)}</span></button>)}</div>
        <div className="tt-mid"><b className={(ticker?.change24hPct ?? 0) >= 0 ? "up" : "dn"}>{ticker?.last != null ? f(ticker.last) : "—"}</b><span className="mt">Marcação {ticker?.mark != null ? f(ticker.mark) : "—"}</span>{spread !== null && <span className="mt">Spread {f(spread)}</span>}</div>
        <div className="tt-side bid">{bids.map((l) => <button type="button" key={l.p} className="tt-brow" onClick={() => onPrice(l.p)} style={{ ["--d" as string]: `${(l.cum / maxCum) * 100}%` }}><span className="up">{f(l.p)}</span><span>{q(l.q)}</span><span>{q(l.cum)}</span></button>)}</div>
        {buyPct !== null && <div className="tt-ratio" aria-label={`Compra ${buyPct.toFixed(0)}%, venda ${(100 - buyPct).toFixed(0)}%`}><span className="up">C {buyPct.toFixed(0)}%</span><i><b style={{ width: `${buyPct}%` }} /></i><span className="dn">{(100 - buyPct).toFixed(0)}% V</span></div>}
      </>) : (<>
        <div className="tt-brow tt-bhead"><span>Preço</span><span>Qtd</span><span>Hora</span></div>
        {!trades.length && <div className="tt-empty">Aguardando negócios…</div>}
        {trades.slice(0, 28).map((t, i) => <div key={`${t.t}-${i}`} className="tt-brow"><span className={t.side === "Buy" ? "up" : "dn"}>{f(t.p)}</span><span>{q(t.q)}</span><span className="mt">{new Date(t.t).toLocaleTimeString("pt-BR")}</span></div>)}
      </>)}
    </section>
  );
}
