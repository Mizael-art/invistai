"use client";
import { useCallback, useEffect, useMemo, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { fmtCompact, decimals, isInterval, type Instrument, type IntervalKey, type Ticker } from "@/lib/futures/market";
import type { AccountSnapshot } from "@/lib/broker/types";
import type { ConnLite } from "@/features/trading/types";
import { Chart, type Level } from "./Chart";
import { OrderBook } from "./OrderBook";
import { OrderForm } from "./OrderForm";
import { AccountPanel } from "./AccountPanel";
import { MarketPicker, readFavs } from "./MarketPicker";
import { useStream, type Feed } from "./useStream";

const FEED: Record<Feed, [string, string]> = { connecting: ["Conectando", "am"], live: ["Ao vivo", "up"], stale: ["Atrasado — reconectando", "am"], polling: ["Atualização a cada ~2s", "am"], down: ["Sem conexão com a Bybit", "dn"] };
function useCountdown(to: number | null) { const [now, setNow] = useState(() => Date.now()); useEffect(() => { const i = setInterval(() => setNow(Date.now()), 1000); return () => clearInterval(i); }, []);
  if (!to) return "—"; const s = Math.max(0, Math.floor((to - now) / 1000)); return [Math.floor(s / 3600), Math.floor((s % 3600) / 60), s % 60].map((x) => String(x).padStart(2, "0")).join(":"); }

/** Terminal de FUTUROS (perpétuos USDT da Bybit): cabeçalho do contrato, gráfico, livro, formulário e conta. Sem área spot. */
export function Terminal({ conns }: { conns: ConnLite[] }) {
  const router = useRouter(); const sp = useSearchParams();
  const [symbol, setSymbol] = useState(() => { const s = (sp.get("s") ?? "").toUpperCase(); return /^[A-Z0-9]{2,20}USDT$/.test(s) ? s : "BTCUSDT"; });
  const [interval, setIntervalKey] = useState<IntervalKey>(() => { const i = sp.get("tf") ?? ""; return isInterval(i) ? i : "15"; });
  const [instruments, setInstruments] = useState<Instrument[]>([]); const [tickers, setTickers] = useState<Map<string, Ticker>>(new Map()); const [catErr, setCatErr] = useState(false);
  const [picker, setPicker] = useState(false); const [favs, setFavs] = useState<string[]>([]);
  const [connId, setConnId] = useState(conns[0]?.id ?? ""); const conn = conns.find((c) => c.id === connId) ?? null;
  const [snap, setSnap] = useState<AccountSnapshot | null>(null); const [snapErr, setSnapErr] = useState<string | null>(null); const [snapLoading, setSnapLoading] = useState(false);
  const [draft, setDraft] = useState<Level[]>([]); const [drawn, setDrawn] = useState<number[]>([]); const [drawMode, setDrawMode] = useState(false); const [picked, setPicked] = useState<number | null>(null);
  const [chartOpen, setChartOpen] = useState(false);
  const stream = useStream(symbol, interval);
  const inst = instruments.find((i) => i.symbol === symbol) ?? null; const tick = inst?.tickSize ?? 0.01;
  const tk = stream.ticker ?? tickers.get(symbol) ?? null;

  useEffect(() => { setFavs(readFavs());
    fetch("/api/futures/instruments").then((r) => (r.ok ? r.json() : Promise.reject())).then((j: { instruments: Instrument[] }) => setInstruments(j.instruments.filter((i) => i.quote === "USDT" && i.settle === "USDT" && i.contractType === "LinearPerpetual"))).catch(() => setCatErr(true));
    const lt = () => fetch("/api/futures/tickers").then((r) => r.json()).then((j: { tickers?: Ticker[] }) => j.tickers && setTickers(new Map(j.tickers.map((t) => [t.symbol, t])))).catch(() => {});
    lt(); const i = setInterval(lt, 15000); return () => clearInterval(i); }, []);
  useEffect(() => { const q = new URLSearchParams({ s: symbol, tf: interval }); router.replace(`/trade?${q}`, { scroll: false }); setDrawn([]); setPicked(null); }, [symbol, interval, router]);
  useEffect(() => { document.title = tk?.last != null ? `${tk.last.toLocaleString("pt-BR", { maximumFractionDigits: decimals(tick) })} · ${symbol} — TRADEON` : `${symbol} — TRADEON`; }, [tk?.last, symbol, tick]);

  const loadSnap = useCallback(async () => {
    if (!conn) return; setSnapLoading(true);
    try { const r = await fetch(`/api/broker/${conn.id}`, { cache: "no-store" }); const j = await r.json().catch(() => ({})); if (r.ok) { setSnap(j); setSnapErr(null); } else setSnapErr(j.error ?? "unavailable"); }
    catch { setSnapErr("unavailable"); } finally { setSnapLoading(false); }
  }, [conn]);
  useEffect(() => { setSnap(null); loadSnap(); const i = setInterval(() => document.visibilityState === "visible" && loadSnap(), 20000); return () => clearInterval(i); }, [loadSnap]);

  const available = useMemo(() => { if (snap?.availableUsd != null) return snap.availableUsd; const b = snap?.balances.find((x) => x.asset === "USDT" && !/spot/i.test(x.account)) ?? snap?.balances.find((x) => x.asset === "USDT"); return b ? b.free : null; }, [snap]);
  const levels = useMemo<Level[]>(() => {
    const l: Level[] = [...draft, ...drawn.map((p) => ({ price: p, kind: "draw" as const, label: "" }))];
    for (const p of snap?.positions.filter((x) => x.symbol === symbol && x.market !== "Spot") ?? []) {
      l.push({ price: p.entry, kind: "entry", label: `${p.side === "long" ? "Long" : "Short"} ${p.size}` });
      if (p.sl) l.push({ price: p.sl, kind: "sl", label: "SL" }); if (p.tp) l.push({ price: p.tp, kind: "tp", label: "TP" }); if (p.liq) l.push({ price: p.liq, kind: "liq", label: "Liq." });
    }
    for (const o of snap?.openOrders.filter((x) => x.symbol === symbol && x.market !== "Spot" && x.price) ?? []) l.push({ price: o.price!, kind: "draw", label: `${o.side === "buy" ? "Compra" : "Venda"} ${o.qty}` });
    return l;
  }, [draft, drawn, snap, symbol]);
  const onDraw = useCallback((p: number) => { if (Number.isNaN(p)) { setDrawMode((v) => !v); return; } setDrawn((d) => [...d, p]); setDrawMode(false); }, []);
  const pick = (s: string) => { setSymbol(s); setPicker(false); };
  const toggleFav = () => { const n = favs.includes(symbol) ? favs.filter((x) => x !== symbol) : [...favs, symbol]; setFavs(n); try { localStorage.setItem("tt:favs", JSON.stringify(n)); } catch { /* */ } };

  const ch = tk?.change24hPct ?? null; const dp = decimals(tick); const fp = (v: number | null | undefined) => (v == null ? "—" : v.toLocaleString("pt-BR", { minimumFractionDigits: dp, maximumFractionDigits: dp }));
  const cd = useCountdown(tk?.nextFundingTime ?? null); const [feedLabel, feedTone] = FEED[stream.feed];
  return (
    <div className="tt" data-chart={chartOpen ? "open" : "closed"}>
      <header className="tt-top">
        <button type="button" className="tt-symbtn" onClick={() => setPicker(true)} aria-haspopup="dialog" aria-label={`Trocar contrato (atual ${symbol})`}>
          <b>{inst?.base ?? symbol.replace(/USDT$/, "")}<span>USDT</span></b><span className="bd">Perpétuo</span><span aria-hidden>▾</span></button>
        <button type="button" className="tt-star" aria-pressed={favs.includes(symbol)} onClick={toggleFav} aria-label={favs.includes(symbol) ? "Remover dos favoritos" : "Favoritar"}>★</button>
        <div className="tt-last"><b className={`mono ${ch === null ? "" : ch >= 0 ? "up" : "dn"}`}>{fp(tk?.last)}</b><span className={`mono ${ch === null ? "" : ch >= 0 ? "up" : "dn"}`}>{ch === null ? "—" : `${ch >= 0 ? "+" : ""}${ch.toFixed(2)}%`}</span></div>
        <dl className="tt-stats">
          <div><dt>Marcação</dt><dd className="mono">{fp(tk?.mark)}</dd></div><div><dt>Índice</dt><dd className="mono">{fp(tk?.index)}</dd></div>
          <div><dt>Máx. 24h</dt><dd className="mono">{fp(tk?.high24h)}</dd></div><div><dt>Mín. 24h</dt><dd className="mono">{fp(tk?.low24h)}</dd></div>
          <div><dt>Volume 24h (USDT)</dt><dd className="mono">{fmtCompact(tk?.turnover24h)}</dd></div><div><dt>Contratos em aberto</dt><dd className="mono">{fmtCompact(tk?.openInterestValue)}</dd></div>
          <div><dt>Funding · próximo</dt><dd className="mono"><span className={(tk?.fundingRate ?? 0) >= 0 ? "up" : "dn"}>{tk?.fundingRate != null ? `${(tk.fundingRate * 100).toFixed(4)}%` : "—"}</span> · {cd}</dd></div>
        </dl>
        <span className={`tt-feed ${feedTone}`} role="status" aria-live="polite"><i />{feedLabel}</span>
        {conns.length > 1 && <select className="tt-sel" value={connId} onChange={(e) => setConnId(e.target.value)} aria-label="Conta">{conns.map((c) => <option key={c.id} value={c.id}>{c.label} · {c.env === "testnet" ? "testnet" : "real"}</option>)}</select>}
        {conn && <span className={`bd ${conn.env === "testnet" ? "" : "live"}`}>{conn.exchange === "binance" ? "Binance" : "Bybit"} · {conn.env === "testnet" ? "testnet" : "conta real"}</span>}
      </header>
      {catErr && <p className="note warn" role="alert">Não foi possível carregar o catálogo de contratos da Bybit agora. O gráfico continua funcionando para {symbol}.</p>}
      {conn?.exchange === "binance" && <p className="note">Os dados de mercado aqui são da Bybit. Sua conta é Binance: preços podem diferir levemente; o servidor valida tudo com os dados da Binance antes de enviar.</p>}
      <div className="tt-mbar"><button type="button" className="chip" aria-pressed={chartOpen} aria-expanded={chartOpen} onClick={() => setChartOpen((v) => !v)} data-testid="tt-chart-toggle">{chartOpen ? "Ocultar gráfico" : "Mostrar gráfico"}</button>
        <span className="mt">Marcação {fp(tk?.mark)} · Funding {tk?.fundingRate != null ? `${(tk.fundingRate * 100).toFixed(4)}%` : "—"} · {cd}</span></div>
      <div className="tt-grid">
        <div className="tt-a"><Chart symbol={symbol} interval={interval} onInterval={setIntervalKey} tick={tick} last={stream.last} levels={levels} drawMode={drawMode} onDraw={onDraw} onPickPrice={undefined} />
          {drawn.length > 0 && <button type="button" className="chip tt-clear" onClick={() => setDrawn([])}>Apagar linhas ({drawn.length})</button>}</div>
        <div className="tt-b"><OrderBook book={stream.book} ticker={tk} tick={tick} trades={stream.trades} onPrice={(p) => setPicked(p)} /></div>
        <div className="tt-c"><OrderForm inst={inst} ticker={tk} conn={conn} available={available} pickedPrice={picked} onDraft={setDraft} onSent={() => setTimeout(loadSnap, 1200)} /></div>
        <div className="tt-d"><AccountPanel conn={conn} snap={snap} loading={snapLoading} error={snapErr} onRefresh={loadSnap} onSymbol={setSymbol} /></div>
      </div>
      <p className="tt-src mt">Dados de mercado: Bybit v5 (WebSocket público). Futuros envolvem alto risco e podem gerar perdas maiores que o esperado; nada aqui é recomendação de investimento.</p>
      {picker && <><div className="tt-scrim" onClick={() => setPicker(false)} /><MarketPicker instruments={instruments} tickers={tickers} current={symbol} onPick={pick} onClose={() => setPicker(false)} onFavs={setFavs} /></>}
    </div>
  );
}
