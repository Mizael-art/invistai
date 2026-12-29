"use client";
import { useEffect, useRef, useState } from "react";
import { CandlestickSeries, ColorType, createChart, CrosshairMode, HistogramSeries, LineSeries, LineStyle, type IChartApi, type IPriceLine, type ISeriesApi, type UTCTimestamp } from "lightweight-charts";
import { LIVE, type ChartRead } from "@/lib/trading/chartRead";
import { AHEAD, drawRead } from "./drawRead";
import { barMs, boxIndex, type TradeBox } from "@/lib/tradeBox";
import { closedAhead, OPEN_AHEAD, TradePrimitive, type BoxData } from "./tradePrimitive";
import { decimals, ema, INTERVALS, type Candle, type IntervalKey } from "@/lib/futures/market";

export interface Level { price: number; kind: "entry" | "sl" | "tp" | "liq" | "draft-sl" | "draft-tp" | "draft-entry" | "draw"; label: string }
const COL: Record<Level["kind"], string> = { entry: "#60A5FA", sl: "#FF6474", tp: "#20C997", liq: "#FFC266", "draft-sl": "#FF6474", "draft-tp": "#20C997", "draft-entry": "#F5A623", draw: "#A6A098" };
/** Leitura da IA desenhada sobre as velas; `clock.t` (ms) só anda enquanto o gráfico está desenhando na tela, então nada é pulado em aparelho lento ou aba fechada. */
export interface Overlay { read: ChartRead; clock: { t: number }; hist?: { bars: number; all: { n: number } } | null; tag?: string }
const css = (v: string, f: string) => (typeof window === "undefined" ? f : getComputedStyle(document.documentElement).getPropertyValue(v).trim() || f);

/** Nível que o usuário arrasta pela etiqueta à esquerda do gráfico. */
export interface Handle { id: string; price: number; label: string; tone: "sl" | "tp" | "entry" }
/** Médias do gráfico: curtas (timing) e longas (tendência, as do Método TRADEON). */
const EMAS = [["#F5A623", 7], ["#60A5FA", 14], ["#C084FC", 28], ["#F472B6", 50], ["#E5E7EB", 200]] as const;
/** Gráfico de velas reais (Bybit) com volume, EMA 7/14/28 e 50/200, linhas de posição/stop/alvo/liquidação e linhas horizontais desenhadas pelo usuário.
 *  Rolando para a esquerda carrega o histórico anterior. */
export function Chart({ symbol, interval, onInterval, tick, last, levels, onPickPrice, drawMode = false, onDraw, handles, onHandle, overlay = null, onClearOverlay, trade = null, focus = 0, who = null, soft = false }: {
  symbol: string; interval: IntervalKey; onInterval: (i: IntervalKey) => void; tick: number; last: Candle | null; levels: Level[];
  onPickPrice?: (p: number) => void; drawMode?: boolean; onDraw?: (p: number) => void; handles?: Handle[]; onHandle?: (id: string, price: number) => void;
  overlay?: Overlay | null; onClearOverlay?: () => void;
  /** trade para mostrar como caixa de ganho e perda; `focus` muda para centralizar de novo */ trade?: TradeBox | null; focus?: number; who?: BoxData["who"]; soft?: boolean;
}) {
  const box = useRef<HTMLDivElement>(null); const chart = useRef<IChartApi | null>(null);
  const cs = useRef<ISeriesApi<"Candlestick"> | null>(null); const vs = useRef<ISeriesApi<"Histogram"> | null>(null); const es = useRef<ISeriesApi<"Line">[]>([]);
  // o gráfico só sabe escrever a hora de Londres: as velas entram já no relógio do aparelho (menos no diário, que é por data)
  const shift = useRef(0); const sec = (ms: number) => (Math.floor(ms / 1000) + shift.current) as UTCTimestamp;
  const data = useRef<Candle[]>([]); const lines = useRef<IPriceLine[]>([]); const loadingOld = useRef(false); const noMore = useRef(false);
  const [state, setState] = useState<"loading" | "ok" | "error">("loading"); const [showEma, setShowEma] = useState(!trade || soft); const [showLong, setShowLong] = useState(true); const emaOn = (k: number) => (k < 3 ? showEma : showLong); const [showVol, setShowVol] = useState(true);
  const [free, setFree] = useState(false); const auto = () => { chart.current?.priceScale("right").applyOptions({ autoScale: true }); setFree(false); };
  const [ohlc, setOhlc] = useState<Candle | null>(null);
  const cb = useRef({ onPickPrice, drawMode, onDraw }); cb.current = { onPickPrice, drawMode, onDraw };

  // etiquetas arrastáveis: a posição acompanha a escala; com uma sendo arrastada, a escala fica parada
  const hs = useRef<Handle[]>([]); hs.current = handles ?? []; const els = useRef(new Map<string, HTMLElement>()); const drag = useRef<string | null>(null); const frozen = useRef<number[] | null>(null); const hasHandles = !!handles;
  useEffect(() => {
    if (!hasHandles) return; let id = 0;
    const loop = () => { for (const h of hs.current) { const el = els.current.get(h.id); if (!el) continue; const y = cs.current?.priceToCoordinate(h.price); const ok = y != null && y >= 0 && y <= (box.current?.clientHeight ?? 0) - 24; el.style.visibility = ok ? "visible" : "hidden"; if (ok) el.style.transform = `translateY(${y}px)`; } id = requestAnimationFrame(loop); };
    id = requestAnimationFrame(loop); return () => cancelAnimationFrame(id);
  }, [hasHandles]);
  const hKey = hs.current.map((h) => h.price).join();
  useEffect(() => { if (hasHandles && !drag.current) cs.current?.applyOptions({}); }, [hKey, hasHandles]);
  const moveTo = (e: React.PointerEvent) => { const r = box.current?.getBoundingClientRect(); if (!r || !drag.current) return; const p = cs.current?.coordinateToPrice(Math.min(Math.max(e.clientY - r.top, 2), r.height - 28)); if (p != null && p > 0) onHandle?.(drag.current, p); };

  // caixa do trade: desenhada pelo próprio gráfico, então acompanha zoom e arrasto sem custo extra
  const bx = useRef<BoxData | null>(null); bx.current = trade ? { box: trade, candles: data.current, bar: barMs(interval), dp: decimals(tick), text: css("--text-primary", "#F4FAF7"), bg: css("--surface", "#0A0E0D"), who, soft } : null; const prim = useRef<TradePrimitive | null>(null);
  const frame = () => { const b = bx.current, d = data.current, c = chart.current; if (!b || !c || !d.length) return; const last = d.length - 1, i0 = Math.max(boxIndex(d, b.box.openedAt, b.bar), 0), ie = b.box.closedAt ? boxIndex(d, b.box.closedAt, b.bar) : last, i1 = ie + (b.box.closedAt ? closedAhead(ie - i0) : OPEN_AHEAD), n = i1 - i0, pad = Math.max(8, n * 0.35, (36 - n) / 2); auto(); c.timeScale().setVisibleLogicalRange({ from: i0 - pad, to: i1 + pad * 0.4 }); };
  useEffect(() => { const s = cs.current; if (!s || !trade || state !== "ok") return; const p = new TradePrimitive(() => (bx.current ? { ...bx.current, candles: data.current } : null)); prim.current = p; s.attachPrimitive(p); return () => { prim.current = null; try { s.detachPrimitive(p); } catch { /* gráfico já removido */ } }; }, [trade, state]);
  useEffect(() => { if (trade && !soft && state === "ok") frame(); /* eslint-disable-next-line react-hooks/exhaustive-deps */ }, [trade?.openedAt, trade?.entry, focus, soft, state]);

  // desenhos da IA: tela transparente por cima, redesenhada só quando algo muda (animação, zoom, preço)
  const ov = useRef<Overlay | null>(null); ov.current = overlay && overlay.read.symbol === symbol && overlay.read.interval === interval ? overlay : null; const cvs = useRef<HTMLCanvasElement>(null); const [drawn, setDrawn] = useState(false); const hasOv = !!ov.current && state === "ok"; const emaWas = useRef<boolean | null>(null);
  const ovPrices = () => { const x = ov.current?.read; if (!x) return []; const up = x.liquidity.filter((l) => !l.sweptAt && l.side === "buy").map((l) => l.price), dn = x.liquidity.filter((l) => !l.sweptAt && l.side === "sell").map((l) => l.price); const near = [Math.min(...up), Math.max(...dn)].filter((v) => Number.isFinite(v) && Math.abs(v - x.price) < 8 * x.atr); return [...near, ...(x.idea ? [x.idea.stop, x.idea.target] : [])]; };
  useEffect(() => {
    if (!hasOv) { cs.current?.applyOptions({}); if (emaWas.current !== null) { setShowEma(emaWas.current); emaWas.current = null; } return; }
    const o = ov.current!, d = data.current, c = chart.current, cv = cvs.current; if (!c || !cv) return; setDrawn(false);
    if (emaWas.current === null) { emaWas.current = showEma; setShowEma(false); }
    const at = (t: number) => { let a = 0, b = d.length - 1; const arr = data.current; b = arr.length - 1; while (a < b) { const m = (a + b + 1) >> 1; if (arr[m].t <= t) a = m; else b = m - 1; } return a; };
    // enquadra as marcações e deixa espaço à direita para o caminho projetado
    const L = at(o.read.asOf), W = box.current?.clientWidth ?? 400, bars = Math.max(40, Math.min(110, Math.round(W / 7) - AHEAD)); auto(); cs.current?.applyOptions({}); c.timeScale().setVisibleLogicalRange({ from: L - bars, to: L + AHEAD });
    let id = 0, sig = "", over = false, prev = 0; const ctx = cv.getContext("2d")!;
    const loop = (now: number) => {
      id = requestAnimationFrame(loop); const s = cs.current, ts = c.timeScale(); if (!s) return; if (prev && !document.hidden) o.clock.t += Math.min(100, now - prev); prev = now; const t = o.clock.t, end = t > LIVE.over; const w = (box.current?.clientWidth ?? 0) - c.priceScale("right").width(), h = (box.current?.clientHeight ?? 0) - ts.height(); if (w <= 0 || h <= 0) return;
      const k = [w, h, ts.logicalToCoordinate(0 as never), ts.logicalToCoordinate(100 as never), s.priceToCoordinate(o.read.price), s.priceToCoordinate(o.read.range.high * 1.01), data.current.length, end ? "end" : t].join(); if (k === sig) return; sig = k;
      const dpr = Math.min(3, window.devicePixelRatio || 1); if (cv.width !== Math.round(w * dpr) || cv.height !== Math.round(h * dpr)) { cv.width = Math.round(w * dpr); cv.height = Math.round(h * dpr); cv.style.width = `${w}px`; cv.style.height = `${h}px`; }
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0); ctx.clearRect(0, 0, w, h);
      // índice fracionário: o gráfico só converte inteiros, então a distância entre velas é medida
      const x0 = ts.logicalToCoordinate(0 as never), x1 = ts.logicalToCoordinate(100 as never);
      drawRead(ctx, o.read, end ? 1e9 : t, { w, h, x: (n) => (x0 == null || x1 == null ? null : x0 + ((x1 - x0) * n) / 100), y: (p) => s.priceToCoordinate(p), idx: at, close: (n) => data.current[n]?.c ?? null, text: css("--text-primary", "#F4FAF7"), bg: css("--surface", "#0A0E0D"), tag: o.tag ?? "IA TRADEON" });
      if (end && !over) { over = true; setDrawn(true); }
    };
    id = requestAnimationFrame(loop); return () => { cancelAnimationFrame(id); ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.clearRect(0, 0, cv.width, cv.height); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [hasOv, overlay]);

  // cria o gráfico uma vez
  useEffect(() => {
    if (!box.current) return;
    const c = createChart(box.current, { autoSize: true, layout: { background: { type: ColorType.Solid, color: "transparent" }, textColor: css("--text-secondary", "#A6A098"), fontSize: 11, attributionLogo: false },
      grid: { vertLines: { color: css("--chart-grid", "rgba(244,241,234,.06)") }, horzLines: { color: css("--chart-grid", "rgba(244,241,234,.06)") } },
      crosshair: { mode: CrosshairMode.Normal }, rightPriceScale: { borderColor: css("--border", "#2A292C") }, timeScale: { borderColor: css("--border", "#2A292C"), timeVisible: true, secondsVisible: false, rightOffset: 6 },
      localization: { locale: "pt-BR" },
      // no celular, arrastar para cima/baixo rola a página (não o gráfico); arrasto horizontal e pinça seguem no gráfico
      handleScroll: { mouseWheel: true, pressedMouseMove: true, horzTouchDrag: true, vertTouchDrag: false }, handleScale: { mouseWheel: true, pinch: true, axisPressedMouseMove: { time: true, price: true }, axisDoubleClickReset: { time: true, price: true } } });
    cs.current = c.addSeries(CandlestickSeries, { upColor: css("--positive", "#20C997"), downColor: css("--negative", "#FF6474"), borderVisible: false, wickUpColor: css("--positive", "#20C997"), wickDownColor: css("--negative", "#FF6474") });
    // a escala sempre mostra também os níveis marcados
    cs.current.applyOptions({ autoscaleInfoProvider: (orig: () => { priceRange: { minValue: number; maxValue: number } | null } | null) => { const o = orig(); const p = [...(frozen.current ?? hs.current.map((h) => h.price)), ...ovPrices()]; if (!o?.priceRange || !p.length) return o; return { ...o, priceRange: { minValue: Math.min(o.priceRange.minValue, ...p), maxValue: Math.max(o.priceRange.maxValue, ...p) } }; } });
    vs.current = c.addSeries(HistogramSeries, { priceFormat: { type: "volume" }, priceScaleId: "vol", lastValueVisible: false, priceLineVisible: false });
    c.priceScale("vol").applyOptions({ scaleMargins: { top: 0.82, bottom: 0 } });
    es.current = EMAS.map(([color, n]) => c.addSeries(LineSeries, { color, lineWidth: n >= 50 ? 2 : 1, lastValueVisible: false, priceLineVisible: false, crosshairMarkerVisible: false }));
    c.subscribeCrosshairMove((p) => { const d = p.time ? data.current.find((x) => sec(x.t) === p.time) : null; setOhlc(d ?? data.current.at(-1) ?? null); });
    c.subscribeClick((p) => { if (p.point && cs.current) { const price = cs.current.coordinateToPrice(p.point.y); if (price === null) return; if (cb.current.drawMode) cb.current.onDraw?.(price); else cb.current.onPickPrice?.(price); } });
    chart.current = c;
    // como na corretora: arrastar a régua de preço achata/estica, e arrastar o gráfico (mouse) move em qualquer direção. Clique duplo na régua ou "Auto" volta ao normal.
    const el = box.current, ps = c.priceScale("right"); let y0: number | null = null, was = true;
    const isAuto = () => ps.options().autoScale; const down = (e: PointerEvent) => { if (e.pointerType !== "mouse" || e.button !== 0) { y0 = null; return; } const r = el.getBoundingClientRect(); was = isAuto(); y0 = e.clientY; if (e.clientX - r.left < r.width - ps.width() && e.clientY - r.top < r.height - c.timeScale().height()) ps.applyOptions({ autoScale: false }); };
    const up = (e: PointerEvent) => { if (y0 !== null && was && Math.abs(e.clientY - y0) < 8) ps.applyOptions({ autoScale: true }); y0 = null; setTimeout(() => setFree(!isAuto()), 0); };
    el.addEventListener("pointerdown", down, true); window.addEventListener("pointerup", up); const dbl = () => setTimeout(() => setFree(!isAuto()), 0); el.addEventListener("dblclick", dbl); el.addEventListener("touchend", dbl);
    return () => { el.removeEventListener("pointerdown", down, true); window.removeEventListener("pointerup", up); el.removeEventListener("dblclick", dbl); el.removeEventListener("touchend", dbl); c.remove(); chart.current = null; };
  }, []);

  const paint = () => {
    const d = data.current; if (!cs.current || !vs.current) return;
    cs.current.setData(d.map((x) => ({ time: sec(x.t), open: x.o, high: x.h, low: x.l, close: x.c })));
    vs.current.setData(showVol ? d.map((x) => ({ time: sec(x.t), value: x.v, color: x.c >= x.o ? "rgba(32,201,151,.35)" : "rgba(255,100,116,.35)" })) : []);
    const closes = d.map((x) => x.c);
    EMAS.forEach(([, len], i) => { const e = ema(closes, len); es.current[i]?.setData(emaOn(i) ? d.flatMap((x, j) => (e[j] === null ? [] : [{ time: sec(x.t), value: e[j] as number }])) : []); });
  };

  // carrega histórico ao trocar de contrato/tempo
  useEffect(() => {
    let off = false; auto(); setState("loading"); data.current = []; noMore.current = false; shift.current = interval === "D" ? 0 : -new Date().getTimezoneOffset() * 60;
    const dp = decimals(tick); cs.current?.applyOptions({ priceFormat: { type: "price", precision: dp, minMove: tick || 0.01 } });
    fetch(`/api/futures/kline?symbol=${symbol}&interval=${interval}&limit=500`).then((r) => (r.ok ? r.json() : Promise.reject())).then(async (j: { candles: Candle[] }) => {
      // trade antigo: busca velas até a hora em que ele abriu (no máximo mais 4 páginas)
      const from = bx.current?.soft ? undefined : bx.current?.box.openedAt; let all = j.candles;
      for (let k = 0; from && k < 4 && !off && all.length && all[0].t > from - 20 * barMs(interval); k++) { const o = await fetch(`/api/futures/kline?symbol=${symbol}&interval=${interval}&limit=500&end=${all[0].t - 1}`).then((x) => x.json()).catch(() => ({})) as { candles?: Candle[] }, older = (o.candles ?? []).filter((c) => c.t < all[0].t); if (!older.length) break; all = [...older, ...all]; }
      if (off) return; data.current = all; paint(); chart.current?.timeScale().scrollToRealTime(); setOhlc(all.at(-1) ?? null); setState(all.length ? "ok" : "error");
    }).catch(() => !off && setState("error"));
    const ts = chart.current?.timeScale();
    const onRange = (r: { from: number; to: number } | null) => {
      if (!r || r.from > 20 || loadingOld.current || noMore.current || !data.current.length) return; loadingOld.current = true;
      const end = data.current[0].t - 1;
      fetch(`/api/futures/kline?symbol=${symbol}&interval=${interval}&limit=500&end=${end}`).then((x) => x.json()).then((j: { candles?: Candle[] }) => {
        const older = (j.candles ?? []).filter((c) => c.t < data.current[0].t); if (!older.length) { noMore.current = true; return; }
        data.current = [...older, ...data.current]; paint();
      }).finally(() => { loadingOld.current = false; });
    };
    ts?.subscribeVisibleLogicalRangeChange(onRange);
    return () => { off = true; ts?.unsubscribeVisibleLogicalRangeChange(onRange); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [symbol, interval, tick]);

  useEffect(() => { paint(); /* eslint-disable-next-line react-hooks/exhaustive-deps */ }, [showEma, showLong, showVol]);

  // vela ao vivo
  useEffect(() => {
    if (!last || !cs.current || !data.current.length) return; const d = data.current; const tail = d.at(-1)!;
    if (last.t < tail.t) return; if (last.t === tail.t) d[d.length - 1] = last; else d.push(last);
    cs.current.update({ time: sec(last.t), open: last.o, high: last.h, low: last.l, close: last.c });
    prim.current?.refresh();
    if (showVol) vs.current?.update({ time: sec(last.t), value: last.v, color: last.c >= last.o ? "rgba(32,201,151,.35)" : "rgba(255,100,116,.35)" });
    if (showEma || showLong) { const closes = d.map((x) => x.c); EMAS.forEach(([, len], i) => { if (!emaOn(i)) return; const v = ema(closes, len).at(-1); if (v != null) es.current[i]?.update({ time: sec(last.t), value: v }); }); }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [last, showEma, showLong, showVol]);

  // linhas de nível
  useEffect(() => {
    const s = cs.current; if (!s) return; lines.current.forEach((l) => s.removePriceLine(l));
    lines.current = levels.filter((l) => Number.isFinite(l.price) && l.price > 0).map((l) => s.createPriceLine({ price: l.price, color: COL[l.kind], lineWidth: 1, lineStyle: l.kind.startsWith("draft") || l.kind === "draw" ? LineStyle.Dashed : LineStyle.Solid, axisLabelVisible: true, title: l.label }));
  }, [levels, state]);

  const dp = decimals(tick); const f = (v: number) => v.toLocaleString("pt-BR", { minimumFractionDigits: dp, maximumFractionDigits: dp });
  return (
    <section className="tt-chart" aria-label={`Gráfico ${symbol}`}>
      <div className="tt-cbar">
        <div className="seg" role="group" aria-label="Tempo gráfico">{INTERVALS.map((i) => <button key={i.key} type="button" aria-pressed={interval === i.key} onClick={() => onInterval(i.key)}>{i.label}</button>)}</div>
        <div className="tt-ctools">
          <button type="button" className="chip" aria-pressed={showEma} onClick={() => setShowEma((v) => !v)}>EMA 7/14/28</button>
          <button type="button" className="chip" aria-pressed={showLong} onClick={() => setShowLong((v) => !v)} title="Médias de tendência do Método TRADEON">EMA 50/200</button>
          <button type="button" className="chip" aria-pressed={showVol} onClick={() => setShowVol((v) => !v)}>Volume</button>
          {onDraw && <button type="button" className="chip" aria-pressed={drawMode} onClick={() => cb.current.onDraw?.(NaN)} title="Clique no gráfico para marcar uma linha horizontal">Linha</button>}
        </div>
      </div>
      {ohlc && <div className="tt-ohlc mono" aria-live="off">A <b>{f(ohlc.o)}</b> M <b>{f(ohlc.h)}</b> m <b>{f(ohlc.l)}</b> F <b className={ohlc.c >= ohlc.o ? "up" : "dn"}>{f(ohlc.c)}</b>
</div>}
      {(showEma || showLong) && ohlc && (() => { const d = data.current; const j = d.findIndex((x) => x.t === ohlc.t); const cl = d.slice(0, j + 1).map((x) => x.c);
        return <div className="tt-ema mono" aria-label="Médias móveis exponenciais">{EMAS.map(([col, n], k) => { if (!emaOn(k)) return null; const v = cl.length >= n ? ema(cl, n).at(-1) ?? null : null; return <span key={n} style={{ color: n === 200 ? "var(--tx)" : col }}>EMA{n}: {v === null ? "—" : f(v)}</span>; })}</div>; })()}
      <div className="tt-cvw"><div ref={box} className="tt-cv" data-state={state} />
        {overlay && <canvas ref={cvs} className="aic-ov" data-testid="ai-draw" data-tag={overlay.tag} data-on={hasOv} data-done={hasOv && drawn} aria-hidden="true" />}
        {hasOv && !drawn && <button type="button" className="aic-ovx" onClick={() => { ov.current!.clock.t = 1e9; }} data-testid="ai-skip">Pular animação</button>}
        {hasOv && drawn && onClearOverlay && <button type="button" className="aic-ovx" onClick={onClearOverlay} data-testid="ai-clear">Limpar desenhos da IA <span aria-hidden>✕</span></button>}
        {free && <button type="button" className="tt-auto" onClick={auto} data-testid="chart-auto" title="Voltar a escala de preço ao automático">Auto</button>}
        {handles?.map((h) => <span key={h.id} ref={(el) => { if (el) els.current.set(h.id, el); else els.current.delete(h.id); }} className={`tt-hd ${h.tone}`} data-testid={`hd-${h.id}`} aria-hidden="true"
          onPointerDown={(e) => { e.preventDefault(); frozen.current = hs.current.map((x) => x.price); drag.current = h.id; e.currentTarget.setPointerCapture(e.pointerId); }}
          onPointerMove={moveTo} onPointerUp={() => { drag.current = null; frozen.current = null; }} onPointerCancel={() => { drag.current = null; frozen.current = null; }}><b>{h.label}</b><i>↕</i></span>)}</div>
      {state === "loading" && <div className="tt-cover">Carregando velas da Bybit…</div>}
      {state === "error" && <div className="tt-cover" role="alert">Não foi possível carregar as velas deste contrato agora.</div>}
    </section>
  );
}
