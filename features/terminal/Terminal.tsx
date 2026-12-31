"use client";
import { Coin } from "@/components/ui/Coin";
import { useCallback, useEffect, useMemo, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { fmtCompact, decimals, isInterval, type Instrument, type IntervalKey, type Ticker } from "@/lib/futures/market";
import type { AccountSnapshot } from "@/lib/broker/types";
import type { ConnLite } from "@/features/trading/types";
import { isIsolated } from "@/lib/broker/risk";
import { Chart, type Level } from "./Chart";
import { OrderBook, OrderBookSide } from "./OrderBook";
import { OrderForm, type Prefill } from "./OrderForm";
import { AskBar, ChartAiPanel, LiveStep, useChartAi } from "./ChartAi";
import { AccountSwitch, type AcctInfo } from "@/features/broker/AccountSwitch";
import { Icon } from "@/components/ui/Icon";
import { AccountPanel } from "./AccountPanel";
import { MarketPicker, readFavs } from "./MarketPicker";
import { readTradePrefill } from "@/lib/callView";
import { gain, isMethod, METHODS, readBox, type Method } from "@/lib/tradeBox";
import { useStream, type Feed } from "./useStream";

const FEED: Record<Feed, [string, string]> = { connecting: ["Conectando", "am"], live: ["Ao vivo", "up"], stale: ["Atrasado — reconectando", "am"], polling: ["Atualização a cada ~2s", "am"], down: ["Sem conexão com a Bybit", "dn"] };
function useCountdown(to: number | null) { const [now, setNow] = useState(() => Date.now()); useEffect(() => { const i = setInterval(() => setNow(Date.now()), 1000); return () => clearInterval(i); }, []);
  if (!to) return "—"; const s = Math.max(0, Math.floor((to - now) / 1000)); return [Math.floor(s / 3600), Math.floor((s % 3600) / 60), s % 60].map((x) => String(x).padStart(2, "0")).join(":"); }

/** Terminal de FUTUROS (perpétuos USDT da Bybit): cabeçalho do contrato, gráfico, livro, formulário e conta. Sem área spot. */
export function Terminal({ conns, admin = false, acct }: { conns: ConnLite[]; admin?: boolean; acct?: AcctInfo }) {
  const router = useRouter(); const sp = useSearchParams();
  const [symbol, setSymbol] = useState(() => { const s = (sp.get("s") ?? "").toUpperCase(); return /^[A-Z0-9]{2,20}USDT$/.test(s) ? s : "BTCUSDT"; });
  const [interval, setIntervalKey] = useState<IntervalKey>(() => { const i = sp.get("tf") ?? ""; return isInterval(i) ? i : "15"; });
  const [instruments, setInstruments] = useState<Instrument[]>([]); const [tickers, setTickers] = useState<Map<string, Ticker>>(new Map()); const [catErr, setCatErr] = useState(false);
  const [picker, setPicker] = useState(false); const [favs, setFavs] = useState<string[]>([]);
  const [connId, setConnId] = useState(conns[0]?.id ?? ""); const conn = conns.find((c) => c.id === connId) ?? null;
  const [snap, setSnap] = useState<AccountSnapshot | null>(null); const [snapErr, setSnapErr] = useState<string | null>(null); const [snapLoading, setSnapLoading] = useState(false);
  const [draft, setDraft] = useState<Level[]>([]); const [drawn, setDrawn] = useState<number[]>([]); const [drawMode, setDrawMode] = useState(false); const [picked, setPicked] = useState<number | null>(null);
  const [view, setView] = useState<"trade" | "chart">(() => (sp.get("v") === "chart" ? "chart" : "trade"));
  const [sub, setSub] = useState<"chart" | "overview" | "data" | "ai">("chart");
  const [prefill, setPrefill] = useState<Prefill | null>(() => readTradePrefill((k) => sp.get(k))); const [fromCall, setFromCall] = useState(() => !!readTradePrefill((k) => sp.get(k))); const [side0, setSide0] = useState<"long" | "short" | null>(null); const [notice, setNotice] = useState(true);
  const [here, setHere] = useState(false); useEffect(() => setHere(true), []);   // a hora do aparelho só existe no aparelho
  const [tb, setTb] = useState(() => { const b = readBox(sp.get("tr")); const m = sp.get("m"); return b ? { b, symbol, raw: sp.get("tr")!, m: isMethod(m) ? m : null } : null; }), [focus, setFocus] = useState(0), asked = tb && tb.symbol === symbol ? tb : null, boxRaw = asked?.raw ?? null, askedM = asked?.m ?? null;
  // trades abertos dos métodos neste contrato: o servidor só devolve para quem tem acesso
  const [mine, setMine] = useState<{ s: string; list: { m: Method; tr: string }[] }>({ s: "", list: [] }), [sel, setSel] = useState(0), [off, setOff] = useState<string[]>([]);
  useEffect(() => { let on = true; setSel(0); setFocus(0); const go = () => { if (document.visibilityState === "visible") void fetch(`/api/trading/methods?s=${symbol}`, { cache: "no-store" }).then((r) => (r.ok ? r.json() : null)).then((j) => { if (on && j) setMine({ s: symbol, list: j.list }); }).catch(() => {}); }; go(); const i = setInterval(go, 60_000); return () => { on = false; clearInterval(i); }; }, [symbol]);
  const around = !asked && mine.s === symbol && !off.includes(symbol) ? mine.list : [], cur = around[Math.min(sel, around.length - 1)] ?? null, autoBox = useMemo(() => readBox(cur?.tr ?? null), [cur?.tr]), box = asked?.b ?? autoBox, method = asked ? askedM : cur?.m ?? null, soft = !asked && focus === 0;
  const stream = useStream(symbol, interval);
  const inst = instruments.find((i) => i.symbol === symbol) ?? null; const tick = inst?.tickSize ?? 0.01;
  const tk = stream.ticker ?? tickers.get(symbol) ?? null;

  useEffect(() => { setFavs(readFavs());
    fetch("/api/futures/instruments").then((r) => (r.ok ? r.json() : Promise.reject())).then((j: { instruments: Instrument[] }) => setInstruments(j.instruments.filter((i) => i.quote === "USDT" && i.settle === "USDT" && i.contractType === "LinearPerpetual"))).catch(() => setCatErr(true));
    const lt = () => fetch("/api/futures/tickers").then((r) => r.json()).then((j: { tickers?: Ticker[] }) => j.tickers && setTickers(new Map(j.tickers.map((t) => [t.symbol, t])))).catch(() => {});
    lt(); const i = setInterval(lt, 15000); return () => clearInterval(i); }, []);
  useEffect(() => { const q = new URLSearchParams({ s: symbol, tf: interval, ...(boxRaw ? { v: "chart", tr: boxRaw, ...(askedM ? { m: askedM } : {}) } : {}) }); router.replace(`/trade?${q}`, { scroll: false }); setDrawn([]); setPicked(null); }, [symbol, interval, boxRaw, askedM, router]);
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
  const pick = (s: string) => { if (fromCall) { setPrefill(null); setFromCall(false); } setSymbol(s); setPicker(false); };
  const toggleFav = () => { const n = favs.includes(symbol) ? favs.filter((x) => x !== symbol) : [...favs, symbol]; setFavs(n); try { localStorage.setItem("tt:favs", JSON.stringify(n)); } catch { /* */ } };

  const ch = tk?.change24hPct ?? null; const dp = decimals(tick); const fp = (v: number | null | undefined) => (v == null ? "—" : v.toLocaleString("pt-BR", { minimumFractionDigits: dp, maximumFractionDigits: dp }));
  const cd = useCountdown(tk?.nextFundingTime ?? null); const [feedLabel, feedTone] = FEED[stream.feed];
  const position = useMemo(() => { const p = snap?.positions.find((x) => x.symbol === symbol && x.market !== "Spot"); return p ? { side: p.side, size: p.size } : null; }, [snap, symbol]);
  const openAi = () => { setView("chart"); setSub("ai"); };
  const useAi = (p: Prefill) => { setPrefill({ ...p, key: `${p.key}:${Date.now()}` }); setView("trade"); };
  const goTrade = (sd: "long" | "short") => { setSide0(sd); setView("trade"); };
  const name = inst?.base ?? symbol.replace(/USDT$/, "");
  const ai = useChartAi(symbol, interval, openAi);
  const chartArea = (
    <div className="tt-a">
      <div className="bx-subtabs" role="tablist" aria-label="Seções do contrato">
        {([["chart", "Gráfico"], ["overview", "Visão geral"], ["data", "Dados"], ["ai", "IA TRADEON"]] as const).map(([k, l]) => <button key={k} role="tab" type="button" aria-selected={sub === k} className={k === "ai" ? "ai" : ""} onClick={() => setSub(k)} data-testid={`sub-${k}`}>{k === "ai" && <Icon name="sparkle" size={14} />}{l}</button>)}
        <span className="bx-subicons"><button type="button" className="tt-star" aria-pressed={favs.includes(symbol)} onClick={toggleFav} aria-label={favs.includes(symbol) ? "Remover dos favoritos" : "Favoritar"}>★</button>
          <a href={`/grafico?s=${symbol}&tf=${interval}`} className="bx-ic pc-only" aria-label="Gráfico completo" title="Gráfico completo"><Icon name="chart" size={18} /></a>
          <a href="/notificacoes" className="bx-ic" aria-label="Alertas"><Icon name="bell" size={18} /></a>
          <button type="button" className="bx-ic" aria-label="Compartilhar" onClick={() => { const u = `${location.origin}/trade?s=${symbol}`; if (navigator.share) navigator.share({ title: `${symbol} no TRADEON`, url: u }).catch(() => {}); else navigator.clipboard?.writeText(u); }}><Icon name="share" size={18} /></button></span>
      </div>
      <div className="bx-price">
        <div><span className="mt">Último preço</span><b className={`mono ${ch !== null && ch < 0 ? "dn" : "up"}`} data-testid="bx-last">{fp(tk?.last)}</b><span className={`mono ${ch !== null && ch < 0 ? "dn" : "up"}`}>{ch === null ? "—" : `${ch >= 0 ? "+" : ""}${ch.toFixed(2)}%`}</span>
          <small className="mt">Marcação <span className="mono">{fp(tk?.mark)}</span></small></div>
        <dl><div><dt>Máx. 24h</dt><dd className="mono">{fp(tk?.high24h)}</dd></div><div><dt>Mín. 24h</dt><dd className="mono">{fp(tk?.low24h)}</dd></div><div><dt>Volume 24h</dt><dd className="mono">{fmtCompact(tk?.turnover24h)}</dd></div></dl>
      </div>
      {box && sub === "chart" && (() => { const end = box.exit ?? tk?.last ?? null, r = end === null ? null : gain(box, end), at = (t: number) => new Date(t).toLocaleString("pt-BR", { day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" }); return (
        <div className="tb-i" data-testid="trade-box">{around.length > 1 ? <div className="tb-m" role="group" aria-label="Trades neste contrato">{around.map((x, i) => <button key={x.m + x.tr.split("~")[4]} type="button" aria-pressed={i === sel} className={`tb-w ${x.m}`} onClick={() => { setSel(i); setFocus(0); }}>{METHODS[x.m]}</button>)}</div> : method && <b className={`tb-w ${method}`} data-testid="trade-box-m">{METHODS[method]}</b>}<b>{box.side === "long" ? "Long" : "Short"}</b>{r !== null && <b className={`num ${r >= 0 ? "up" : "dn"}`} data-testid="trade-box-r">{`${r >= 0 ? "+" : "−"}${Math.abs(r).toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}%`}</b>}<span>{here && `Aberto ${at(box.openedAt)}${box.closedAt ? `, fechado ${at(box.closedAt)}` : ", ainda aberto"}`}</span>
          <button type="button" className="chip" onClick={() => setFocus((v) => v + 1)}>Centralizar</button><button type="button" className="bx-x" aria-label="Tirar o trade do gráfico" onClick={() => { if (asked) setTb(null); setOff((l) => [...l, symbol]); }}>✕</button></div>); })()}
      {notice && !box && sub !== "ai" && <div className="bx-notice"><Icon name="sparkle" size={16} /><button type="button" onClick={openAi} data-testid="bx-notice">IA TRADEON: toque para analisar {symbol} agora. Ela marca o gráfico e desenha a ideia de trade.</button><button type="button" className="bx-x" aria-label="Fechar aviso" onClick={() => setNotice(false)}>✕</button></div>}
      {(sub === "chart" || sub === "ai") && <div className="aic" data-ai={sub === "ai"}>
        <div className="aic-chart" ref={ai.chartRef}><Chart symbol={symbol} interval={interval} onInterval={setIntervalKey} tick={tick} last={stream.last} levels={levels} drawMode={drawMode} onDraw={onDraw} onPickPrice={undefined} overlay={ai.overlay} onClearOverlay={ai.clear} trade={sub === "ai" ? null : box} focus={focus} soft={soft} who={method ? METHODS[method] : null} /><LiveStep ai={ai} />
        {drawn.length > 0 && <button type="button" className="chip tt-clear" onClick={() => setDrawn([])}>Apagar linhas ({drawn.length})</button>}</div>
        {sub === "ai" && <ChartAiPanel ai={ai} symbol={symbol} base={name} price={tk?.last ?? null} onUse={useAi} />}
        <AskBar ai={ai} />
      </div>}
      {sub === "overview" && <dl className="bx-ov" data-testid="bx-overview">
        <div><dt>Contrato</dt><dd>{symbol} · Perpétuo USDT</dd></div><div><dt>Alavancagem máxima</dt><dd className="mono">{inst?.maxLeverage ?? "—"}x</dd></div>
        <div><dt>Tamanho do tick</dt><dd className="mono">{inst?.tickSize ?? "—"}</dd></div><div><dt>Quantidade mínima</dt><dd className="mono">{inst ? `${inst.minQty} ${inst.base}` : "—"}</dd></div>
        <div><dt>Valor mínimo</dt><dd className="mono">{inst?.minNotional != null ? `${inst.minNotional} USDT` : "—"}</dd></div><div><dt>Liquidação em</dt><dd>USDT</dd></div>
        <div><dt>Listado em</dt><dd>{inst?.launchTime ? new Date(inst.launchTime).toLocaleDateString("pt-BR") : "—"}</dd></div><div><dt>Fonte</dt><dd>Bybit v5</dd></div></dl>}
      {sub === "data" && <dl className="bx-ov" data-testid="bx-data">
        <div><dt>Preço índice</dt><dd className="mono">{fp(tk?.index)}</dd></div><div><dt>Preço de marcação</dt><dd className="mono">{fp(tk?.mark)}</dd></div>
        <div><dt>Contratos em aberto</dt><dd className="mono">{fmtCompact(tk?.openInterestValue)} USDT</dd></div><div><dt>Volume 24h</dt><dd className="mono">{fmtCompact(tk?.turnover24h)} USDT</dd></div>
        <div><dt>Funding atual</dt><dd className={`mono ${(tk?.fundingRate ?? 0) >= 0 ? "up" : "dn"}`}>{tk?.fundingRate != null ? `${(tk.fundingRate * 100).toFixed(4)}%` : "—"}</dd></div><div><dt>Próximo funding em</dt><dd className="mono">{cd}</dd></div>
        <div><dt>Melhor compra / venda</dt><dd className="mono">{fp(tk?.bid1)} / {fp(tk?.ask1)}</dd></div><div><dt>Stream</dt><dd>{feedLabel}</dd></div></dl>}
    </div>);
  return (
    <div className="tt" data-view={view} data-ai={sub === "ai"}>
      <nav className="bx-top" aria-label="Produtos">
        <span className="on">Futuros</span><a href="/cfd" data-testid="sw-cfd">CFD/Forex</a><button type="button" onClick={openAi}><Icon name="sparkle" size={14} />IA</button><a href="/claude">Claude</a><a href="/oportunidades">Oportunidades</a>{admin && <a href="/bot">Bot</a>}<a href="/calls">Calls VIP</a>
      </nav>
      <div className="bx-sym">
        <button type="button" className="bx-symbtn" onClick={() => setPicker(true)} aria-haspopup="dialog" aria-label={`Trocar contrato (atual ${symbol})`} data-testid="bx-symbtn"><Coin symbol={symbol} size={30} /><b>{symbol}<span aria-hidden> ▾</span></b><small className="mt">{name} · Perpétuo</small></button>
        <span className={`tt-feed ${feedTone}`} role="status" aria-live="polite"><i />{feedLabel}</span>
        {acct && <AccountSwitch info={acct} compact />}
        <div className="bx-view" role="group" aria-label="Visão"><button type="button" aria-pressed={view === "chart"} onClick={() => setView("chart")} aria-label="Gráfico" data-testid="view-chart"><Icon name="candles" size={20} /></button><button type="button" aria-pressed={view === "trade"} onClick={() => setView("trade")} aria-label="Operar" data-testid="view-trade"><Icon name="form" size={20} /></button></div>
      </div>
      <header className="tt-top">
        <button type="button" className="tt-symbtn" onClick={() => setPicker(true)} aria-haspopup="dialog" aria-label={`Trocar contrato (atual ${symbol})`}>
          <Coin symbol={symbol} size={28} /><b>{inst?.base ?? symbol.replace(/USDT$/, "")}<span>USDT</span></b><span className="bd">Perpétuo</span><span aria-hidden>▾</span></button>
        {acct && <AccountSwitch info={acct} compact />}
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
        {conn?.exchange === "demo" && <span className="bd">Conta demo</span>}{conn && conn.exchange !== "demo" && <span className={`bd ${conn.env === "testnet" ? "" : "live"}`}>{conn.exchange === "binance" ? "Binance" : "Bybit"} · {conn.env === "testnet" ? "testnet" : "conta real"}</span>}
      </header>
      {catErr && <p className="note warn" role="alert">Não foi possível carregar o catálogo de contratos da Bybit agora. O gráfico continua funcionando para {symbol}.</p>}
      {conn?.exchange === "binance" && <p className="note">Os dados de mercado aqui são da Bybit. Sua conta é Binance: preços podem diferir levemente; o servidor valida tudo com os dados da Binance antes de enviar.</p>}
      <div className="tt-grid">
        {chartArea}
        <div className="tt-b"><div className="tt-bfull"><OrderBook book={stream.book} ticker={tk} tick={tick} trades={stream.trades} onPrice={(p) => setPicked(p)} /></div>
          <div className="tt-bside"><OrderBookSide book={stream.book} ticker={tk} tick={tick} base={name} countdown={cd} onPrice={(p) => setPicked(p)} onChart={() => setView("chart")} /></div></div>
        <div className="tt-c">{fromCall && <p className="call-note" role="status" data-testid="from-call"><span><b>Preenchido com a call.</b> Informe a quantidade e confira antes de enviar.</span><button type="button" className="bx-x" aria-label="Fechar aviso" onClick={() => setFromCall(false)}>✕</button></p>}<OrderForm inst={inst} ticker={tk} conn={conn} available={available} isolated={conn?.exchange === "demo" || !snap || isIsolated(snap.isolated, symbol)} pickedPrice={picked} onDraft={setDraft} onSent={() => setTimeout(loadSnap, 1200)} prefill={prefill} position={position} initialSide={side0} /></div>
        <div className="tt-d"><AccountPanel conn={conn} snap={snap} loading={snapLoading} error={snapErr} onRefresh={loadSnap} onSymbol={setSymbol} onAi={openAi} admin={admin} symbol={symbol} /></div>
      </div>
      <div className="bx-bar" data-testid="bx-bar"><button type="button" className="bx-bl" onClick={() => goTrade("long")}><span>Long</span><b className="mono">{fp(tk?.ask1 ?? tk?.last)}</b></button>
        <button type="button" className="bx-bq" onClick={() => setView("trade")}><span>Quantidade</span><b>{name}</b></button>
        <button type="button" className="bx-bs" onClick={() => goTrade("short")}><span>Short</span><b className="mono">{fp(tk?.bid1 ?? tk?.last)}</b></button></div>
      <p className="tt-src mt">Dados de mercado: Bybit v5 (WebSocket público). Futuros envolvem alto risco e podem gerar perdas maiores que o esperado; nada aqui é recomendação de investimento.</p>
      {picker && <><div className="tt-scrim" onClick={() => setPicker(false)} /><MarketPicker instruments={instruments} tickers={tickers} current={symbol} onPick={pick} onClose={() => setPicker(false)} onFavs={setFavs} /></>}
    </div>
  );
}
