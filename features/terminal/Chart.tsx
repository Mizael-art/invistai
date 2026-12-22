"use client";
import { useEffect, useRef, useState } from "react";
import { CandlestickSeries, ColorType, createChart, CrosshairMode, HistogramSeries, LineSeries, LineStyle, type IChartApi, type IPriceLine, type ISeriesApi, type UTCTimestamp } from "lightweight-charts";
import { decimals, ema, INTERVALS, type Candle, type IntervalKey } from "@/lib/futures/market";

export interface Level { price: number; kind: "entry" | "sl" | "tp" | "liq" | "draft-sl" | "draft-tp" | "draft-entry" | "draw"; label: string }
const COL: Record<Level["kind"], string> = { entry: "#60A5FA", sl: "#FF6474", tp: "#20C997", liq: "#FFC266", "draft-sl": "#FF6474", "draft-tp": "#20C997", "draft-entry": "#F5A623", draw: "#A6A098" };
const css = (v: string, f: string) => (typeof window === "undefined" ? f : getComputedStyle(document.documentElement).getPropertyValue(v).trim() || f);
const sec = (ms: number) => Math.floor(ms / 1000) as UTCTimestamp;

/** Gráfico de velas reais (Bybit) com volume, EMA 7/14/28, linhas de posição/stop/alvo/liquidação e linhas horizontais desenhadas pelo usuário.
 *  Rolando para a esquerda carrega o histórico anterior. */
export function Chart({ symbol, interval, onInterval, tick, last, levels, onPickPrice, drawMode, onDraw }: {
  symbol: string; interval: IntervalKey; onInterval: (i: IntervalKey) => void; tick: number; last: Candle | null; levels: Level[];
  onPickPrice?: (p: number) => void; drawMode: boolean; onDraw: (p: number) => void;
}) {
  const box = useRef<HTMLDivElement>(null); const chart = useRef<IChartApi | null>(null);
  const cs = useRef<ISeriesApi<"Candlestick"> | null>(null); const vs = useRef<ISeriesApi<"Histogram"> | null>(null); const es = useRef<ISeriesApi<"Line">[]>([]);
  const data = useRef<Candle[]>([]); const lines = useRef<IPriceLine[]>([]); const loadingOld = useRef(false); const noMore = useRef(false);
  const [state, setState] = useState<"loading" | "ok" | "error">("loading"); const [showEma, setShowEma] = useState(true); const [showVol, setShowVol] = useState(true);
  const [ohlc, setOhlc] = useState<Candle | null>(null);
  const cb = useRef({ onPickPrice, drawMode, onDraw }); cb.current = { onPickPrice, drawMode, onDraw };

  // cria o gráfico uma vez
  useEffect(() => {
    if (!box.current) return;
    const c = createChart(box.current, { autoSize: true, layout: { background: { type: ColorType.Solid, color: "transparent" }, textColor: css("--text-secondary", "#A6A098"), fontSize: 11, attributionLogo: false },
      grid: { vertLines: { color: css("--chart-grid", "rgba(244,241,234,.06)") }, horzLines: { color: css("--chart-grid", "rgba(244,241,234,.06)") } },
      crosshair: { mode: CrosshairMode.Normal }, rightPriceScale: { borderColor: css("--border", "#2A292C") }, timeScale: { borderColor: css("--border", "#2A292C"), timeVisible: true, secondsVisible: false, rightOffset: 6 },
      localization: { locale: "pt-BR" },
      // no celular, arrastar para cima/baixo rola a página (não o gráfico); arrasto horizontal e pinça seguem no gráfico
      handleScroll: { mouseWheel: true, pressedMouseMove: true, horzTouchDrag: true, vertTouchDrag: false }, handleScale: { mouseWheel: true, pinch: true, axisPressedMouseMove: { time: true, price: false } } });
    cs.current = c.addSeries(CandlestickSeries, { upColor: css("--positive", "#20C997"), downColor: css("--negative", "#FF6474"), borderVisible: false, wickUpColor: css("--positive", "#20C997"), wickDownColor: css("--negative", "#FF6474") });
    vs.current = c.addSeries(HistogramSeries, { priceFormat: { type: "volume" }, priceScaleId: "vol", lastValueVisible: false, priceLineVisible: false });
    c.priceScale("vol").applyOptions({ scaleMargins: { top: 0.82, bottom: 0 } });
    es.current = [["#F5A623", 7], ["#60A5FA", 14], ["#C084FC", 28]].map(([color]) => c.addSeries(LineSeries, { color: color as string, lineWidth: 1, lastValueVisible: false, priceLineVisible: false, crosshairMarkerVisible: false }));
    c.subscribeCrosshairMove((p) => { const d = p.time ? data.current.find((x) => sec(x.t) === p.time) : null; setOhlc(d ?? data.current.at(-1) ?? null); });
    c.subscribeClick((p) => { if (p.point && cs.current) { const price = cs.current.coordinateToPrice(p.point.y); if (price === null) return; if (cb.current.drawMode) cb.current.onDraw(price); else cb.current.onPickPrice?.(price); } });
    chart.current = c;
    return () => { c.remove(); chart.current = null; };
  }, []);

  const paint = () => {
    const d = data.current; if (!cs.current || !vs.current) return;
    cs.current.setData(d.map((x) => ({ time: sec(x.t), open: x.o, high: x.h, low: x.l, close: x.c })));
    vs.current.setData(showVol ? d.map((x) => ({ time: sec(x.t), value: x.v, color: x.c >= x.o ? "rgba(32,201,151,.35)" : "rgba(255,100,116,.35)" })) : []);
    const closes = d.map((x) => x.c);
    [7, 14, 28].forEach((len, i) => { const e = ema(closes, len); es.current[i]?.setData(showEma ? d.flatMap((x, j) => (e[j] === null ? [] : [{ time: sec(x.t), value: e[j] as number }])) : []); });
  };

  // carrega histórico ao trocar de contrato/tempo
  useEffect(() => {
    let off = false; setState("loading"); data.current = []; noMore.current = false;
    const dp = decimals(tick); cs.current?.applyOptions({ priceFormat: { type: "price", precision: dp, minMove: tick || 0.01 } });
    fetch(`/api/futures/kline?symbol=${symbol}&interval=${interval}&limit=500`).then((r) => (r.ok ? r.json() : Promise.reject())).then((j: { candles: Candle[] }) => {
      if (off) return; data.current = j.candles; paint(); chart.current?.timeScale().scrollToRealTime(); setOhlc(j.candles.at(-1) ?? null); setState(j.candles.length ? "ok" : "error");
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

  useEffect(() => { paint(); /* eslint-disable-next-line react-hooks/exhaustive-deps */ }, [showEma, showVol]);

  // vela ao vivo
  useEffect(() => {
    if (!last || !cs.current || !data.current.length) return; const d = data.current; const tail = d.at(-1)!;
    if (last.t < tail.t) return; if (last.t === tail.t) d[d.length - 1] = last; else d.push(last);
    cs.current.update({ time: sec(last.t), open: last.o, high: last.h, low: last.l, close: last.c });
    if (showVol) vs.current?.update({ time: sec(last.t), value: last.v, color: last.c >= last.o ? "rgba(32,201,151,.35)" : "rgba(255,100,116,.35)" });
    if (showEma) { const closes = d.map((x) => x.c); [7, 14, 28].forEach((len, i) => { const v = ema(closes, len).at(-1); if (v != null) es.current[i]?.update({ time: sec(last.t), value: v }); }); }
  }, [last, showEma, showVol]);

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
          <button type="button" className="chip" aria-pressed={showVol} onClick={() => setShowVol((v) => !v)}>Volume</button>
          <button type="button" className="chip" aria-pressed={drawMode} onClick={() => cb.current.onDraw(NaN)} title="Clique no gráfico para marcar uma linha horizontal">Linha</button>
        </div>
      </div>
      {ohlc && <div className="tt-ohlc mono" aria-live="off">A <b>{f(ohlc.o)}</b> M <b>{f(ohlc.h)}</b> m <b>{f(ohlc.l)}</b> F <b className={ohlc.c >= ohlc.o ? "up" : "dn"}>{f(ohlc.c)}</b>
</div>}
      {showEma && ohlc && (() => { const d = data.current; const j = d.findIndex((x) => x.t === ohlc.t); const cl = d.slice(0, j + 1).map((x) => x.c);
        const v = [7, 14, 28].map((n) => (cl.length >= n ? ema(cl, n).at(-1) ?? null : null));
        return <div className="tt-ema mono" aria-label="Médias móveis exponenciais">{[["#F5A623", 7], ["#60A5FA", 14], ["#C084FC", 28]].map(([col, n], k) => <span key={n} style={{ color: col as string }}>EMA{n}: {v[k] == null ? "—" : f(v[k] as number)}</span>)}</div>; })()}
      <div ref={box} className="tt-cv" data-state={state} />
      {state === "loading" && <div className="tt-cover">Carregando velas da Bybit…</div>}
      {state === "error" && <div className="tt-cover" role="alert">Não foi possível carregar as velas deste contrato agora.</div>}
    </section>
  );
}
