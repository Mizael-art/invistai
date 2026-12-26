import { decimals } from "@/lib/futures/market";
import { LIVE, type ChartRead } from "@/lib/trading/chartRead";

/** Desenha a leitura da IA sobre o gráfico, como se cursores fossem marcando. `t` = ms desde o início; passado o fim, fica o desenho pronto. */
export interface Geo { w: number; h: number; x: (index: number) => number | null; y: (price: number) => number | null; idx: (time: number) => number; close: (index: number) => number | null; text: string; bg: string; tag: string }
interface Item { at: number; dur: number; cur: number; draw: (p: number) => [number, number] | null }
const BLUE = "#5AA9FF", ORANGE = "#FFB05A", UP = "#1FE08F", DN = "#FF5D73", CURSORS = ["#1FE08F", "#5AA9FF"];
/** Quantas velas vazias o desenho usa à direita do preço. */
export const AHEAD = 22;
const ease = (p: number) => (p < .5 ? 2 * p * p : 1 - (-2 * p + 2) ** 2 / 2);
const pc = (v: number) => `${v >= 0 ? "+" : "−"}${Math.abs(v).toFixed(2).replace(".", ",")}%`;

export function drawRead(ctx: CanvasRenderingContext2D, r: ChartRead, t: number, g: Geo) {
  const dp = decimals(r.tick), f = (v: number) => v.toLocaleString("pt-BR", { minimumFractionDigits: dp, maximumFractionDigits: dp });
  const small = g.w < 460, font = (b = false, s = small ? 10 : 11) => `${b ? 700 : 500} ${s}px system-ui,-apple-system,Segoe UI,sans-serif`;
  const L = g.idx(r.asOf); const used: [number, number, number, number][] = [];
  const line = (x0: number, y0: number, x1: number, y1: number, c: string, w = 1.5, dash: number[] = []) => { ctx.strokeStyle = c; ctx.lineWidth = w; ctx.setLineDash(dash); ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(x1, y1); ctx.stroke(); ctx.setLineDash([]); };
  // etiqueta que não sai da área nem cobre outra
  const label = (s: string, cx: number, y: number, c: string, up: boolean, bold = false, pill = false) => {
    ctx.font = font(bold); const tw = ctx.measureText(s).width, pad = pill ? 6 : 0, w = tw + pad * 2, hh = pill ? 18 : 13; let x = Math.min(Math.max(cx - w / 2, 4), g.w - w - 4), yy = up ? y - hh - 3 : y + 3; let ok = false;
    for (let k = 0; k < 5; k++) { yy = Math.min(Math.max(yy, 2), g.h - hh - 2); if (!used.some((u) => x < u[2] && x + w > u[0] && yy < u[3] && yy + hh > u[1])) { ok = true; break; } if (k === 2) { x = Math.max(4, x - w * .6); yy = up ? y - hh - 3 : y + 3; } else yy += (up ? -1 : 1) * (hh + 1); }
    if (!ok && !pill) return; used.push([x - 2, yy - 1, x + w + 2, yy + hh + 1]); ctx.textBaseline = "middle"; ctx.textAlign = "left";
    if (pill) { ctx.fillStyle = c; ctx.beginPath(); ctx.roundRect(x, yy, w, hh, 5); ctx.fill(); ctx.fillStyle = "#04100B"; ctx.fillText(s, x + pad, yy + hh / 2 + .5); }
    else { ctx.lineJoin = "round"; ctx.strokeStyle = g.bg; ctx.lineWidth = 3.5; ctx.strokeText(s, x, yy + hh / 2); ctx.fillStyle = c; ctx.fillText(s, x, yy + hh / 2); }
  };
  const late: (() => void)[] = []; const vis = (y: number) => y > 0 && y < g.h; const items: Item[] = [];
  const seq = (at: number, span: number, arr: ((p: number) => [number, number] | null)[]) => { const per = span / Math.max(1, Math.ceil(arr.length / 2)); arr.forEach((draw, k) => items.push({ at: at + Math.floor(k / 2) * per + (k % 2) * per * .25, dur: per * .85, cur: k % 2, draw })); };

  seq(LIVE.fvg, 1600, r.fvgs.map((z) => (p) => {
    const x0 = g.x(g.idx(z.t0)), x1 = g.x(L + 3), a = g.y(z.top), b = g.y(z.bottom); if (x0 == null || x1 == null || a == null || b == null) return null; const c = z.dir === "bull" ? "31,224,170" : "255,93,115", x = x0 + (x1 - x0) * p;
    ctx.fillStyle = `rgba(${c},.17)`; ctx.fillRect(x0, a, x - x0, b - a); ctx.strokeStyle = `rgba(${c},.55)`; ctx.lineWidth = 1; ctx.strokeRect(x0 + .5, a + .5, x - x0, b - a); line(x0, (a + b) / 2, x, (a + b) / 2, `rgba(${c},.75)`, 1, [4, 4]);
    if (p > .6) late.push(() => label(z.dir === "bull" ? "FVG de alta" : "FVG de baixa", (Math.max(x0, 0) + x1) / 2, z.dir === "bull" ? b : a, `rgb(${c})`, z.dir === "bear"));
    return [x, b];
  }));
  seq(LIVE.liquidity, 1900, r.liquidity.map((l) => (p) => {
    const x0 = g.x(g.idx(l.t0)), x1 = g.x(l.sweptAt ? g.idx(l.sweptAt) : L + 6), y = g.y(l.price); if (x0 == null || x1 == null || y == null) return null; const c = l.side === "buy" ? BLUE : ORANGE, x = x0 + (x1 - x0) * p;
    line(x0, y, x, y, c, l.touches > 1 ? 2 : 1.4, l.sweptAt ? [5, 4] : []);
    if (p > .6 && x1 > 0 && vis(y)) late.push(() => label(l.sweptAt ? "Varrida" : `Liq. de ${l.side === "buy" ? "compra" : "venda"}${l.touches > 1 ? ` · ${l.touches}x` : ""}`, l.sweptAt ? (Math.max(x0, 0) + x1) / 2 : x1 - 46, y, c, l.side === "buy"));
    return [x, y];
  }));
  seq(LIVE.structure, 2100, r.breaks.map((b) => (p) => {
    const x0 = g.x(g.idx(b.t0)), x1 = g.x(g.idx(b.t1)), y = g.y(b.price); if (x0 == null || x1 == null || y == null) return null; const c = b.dir === "bull" ? UP : DN, x = x0 + (x1 - x0) * p;
    line(x0, y, x, y, c, b.inner ? 1 : 1.6, b.inner ? [3, 3] : []); if (p > .5 && x1 > 0 && vis(y)) late.push(() => label(b.inner ? `${b.kind} micro` : b.kind, (x0 + x1) / 2, y, c, b.dir === "bull", !b.inner)); return [x, y];
  }));
  // leitura: o cursor percorre as velas antes de marcar qualquer coisa
  items.push({ at: LIVE.read, dur: LIVE.structure - 150, cur: 0, draw: (p) => { let a = 0; while (a < L && (g.x(a) ?? 0) < 0) a++; const n = a + (L - a) * p, k = Math.floor(n), c0 = g.close(k), c1 = g.close(Math.min(L, k + 1)); if (c0 == null || c1 == null) return null; const x = g.x(n), y = g.y(c0 + (c1 - c0) * (n - k)); if (x == null || y == null) return null; if (p >= 1 || p <= 0) return [x, y]; const gr = ctx.createLinearGradient(x - 70, 0, x, 0); gr.addColorStop(0, "rgba(31,224,143,0)"); gr.addColorStop(1, "rgba(31,224,143,.13)"); ctx.fillStyle = gr; ctx.fillRect(x - 70, 0, 70, g.h); return [x, y]; } });
  const i = r.idea;
  if (i) {
    items.push({ at: LIVE.box, dur: 1300, cur: 0, draw: (p) => {
      const x0 = g.x(L + 1), x1 = g.x(L + AHEAD - 2), e = g.y(i.entry), s = g.y(i.stop), a = g.y(i.target); if (x0 == null || x1 == null || e == null || s == null || a == null) return null; const x = x0 + (x1 - x0) * Math.min(1, p * 1.6), k = Math.min(1, p * 1.2);
      ctx.fillStyle = "rgba(31,224,143,.2)"; ctx.fillRect(x0, e, x - x0, (a - e) * k); ctx.fillStyle = "rgba(255,93,115,.22)"; ctx.fillRect(x0, e, x - x0, (s - e) * k); line(x0, e, x, e, g.text, 1.2); line(x0, e + (a - e) * k, x, e + (a - e) * k, UP, 1.4); line(x0, e + (s - e) * k, x, e + (s - e) * k, DN, 1.4);
      if (p > .75) late.unshift(() => { const m = (x0 + Math.min(x1, g.w)) / 2, lg = i.side === "long"; label(`${i.goal === "extremo" ? "Alvo" : "Alvo 3R"} ${pc(i.targetPct)} @ ${f(i.target)}`, m, a, UP, lg, true, true); label(`Stop ${pc(i.stopPct)} @ ${f(i.stop)}`, m, s, DN, !lg, true, true); label(`${i.side.toUpperCase()} · R:R ${i.rr.toFixed(2).replace(".", ",")}`, m, e, "#E9F5EF", !lg, true, true); });
      return [x, e + (a - e) * k];
    } });
    items.push({ at: LIVE.path, dur: 1900, cur: 0, draw: (p) => {
      // caminho esperado: do preço até a entrada e dali ao alvo, com um respiro no meio
      const lg = i.side === "long" ? 1 : -1, D = i.target - i.entry, risk = Math.abs(i.entry - i.stop), pts: [number, number][] = i.type === "trigger" ? [[0, r.price], [3, r.price - lg * risk * .12], [7, i.entry]] : [[0, r.price], [4, i.entry - lg * risk * .15]];
      const b = pts[pts.length - 1][0]; pts.push([b + (AHEAD - 3 - b) * .42, i.entry + D * .52], [b + (AHEAD - 3 - b) * .6, i.entry + D * .4], [AHEAD - 3, i.target]);
      const q = pts.map(([dx, pr]) => [g.x(L + dx), g.y(pr)]); if (q.some((v) => v[0] == null || v[1] == null)) return null; const P = q as [number, number][]; const N = 14, path: [number, number][] = [];
      for (let k = 0; k < P.length - 1; k++) { const a0 = P[Math.max(0, k - 1)], a1 = P[k], a2 = P[k + 1], a3 = P[Math.min(P.length - 1, k + 2)]; for (let j = 0; j < N; j++) { const u = j / N, m = (n: 0 | 1) => .5 * (2 * a1[n] + (a2[n] - a0[n]) * u + (2 * a0[n] - 5 * a1[n] + 4 * a2[n] - a3[n]) * u * u + (3 * a1[n] - a0[n] - 3 * a2[n] + a3[n]) * u ** 3); path.push([m(0), m(1)]); } } path.push(P[P.length - 1]);
      const n = Math.max(2, Math.round(path.length * p)); ctx.strokeStyle = g.text; ctx.lineWidth = 1.8; ctx.setLineDash([6, 5]); ctx.beginPath(); path.slice(0, n).forEach(([x, y], k) => (k ? ctx.lineTo(x, y) : ctx.moveTo(x, y))); ctx.stroke(); ctx.setLineDash([]);
      const [ex, ey] = path[n - 1]; if (p >= 1) { const [qx, qy] = path[n - 4], an = Math.atan2(ey - qy, ex - qx); ctx.fillStyle = g.text; ctx.beginPath(); ctx.moveTo(ex, ey); ctx.lineTo(ex - 9 * Math.cos(an - .45), ey - 9 * Math.sin(an - .45)); ctx.lineTo(ex - 9 * Math.cos(an + .45), ey - 9 * Math.sin(an + .45)); ctx.fill(); }
      return [ex, ey];
    } });
  }
  const pos = new Map<Item, [number, number] | null>();
  for (const it of items) { const p = Math.min(1, Math.max(0, (t - it.at) / it.dur)); if (p > 0) pos.set(it, it.draw(ease(p))); }
  late.forEach((d) => d());
  if (t >= LIVE.over) return;
  // cursores da IA: cada um desliza de uma marcação até a seguinte, sem pular
  const start = (it: Item) => { ctx.save(); ctx.globalAlpha = 0; const q = it.draw(0); ctx.restore(); return q; };
  for (const k of [1, 0]) {
    const mine = items.filter((it) => it.cur === k).sort((u, v) => u.at - v.at); if (!mine.length) continue;
    const prev = mine.filter((it) => it.at < t).pop() ?? null, next = mine.find((it) => it.at >= t) ?? null; let q: [number, number] | null = null, alpha = 1;
    if (prev) { q = pos.get(prev) ?? null; const done = prev.at + prev.dur; if (t > done) { const n = next && start(next); if (next && n && q) { const u = ease(Math.min(1, (t - done) / Math.max(1, next.at - done))); q = [q[0] + (n[0] - q[0]) * u, q[1] + (n[1] - q[1]) * u]; } else if (!next) alpha = Math.max(0, 1 - (t - done) / 700); } }
    else if (next && next.at - t < 500) { q = start(next); alpha = 1 - (next.at - t) / 500; }
    if (!q || alpha <= 0) continue; const x = Math.min(Math.max(q[0], 4), g.w - 14), y = Math.min(Math.max(q[1], 4), g.h - 40), c = CURSORS[k];
    ctx.save(); ctx.globalAlpha = alpha; ctx.shadowColor = c; ctx.shadowBlur = 20; ctx.fillStyle = c; ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + 5.5, y + 18); ctx.lineTo(x + 9.5, y + 10.5); ctx.lineTo(x + 18, y + 8); ctx.closePath(); ctx.fill(); ctx.fill(); ctx.shadowBlur = 0; ctx.strokeStyle = "#04100B"; ctx.lineWidth = 1; ctx.stroke();
    ctx.font = font(true, 11); const tag = g.tag, w = ctx.measureText(tag).width + 14, tx = x + 14 + w > g.w - 2 ? x - w - 2 : x + 14, ty = y + 17; ctx.shadowColor = c; ctx.shadowBlur = 12; ctx.fillStyle = c; ctx.beginPath(); ctx.roundRect(tx, ty, w, 20, 6); ctx.fill(); ctx.shadowBlur = 0; ctx.fillStyle = "#04100B"; ctx.textAlign = "left"; ctx.textBaseline = "middle"; ctx.fillText(tag, tx + 7, ty + 10.5); ctx.restore();
  }
}
