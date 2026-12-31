/** Mouse da IA: vai até a barra, pega a ferramenta e desenha cada marca no gráfico, como uma pessoa faria. Só anima; o desenho final é o mesmo desenho editável de sempre. */
import type { Chart } from "klinecharts";
import type { Draw, Mark } from "@/lib/chart/draw";
import { GROUPS } from "./toolset";

type P = { timestamp?: number; value?: number }; type XY = [number, number];
const ease = (p: number) => (p < 0.5 ? 2 * p * p : 1 - (-2 * p + 2) ** 2 / 2), lerp = (a: number, b: number, u: number) => a + (b - a) * u;
const ARROW = '<svg width="24" height="24" viewBox="0 0 24 24"><path d="M2 2l6.5 18.5 3.7-8.3L20.5 8.5z" fill="#1FE08F" stroke="#04100B" stroke-width="1.2" stroke-linejoin="round"/></svg><b>IA</b>';
/** Tempo de cada marca: com calma quando são poucas, mais rápido quando são muitas, para nunca passar de uns 14 segundos. */
export const pace = (n: number) => Math.min(1150, Math.max(330, 14_000 / Math.max(1, n)));
/** Pontos do desenho enquanto o mouse anda: `u` vai de 0 a 1. Caixa de compra/venda abre alvo e stop juntos; o resto segue ponto a ponto. */
export function partial(name: string, pts: P[], u: number, from?: number): { pts: P[]; at: P } {
  const n = pts.length; if (n < 2 || u >= 1) return { pts, at: pts[n - 1] ?? {} };
  const t0 = pts[0].timestamp, mid = (a: P, b: P, k: number, left?: number): P => ({ ...(a.timestamp !== undefined && b.timestamp !== undefined ? { timestamp: Math.round(lerp(left !== undefined && left > a.timestamp && left < b.timestamp ? left : a.timestamp, b.timestamp, k)) } : { timestamp: b.timestamp }), ...(a.value !== undefined && b.value !== undefined ? { value: lerp(a.value, b.value, k) } : { value: b.value }) });
  if (name === "longPos" || name === "shortPos") { const l = pts.map((p, i) => (i ? mid(pts[0], p, u) : p)); return { pts: l, at: l[1] }; }
  const seg = u * (n - 1), k = Math.min(n - 2, Math.floor(seg)), at = mid(pts[k], pts[k + 1], seg - k, k === 0 && t0 !== undefined ? from : undefined); return { pts: pts.map((p, i) => (i <= k ? p : at)), at };
}
export interface PenHost { root: HTMLElement; box: HTMLElement; chart: () => Chart | null; pane: string; make: (d: Draw) => void; same: () => boolean; onDraw: (id: string | null) => void }
export interface Pen { stop: () => void; done: Promise<void> }
/** Desenha as marcas em sequência. Mexer no gráfico (arrastar, zoom, toque) não interrompe: o mouse acompanha a tela. Só termina antes com Esc, com o botão "Pular animação" ou com a aba escondida. Quem não quer o movimento desliga no painel da IA
 *  (não seguimos o ajuste de animação do Windows: muita gente desliga só para o PC ficar mais rápido). */
export function runPen(h: PenHost, list: { d: Draw; m: Mark }[], instant = false): Pen {
  let quick = instant || document.hidden, tool = ""; const each = pace(list.length);
  const el = document.createElement("div"); el.className = "gx-pen"; el.setAttribute("aria-hidden", "true"); el.innerHTML = ARROW; const skip = document.createElement("button"); skip.type = "button"; skip.className = "gx-pskip"; skip.textContent = "Pular animação"; let pos: XY = [h.root.clientWidth - 40, h.root.clientHeight / 2];
  const put = (p: XY) => { pos = p; el.style.transform = `translate(${p[0]}px,${p[1]}px)`; }, off = (): XY => { const a = h.root.getBoundingClientRect(), b = h.box.getBoundingClientRect(); return [b.left - a.left, b.top - a.top]; };
  const px = (p: P): XY => { const r = h.chart()?.convertToPixel([p as { timestamp: number; value: number }], { paneId: h.pane }) as { x?: number; y?: number }[] | undefined, q = r?.[0], [ox, oy] = off(), w = h.box.clientWidth - 70, y = h.box.clientHeight - 40; return [ox + Math.min(w, Math.max(4, q?.x ?? w)), oy + Math.min(y, Math.max(4, q?.y ?? y / 2))]; };
  const left = (): number | undefined => { const r = h.chart()?.convertFromPixel([{ x: 6, y: 20 }], { paneId: h.pane }) as { timestamp?: number }[] | undefined; return r?.[0]?.timestamp; };
  const tween = (ms: number, f: (u: number) => void) => new Promise<void>((ok) => { if (quick) return ok(); const t0 = performance.now(), step = (t: number) => { if (quick || !h.chart() || !h.same()) return ok(); const u = Math.min(1, Math.max(0, (t - t0) / ms)); f(ease(u)); if (u < 1) requestAnimationFrame(step); else ok(); }; requestAnimationFrame(step); });
  const glide = (to: () => XY, ms: number) => { const a = pos; return tween(ms, (u) => { const b = to(); put([lerp(a[0], b[0], u), lerp(a[1], b[1], u) - Math.sin(u * Math.PI) * 10]); }); }, press = () => { el.classList.remove("on"); void el.offsetWidth; el.classList.add("on"); };
  const hurry = () => { quick = true; }, hid = () => { if (document.hidden) quick = true; }, esc = (e: KeyboardEvent) => { if (e.key === "Escape") quick = true; };
  const done = (async () => {
    if (!quick) { h.root.append(el, skip); put(pos); } skip.addEventListener("click", hurry); document.addEventListener("visibilitychange", hid); document.addEventListener("keydown", esc);
    try { for (const { d } of list) {
      if (!h.chart()) return; const pts = d.points as P[];
      if (!quick && h.same()) {
        const g = GROUPS.find((x) => x.tools.some((t) => t.id === d.name)), b = g && h.root.querySelector<HTMLElement>(`[data-testid="tool-${g.id}"]`);
        if (g && g.id !== tool && b?.offsetParent) { tool = g.id; await glide(() => { const r = b.getBoundingClientRect(), a = h.root.getBoundingClientRect(); return [r.left - a.left + r.width / 2, r.top - a.top + r.height / 2]; }, Math.max(220, each * 0.45)); if (!quick) { press(); b.classList.add("pen"); setTimeout(() => b.classList.remove("pen"), 420); await tween(110, () => {}); } }
        const from = left(), first = pts[0], start: P = pts.length > 1 && from !== undefined && first?.timestamp !== undefined && first.timestamp < from ? { ...first, timestamp: from } : first ?? {};
        await glide(() => px(start), each * 0.38); if (!quick && h.same()) { press(); if (pts.length > 1) { const z = partial(d.name, pts, 0, from); h.onDraw(d.id); h.make({ ...d, points: z.pts as Draw["points"] }); await tween(each * 0.55, (u) => { const q = partial(d.name, pts, u, from); h.chart()?.overrideOverlay({ id: d.id, points: q.pts as never }); put(px(q.at)); }); } }
      }
      // troca de moeda no meio: o que falta não pertence a este gráfico
      const c = h.chart(); if (!c) return; if (!h.same()) { await new Promise((ok) => setTimeout(ok, 80)); if (!h.same()) return; }
      if (c.getOverlays({ id: d.id }).length) c.overrideOverlay({ id: d.id, points: pts as never }); else h.make(d); h.onDraw(null);
    } } finally { h.onDraw(null); document.removeEventListener("visibilitychange", hid); document.removeEventListener("keydown", esc); skip.remove(); el.classList.add("out"); setTimeout(() => el.remove(), 400); }
  })();
  return { stop: hurry, done };
}
