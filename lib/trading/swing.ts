import type { Candle } from "@/lib/futures/market";

/** Mapa mecânico da estrutura em dois níveis, só com velas fechadas e sem olhar o futuro.
 *  PRINCIPAL (macro do próprio gráfico): a faixa entre o ponto protegido (o fundo que gerou o último topo rompido, na alta) e o extremo fraco (o topo que ainda não foi vencido).
 *  INTERNA (micro): o vaivém entre esses dois pontos. Um CHOCH interno só diz que um recuo começou ou terminou; a direção principal só muda quando uma vela FECHA além do ponto protegido. */
export type Dir = "up" | "down";
export interface Pt { price: number; i: number; t: number }
export interface SwingEvent { level: "main" | "inner"; kind: "BOS" | "CHOCH"; dir: Dir; price: number; from: number; i: number; t: number }
export interface SwingState {
  /** Direção principal. null enquanto não houve rompimento. */
  dir: Dir | null; inner: Dir | null;
  /** Ponto protegido: fechar além dele muda a tendência. */
  strong: Pt | null;
  /** Extremo do movimento: alvo natural de quem opera a favor. */
  weak: Pt | null;
  /** A estrutura interna virou contra a principal: o preço está em recuo. */
  pull: boolean;
  /** Vela em que a estrutura interna virou pela última vez. */
  innerAt: number; mainAt: number;
  /** Último topo e último fundo internos ainda não rompidos: fechar além deles vira a estrutura interna. */
  hi: Pt | null; lo: Pt | null;
}
const R = 3;
/** Percorre as velas e devolve o estado depois de cada uma (causal), mais os eventos. */
export function swingWalk(c: Candle[]): { states: SwingState[]; events: SwingEvent[] } {
  const states: SwingState[] = [], events: SwingEvent[] = [];
  let dir: Dir | null = null, inner: Dir | null = null, strong: Pt | null = null, weak: Pt | null = null, pull = false, innerAt = -1, mainAt = -1, hi: Pt | null = null, lo: Pt | null = null;
  const pt = (i: number, up: boolean): Pt => ({ price: up ? c[i].h : c[i].l, i, t: c[i].t });
  const ext = (a: number, b: number, up: boolean) => { let k = a; for (let j = a + 1; j <= b; j++) if (up ? c[j].h >= c[k].h : c[j].l <= c[k].l) k = j; return pt(k, up); };
  for (let i = 0; i < c.length; i++) {
    const p = i - R;                                            // pivô só vale depois de R velas à direita
    if (p >= R) { let h = true, l = true; for (let j = p - R; j <= p + R; j++) if (j !== p) { if (c[j].h > c[p].h || (j < p && c[j].h === c[p].h)) h = false; if (c[j].l < c[p].l || (j < p && c[j].l === c[p].l)) l = false; } if (h) hi = pt(p, true); if (l) lo = pt(p, false); }
    const x = c[i].c, was: Dir | null = inner;
    if (hi && x > hi.price) { events.push({ level: "inner", kind: was === "down" ? "CHOCH" : "BOS", dir: "up", price: hi.price, from: hi.i, i, t: c[i].t }); if (was !== "up") innerAt = i; inner = "up"; hi = null; }
    else if (lo && x < lo.price) { events.push({ level: "inner", kind: was === "up" ? "CHOCH" : "BOS", dir: "down", price: lo.price, from: lo.i, i, t: c[i].t }); if (was !== "down") innerAt = i; inner = "down"; lo = null; }
    if (!dir) { if (inner) { dir = inner; const up: boolean = inner === "up", a = Math.max(0, i - 60); strong = ext(a, i, !up); weak = ext(strong.i, i, up); mainAt = i; pull = false; } }
    else {
      const up: boolean = dir === "up", beyond: boolean = up ? x < strong!.price : x > strong!.price, w: Pt = weak!;
      if (beyond) {                                             // perdeu o ponto protegido: a tendência principal virou
        events.push({ level: "main", kind: "CHOCH", dir: up ? "down" : "up", price: strong!.price, from: strong!.i, i, t: c[i].t });
        dir = up ? "down" : "up"; strong = ext(strong!.i, i, up); weak = ext(strong.i, i, !up); pull = false; mainAt = i;
      } else if (pull && (up ? x > w.price : x < w.price)) {    // venceu o extremo: continuação, e o recuo que gerou isso vira o novo ponto protegido
        events.push({ level: "main", kind: "BOS", dir, price: w.price, from: w.i, i, t: c[i].t });
        strong = ext(w.i, i, !up); weak = ext(strong.i, i, up); pull = false; mainAt = i;
      } else if (up ? c[i].h > w.price : c[i].l < w.price) weak = pt(i, up);
      if (!pull && inner && inner !== dir) pull = true;
    }
    states.push({ dir, inner, strong, weak, pull, innerAt, mainAt, hi, lo });
  }
  return { states, events };
}
