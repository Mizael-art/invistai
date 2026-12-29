import type { AutoscaleInfo, IChartApi, IPrimitivePaneRenderer, IPrimitivePaneView, ISeriesApi, ISeriesPrimitive, Logical, SeriesAttachedParameter, Time } from "lightweight-charts";
import { BARS, GAP, MARK_W, WORD, WORD_AI, WORD_W } from "@/components/ui/brand";
import { boxIndex, gain, type TradeBox } from "@/lib/tradeBox";
import type { Candle } from "@/lib/futures/market";

export interface BoxData { box: TradeBox; candles: Candle[]; bar: number; dp: number; text: string; bg: string; /** nome do método, no fundo da caixa */ who: string | null; /** apareceu sozinho: não mexe na escala nem no enquadramento */ soft: boolean }
/** Quantas velas a caixa de um trade aberto avança à direita do preço. */
export const OPEN_AHEAD = 12;
/** Quanto a parte clara passa do fechamento, para a parte forte marcar a hora exata da saída. */
export const closedAhead = (bars: number) => Math.max(3, Math.round(bars * 0.35));
const UP = "8,153,129", DN = "242,54,69", pc = (v: number) => `${v >= 0 ? "+" : "−"}${Math.abs(v).toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}%`;
let logo: { bars: Path2D[]; word: Path2D; ai: Path2D } | null = null;

/** Caixa de trade no estilo clássico: verde do lado do ganho, vermelho do lado da perda, e a parte forte mostrando o que o preço andou. As zonas ficam atrás das velas. */
export class TradePrimitive implements ISeriesPrimitive<Time> {
  private chart: IChartApi | null = null; private series: ISeriesApi<"Candlestick"> | null = null; private ask: (() => void) | null = null;
  constructor(private read: () => BoxData | null) {}
  attached(p: SeriesAttachedParameter<Time>) { this.chart = p.chart as unknown as IChartApi; this.series = p.series as ISeriesApi<"Candlestick">; this.ask = p.requestUpdate; }
  detached() { this.chart = this.series = this.ask = null; }
  refresh() { this.ask?.(); }
  private span() {
    const d = this.read(); if (!d?.candles.length) return null; const b = d.box, last = d.candles.length - 1, i0 = boxIndex(d.candles, b.openedAt, d.bar), closed = b.closedAt !== null, i1 = Math.max(closed ? boxIndex(d.candles, b.closedAt!, d.bar) : last, i0 + (closed ? 1 : 0)), end = closed ? b.exit! : d.candles[last].c;
    // sem alvo fixo a área verde é só ilustrativa: duas vezes a distância do stop
    return { d, closed, i0, i1, end, right: closed ? i1 + closedAhead(i1 - i0) : last + OPEN_AHEAD, top: b.target ?? b.entry + 2 * (b.entry - b.stop) };
  }
  autoscaleInfo(from: Logical, to: Logical): AutoscaleInfo | null { const s = this.span(); if (!s || s.d.soft || s.right < from || s.i0 > to) return null; const p = [s.d.box.entry, s.d.box.stop, s.end, s.top]; return { priceRange: { minValue: Math.min(...p), maxValue: Math.max(...p) } }; }
  private geo() {
    const s = this.span(), c = this.chart, q = this.series; if (!s || !c || !q) return null; const ts = c.timeScale(), a = ts.logicalToCoordinate(0 as Logical), z = ts.logicalToCoordinate(100 as Logical), y = (p: number) => q.priceToCoordinate(p); if (a === null || z === null) return null;
    const x = (n: number) => a + ((z - a) * n) / 100, b = s.d.box, e = y(b.entry), st = y(b.stop), en = y(s.end), ta = y(s.top); if (e === null || st === null || en === null || ta === null) return null;
    return { ...s, b, x0: x(s.i0), x1: x(s.i1), xr: x(s.right), e, st, en, ta, tr: b.trail && Math.abs(b.trail - b.stop) / b.stop > 1e-6 ? y(b.trail) : null, win: gain(b, s.end) >= 0 };
  }
  private zones: IPrimitivePaneRenderer = { draw: (t) => t.useMediaCoordinateSpace(({ context: k, mediaSize: m }) => {
    const g = this.geo(); if (!g || g.xr < 0 || g.x0 > m.width) return; const box = (x1: number, y0: number, y1: number, c: string) => { k.fillStyle = c; k.fillRect(g.x0, Math.min(y0, y1), x1 - g.x0, Math.abs(y1 - y0)); };
    box(g.xr, g.e, g.ta, `rgba(${UP},.24)`); box(g.xr, g.e, g.st, `rgba(${DN},.24)`); box(g.closed ? g.x1 : g.xr, g.e, g.en, `rgba(${g.win ? UP : DN},.34)`);
    this.mark(k, m, g);
    const line = (y: number, c: string, d: number[] = []) => { k.strokeStyle = c; k.lineWidth = 1; k.setLineDash(d); k.beginPath(); k.moveTo(g.x0, y); k.lineTo(g.xr, y); k.stroke(); k.setLineDash([]); };
    line(g.ta, `rgba(${UP},.7)`); line(g.st, `rgba(${DN},.55)`); k.globalAlpha = 0.6; line(g.e, g.d.text); if (g.tr !== null) line(g.tr, g.d.text, [2, 3]); k.globalAlpha = 1;
  }) };
  /** Marca d'água: logo TradeonAI e o método embaixo, na zona com mais espaço livre (a do preço vale menos, porque as velas passam por cima). */
  private mark(k: CanvasRenderingContext2D, m: { width: number; height: number }, g: { x0: number; xr: number; e: number; st: number; en: number; ta: number; d: BoxData }) {
    if (typeof Path2D === "undefined") return; logo ??= { bars: BARS.map((d) => new Path2D(d)), word: new Path2D(WORD), ai: new Path2D(WORD_AI) };
    const a = Math.max(0, g.x0), z = Math.min(m.width, g.xr), side = (q: number) => [Math.max(0, Math.min(g.e, q)), Math.min(m.height, Math.max(g.e, q))], up = side(g.ta), dn = side(g.st), busy = (g.en - g.e) * (g.st - g.e) > 0, [top, low] = (up[1] - up[0]) * (busy ? 1 : 0.6) >= (dn[1] - dn[0]) * (busy ? 0.6 : 1) ? up : dn, W = MARK_W + GAP + WORD_W, who = g.d.who, w = Math.min((z - a) * 0.72, ((low - top) * 0.6 * W) / (who ? 330 : 200), 330), s = w / W, h = 200 * s, fs = h * 0.5, all = h + (who ? fs * 1.45 : 0); if (w < 64) return;
    k.save(); k.globalAlpha = 0.24; k.fillStyle = g.d.text; k.translate((a + z) / 2 - w / 2, (top + low) / 2 - all / 2); k.save(); k.scale(s, s); for (const p of logo.bars) k.fill(p); k.translate(MARK_W + GAP, 0); k.fill(logo.word); k.fill(logo.ai); k.restore();
    if (who) { k.font = `700 ${fs}px system-ui,-apple-system,Segoe UI,sans-serif`; k.textAlign = "center"; k.textBaseline = "top"; k.fillText(who, w / 2, h + fs * 0.4); } k.restore();
  }
  private marks: IPrimitivePaneRenderer = { draw: (t) => t.useMediaCoordinateSpace(({ context: k, mediaSize: m }) => {
    const g = this.geo(); if (!g || g.xr < 0 || g.x0 > m.width) return; const small = m.width < 460, f = (v: number) => v.toLocaleString("pt-BR", { minimumFractionDigits: g.d.dp, maximumFractionDigits: g.d.dp });
    k.save(); k.strokeStyle = g.d.text; k.globalAlpha = 0.6; k.lineWidth = 1; k.setLineDash([5, 5]); k.beginPath(); k.moveTo(g.x0, g.e); k.lineTo(g.x1, g.en); k.stroke(); k.setLineDash([]); k.globalAlpha = 1;
    const dot = (x: number, y: number) => { k.beginPath(); k.arc(x, y, 3.5, 0, 7); k.fillStyle = g.d.bg; k.fill(); k.lineWidth = 1.75; k.strokeStyle = g.d.text; k.stroke(); }; dot(g.x0, g.e); if (g.closed) dot(g.x1, g.en);
    // textos pequenos, sem fundo, encostados por dentro da borda de cada zona
    k.font = `600 ${small ? 10 : 11}px system-ui,-apple-system,Segoe UI,sans-serif`; k.textBaseline = "middle"; k.lineJoin = "round"; const L = Math.max(0, g.x0) + 7, R = Math.min(m.width, g.xr) - 7, H = small ? 11 : 13;
    const say = (s: string, y: number, to: number, right = false) => { const w = k.measureText(s).width; if (w > R - L || Math.abs(to - y) < H + 3) return; const x = right ? R - w : L, yy = Math.min(Math.max(y + Math.sign(to - y) * (H / 2 + 3), H / 2 + 1), m.height - H / 2 - 1); k.strokeStyle = g.d.bg; k.globalAlpha = 0.55; k.lineWidth = 3; k.strokeText(s, x, yy); k.globalAlpha = 1; k.fillStyle = g.d.text; k.fillText(s, x, yy); };
    say(g.b.target ? `Alvo ${f(g.b.target)} (${pc(gain(g.b, g.b.target))})` : "Sem alvo fixo", g.ta, g.e); say(`Stop ${f(g.b.stop)} (${pc(gain(g.b, g.b.stop))})`, g.st, g.e); if (!small) say(`Entrada ${f(g.b.entry)}`, g.e, g.st, true); if (g.tr !== null && !small && Math.abs(g.tr - g.st) > 30) say(`Stop móvel ${f(g.b.trail!)}`, g.tr, g.tr + (g.st > g.e ? -40 : 40)); k.restore();
  }) };
  private views: IPrimitivePaneView[] = [{ zOrder: () => "bottom", renderer: () => this.zones }, { zOrder: () => "top", renderer: () => this.marks }];
  paneViews() { return this.views; }
}
