"use client";
import { registerIndicator, registerLocale, type Indicator, type IndicatorFigure, type KLineData, type XAxis, type YAxis, type Bounding } from "klinecharts";
import type { Candle } from "@/lib/futures/market";
import { blocks, cleanParams, colsOf, gaps, INDICATORS, patterns, profile, structure, zigzag, type Ind } from "@/lib/chart/indicators";
import { signals, type Strategy } from "@/lib/chart/strategy";
import { toC } from "./feed";
import { registerTools } from "./tools";

/** Aparência escolhida pelo usuário para cada linha do indicador. */
export interface Look { c?: Record<string, string>; w?: number }
export interface SigData { s: Strategy }
type Row = Record<string, number>;
const UP = "#20C997", DN = "#FF6474";
const F = "12px Figtree Variable,Inter Variable,sans-serif";
// as mesmas velas servem a todos os indicadores: converte uma vez por atualização
let memo: { src: KLineData[]; n: number; last: unknown; first: unknown; d: Candle[] } | null = null;
export function candles(src: KLineData[]): Candle[] { const last = src[src.length - 1], first = src[0]; if (!memo || memo.src !== src || memo.n !== src.length || memo.last !== last || memo.first !== first) memo = { src, n: src.length, last, first, d: src.map(toC) }; return memo.d; }
const marks = new Map<string, unknown>();
const alpha = (hex: string, a: number) => (/^#[0-9a-f]{6}$/i.test(hex) ? `${hex}${Math.round(a * 255).toString(16).padStart(2, "0")}` : hex);

function figures(x: Ind, p: number[]): IndicatorFigure<Row>[] {
  return colsOf(x, p).map((c): IndicatorFigure<Row> => ({ key: c.k, title: `${c.t}: `, type: c.as === "bar" ? "bar" : c.as === "dot" ? "circle" : "line", ...(c.as === "bar" ? { baseValue: 0 } : {}),
    ...(c.as === "dot" ? { attrs: ({ barSpace }) => ({ r: Math.max(1.5, Math.min(3, barSpace.halfGapBar * 0.6)) }) } : {}),
    styles: ({ data, indicator }) => { const lk = indicator.extendData as Look | undefined, col = lk?.c?.[c.k] ?? c.c ?? UP;
      if (c.as === "bar") { const now = data.current?.[c.k] ?? 0, was = data.prev?.[c.k] ?? 0; const fill = x.special === "volume" ? alpha((data.current?.up ?? 1) > 0 ? lk?.c?.up ?? UP : lk?.c?.dn ?? DN, 0.4) : c.sign ? alpha(now >= 0 ? UP : DN, Math.abs(now) >= Math.abs(was) ? 0.9 : 0.45) : alpha(col, 0.6); return { style: "fill", color: fill, borderColor: fill } as never; }
      if (c.as === "dot") return { style: "fill", color: col } as never; return { color: col, size: lk?.w ?? 1.5, style: c.dash ? "dashed" : "solid", dashedValue: [5, 4] }; } }));
}
interface Ctx { ctx: CanvasRenderingContext2D; x: XAxis; y: YAxis; b: Bounding; from: number; to: number; bar: number; id: string; p: number[]; d: KLineData[] }
const text = (c: CanvasRenderingContext2D, s: string, x: number, y: number, color: string, align: CanvasTextAlign = "center") => { c.fillStyle = color; c.textAlign = align; c.textBaseline = "middle"; c.fillText(s, x, y); };
const DRAW: Record<string, (q: Ctx) => void> = {
  zigzag({ ctx, x, y, id, from, to }) { const z = marks.get(id) as ReturnType<typeof zigzag> | undefined; if (!z?.length) return; ctx.strokeStyle = "#2962FF"; ctx.lineWidth = 2; ctx.beginPath(); let on = false; z.forEach((q, k) => { if ((z[k + 1]?.i ?? q.i) < from || (z[k - 1]?.i ?? q.i) > to) return; const a = x.convertToPixel(q.i), b = y.convertToPixel(q.p); if (on) ctx.lineTo(a, b); else ctx.moveTo(a, b); on = true; }); ctx.stroke(); },
  structure({ ctx, x, y, id, from, to }) { ctx.font = "600 10.5px Figtree Variable,Inter Variable,sans-serif"; for (const q of (marks.get(id) as ReturnType<typeof structure>) ?? []) { if (q.at < from || q.from > to) continue; const a = x.convertToPixel(q.from), b = x.convertToPixel(q.at), v = y.convertToPixel(q.p), c = q.up ? UP : DN; ctx.strokeStyle = c; ctx.lineWidth = 1; ctx.setLineDash(q.choch ? [5, 3] : []); ctx.beginPath(); ctx.moveTo(a, v); ctx.lineTo(b, v); ctx.stroke(); if (b - a > 26) text(ctx, q.choch ? "CHoCH" : "BOS", (a + b) / 2, v + (q.up ? -8 : 8), c); } ctx.setLineDash([]); },
  fvg({ ctx, x, y, id, from, to, b, p }) { ctx.font = "10px Figtree Variable,Inter Variable,sans-serif"; const all = ((marks.get(id) as ReturnType<typeof gaps>) ?? []).filter((g) => g.i <= to && (g.end ?? Infinity) >= from).slice(-(p[1] || 30)); for (const g of all) { const a = x.convertToPixel(g.i), e = g.end === null ? b.width : x.convertToPixel(g.end), h = y.convertToPixel(g.hi), l = y.convertToPixel(g.lo), c = g.up ? UP : DN; ctx.fillStyle = alpha(c, g.end === null ? 0.18 : 0.08); ctx.fillRect(a, h, Math.max(2, e - a), Math.max(1, l - h)); if (g.end === null && l - h > 9) text(ctx, "FVG", Math.min(b.width - 6, e - 6), (h + l) / 2, c, "right"); } },
  blocks({ ctx, x, y, id, from, to, b, p }) { ctx.font = "600 10px Figtree Variable,Inter Variable,sans-serif"; const all = ((marks.get(id) as ReturnType<typeof blocks>) ?? []).filter((g) => g.i <= to && (g.end ?? Infinity) >= from).slice(-(p[1] || 10)); for (const g of all) { const a = x.convertToPixel(g.i), e = g.end === null ? b.width : x.convertToPixel(g.end), h = y.convertToPixel(g.hi), l = y.convertToPixel(g.lo), c = g.up ? "#2962FF" : "#F5A623"; ctx.fillStyle = alpha(c, g.end === null ? 0.2 : 0.07); ctx.strokeStyle = alpha(c, g.end === null ? 0.7 : 0.25); ctx.lineWidth = 1; ctx.fillRect(a, h, Math.max(2, e - a), Math.max(1, l - h)); ctx.strokeRect(a, h, Math.max(2, e - a), Math.max(1, l - h)); if (g.end === null) text(ctx, g.up ? "OB compra" : "OB venda", a + 4, h - 7, c, "left"); } },
  patterns({ ctx, x, y, id, from, to, d, bar }) { if (bar < 5) return; ctx.font = "700 10px Figtree Variable,Inter Variable,sans-serif"; for (const q of (marks.get(id) as ReturnType<typeof patterns>) ?? []) { if (q.i < from || q.i > to || !d[q.i]) continue; const a = x.convertToPixel(q.i); if (q.up === true) text(ctx, q.t, a, y.convertToPixel(d[q.i].low) + 11, UP); else text(ctx, q.t, a, y.convertToPixel(d[q.i].high) - 11, q.up === false ? DN : "#9CA3AF"); } },
  profile({ ctx, y, b, d, from, to, p }) { const pr = profile(candles(d).slice(Math.max(0, from), to + 1), p[0], p[1]); if (pr) drawProfile(ctx, y, pr, b.width, b.width * 0.28, -1); },
  sessions({ ctx, x, b, d, from, to, bar }) { if (d.length < 2 || d[1].timestamp - d[0].timestamp > 36e5) return; const hb = bar / 2; let cur = -1, st = 0; const name = ["Ásia", "Londres", "Nova York"], col = ["rgba(192,132,252,.07)", "rgba(41,98,255,.07)", "rgba(245,166,35,.07)"], ink = ["#C084FC", "#2962FF", "#F5A623"]; ctx.font = "10px Figtree Variable,Inter Variable,sans-serif";
    const flush = (end: number) => { if (cur < 0) return; const a = x.convertToPixel(st) - hb, e = x.convertToPixel(end) + hb; ctx.fillStyle = col[cur]; ctx.fillRect(a, 0, e - a, b.height); if (e - a > 50) text(ctx, name[cur], (a + e) / 2, b.height - 10, ink[cur]); };
    for (let i = Math.max(0, from); i <= Math.min(to, d.length - 1); i++) { const h = new Date(d[i].timestamp).getUTCHours(), s = h < 8 ? 0 : h < 13 ? 1 : h < 21 ? 2 : -1; if (s !== cur) { flush(i - 1); cur = s; st = i; } } flush(Math.min(to, d.length - 1)); },
};
export function drawProfile(ctx: CanvasRenderingContext2D, y: { convertToPixel: (v: number) => number }, pr: NonNullable<ReturnType<typeof profile>>, edge: number, width: number, side: 1 | -1) {
  pr.tot.forEach((v, i) => { const h = y.convertToPixel(pr.lo + (i + 1) * pr.st), l = y.convertToPixel(pr.lo + i * pr.st), k = width / pr.max, u = pr.up[i] * k, w = v * k, inn = i >= pr.from && i <= pr.to; ctx.fillStyle = alpha(UP, inn ? 0.42 : 0.18); ctx.fillRect(side > 0 ? edge : edge - u, h, u, Math.max(1, l - h - 1)); ctx.fillStyle = alpha(DN, inn ? 0.42 : 0.18); ctx.fillRect(side > 0 ? edge + u : edge - w, h, w - u, Math.max(1, l - h - 1)); });
  const v = y.convertToPixel(pr.lo + (pr.poc + 0.5) * pr.st); ctx.strokeStyle = "#F5A623"; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(side > 0 ? edge : edge - width, v); ctx.lineTo(side > 0 ? edge + width : edge, v); ctx.stroke();
}
function mark(x: Ind, id: string, d: Candle[], p: number[]) { const v = x.special === "zigzag" ? zigzag(d, p[0]) : x.special === "structure" ? structure(d, p[0]) : x.special === "fvg" ? gaps(d, p[0]) : x.special === "blocks" ? blocks(d, p[0]) : x.special === "patterns" ? patterns(d) : null; if (v) marks.set(id, v); }

let done = false;
/** Registra tudo uma vez por página. */
export function setup() {
  if (done) return; done = true; registerTools();
  registerLocale("pt-BR", { time: "Hora: ", open: "A ", high: "M ", low: "m ", close: "F ", volume: "Vol ", change: "", turnover: "", second: "s", minute: "min", hour: "h", day: "D", week: "S", month: "M", year: "A" });
  for (const x of INDICATORS) {
    const def = x.p.map((q) => q[1]);
    registerIndicator<Row, number, Look>({ name: x.id, shortName: x.id, calcParams: def, figures: figures(x, def), series: x.special === "volume" ? "volume" : x.main ? "price" : "normal", precision: 2, shouldFormatBigNumber: x.cat === "Volume" && !x.main, minValue: x.min ?? null, maxValue: x.max ?? null,
      regenerateFigures: (p) => figures(x, cleanParams(x, p)) as never,
      calc: (list, ind) => { const d = candles(list), p = cleanParams(x, ind.calcParams as number[]); mark(x, ind.id, d, p); const r = x.f(d, p), ks = Object.keys(r); return d.map((c, i) => { const o: Row = {}; for (const k of ks) { const v = r[k][i]; if (Number.isFinite(v)) o[k] = v; } if (x.special === "volume") o.up = c.c >= c.o ? 1 : -1; return o; }); },
      draw: ({ ctx, chart, indicator, bounding, xAxis, yAxis }) => {
        const { from, to } = chart.getVisibleRange(), r = indicator.result as Row[];
        if (x.hl) { ctx.strokeStyle = "rgba(150,155,165,.4)"; ctx.lineWidth = 1; ctx.setLineDash([4, 4]); for (const h of x.hl) { const v = Math.round(yAxis.convertToPixel(h)) + 0.5; if (v < 0 || v > bounding.height) continue; ctx.beginPath(); ctx.moveTo(0, v); ctx.lineTo(bounding.width, v); ctx.stroke(); } ctx.setLineDash([]); }
        for (const f of x.fill ?? []) for (let i = Math.max(0, from - 1); i < Math.min(to, r.length - 1); i++) { const a = r[i], b = r[i + 1]; if (a?.[f.a] === undefined || a[f.b] === undefined || b?.[f.a] === undefined || b[f.b] === undefined) continue; ctx.fillStyle = f.dn && a[f.a] < a[f.b] ? f.dn : f.up; const x0 = xAxis.convertToPixel(i), x1 = xAxis.convertToPixel(i + 1); ctx.beginPath(); ctx.moveTo(x0, yAxis.convertToPixel(a[f.a])); ctx.lineTo(x1, yAxis.convertToPixel(b[f.a])); ctx.lineTo(x1, yAxis.convertToPixel(b[f.b])); ctx.lineTo(x0, yAxis.convertToPixel(a[f.b])); ctx.fill(); }
        if (x.special) DRAW[x.special]?.({ ctx, x: xAxis, y: yAxis, b: bounding, from, to, bar: chart.getBarSpace().bar, id: indicator.id, p: cleanParams(x, indicator.calcParams as number[]), d: chart.getDataList() }); return false; } });
  }
  // marca no gráfico onde a estratégia do usuário aconteceu
  registerIndicator<Row, number, SigData>({ name: "SIG", shortName: "Estratégia", calcParams: [], figures: [], series: "price", calc: (list, ind) => { const s = (ind as Indicator<Row, number, SigData>).extendData?.s, d = candles(list); marks.set(ind.id, s ? signals(d, s) : []); return d.map(() => ({})); },
    draw: ({ ctx, chart, indicator, xAxis, yAxis }) => { const { from, to } = chart.getVisibleRange(), d = chart.getDataList(); ctx.font = `700 ${F}`; for (const q of (marks.get(indicator.id) as ReturnType<typeof signals>) ?? []) { if (q.i < from || q.i > to || !d[q.i]) continue; const a = xAxis.convertToPixel(q.i), up = q.dir === "long", v = yAxis.convertToPixel(up ? d[q.i].low : d[q.i].high) + (up ? 8 : -8), s = up ? 1 : -1; ctx.fillStyle = up ? UP : DN; ctx.beginPath(); ctx.moveTo(a, v); ctx.lineTo(a - 6, v + 9 * s); ctx.lineTo(a + 6, v + 9 * s); ctx.fill(); text(ctx, up ? "C" : "V", a, v + 17 * s, ctx.fillStyle); } return true; } });
}
/** Quantas vezes a estratégia aconteceu nas velas carregadas. */
export const countSig = (id: string) => ((marks.get(id) as unknown[]) ?? []).length;
export const forget = (id: string) => marks.delete(id);
