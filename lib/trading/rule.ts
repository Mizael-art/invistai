import { atr, ema } from "@/lib/engine/indicators";
import { swingWalk, type Dir, type SwingEvent, type SwingState } from "./swing";
import type { Candle, IntervalKey } from "@/lib/futures/market";

/** REGRA DE ENTRADA DO MÉTODO TRADEON, em um lugar só. O gráfico, o teste no histórico e a IA 24h usam exatamente estas funções.
 *  1) o tempo maior manda: só opera na direção principal dele (e, abaixo de 4h, também na do diário);
 *  2) médias: preço além da de 200 e a de 50 do mesmo lado;
 *  3) gatilho no fechamento: a estrutura interna volta a favor (fim do recuo) ou o extremo é vencido (BOS principal);
 *  4) stop além do recuo; saída por stop móvel, sem teto de ganho. Números e testes: docs/METODO_PESQUISA.md */
export const RULE = { look: 20, pad: 0.3, minStop: 1.2, trail: 3, warm: 210 } as const;
export type RuleSetup = "recuo" | "continuacao";
export interface Prep { c: Candle[]; states: SwingState[]; events: SwingEvent[]; atr: number[]; e20: number[]; e50: number[]; e200: number[]; bos: Set<number> }
/** `c`: só velas fechadas. */
export function prep(c: Candle[]): Prep {
  const cl = c.map((x) => x.c), w = swingWalk(c);
  return { c, ...w, atr: atr(c.map((x) => x.h), c.map((x) => x.l), cl), e20: ema(cl, 20), e50: ema(cl, 50), e200: ema(cl, 200), bos: new Set(w.events.filter((e) => e.level === "main" && e.kind === "BOS").map((e) => e.i)) };
}
export const sgn = (d: Dir) => (d === "up" ? 1 : -1);
/** Preço e médias do lado da operação? null = histórico curto demais para a média de 200. */
export function emaOk(p: Prep, i: number, d: number, price = p.c[i].c): boolean | null { return Number.isFinite(p.e200[i]) ? d * (price - p.e200[i]) > 0 && d * (p.e50[i] - p.e200[i]) > 0 : null; }
/** Gatilho no fechamento da vela i, na direção `dir` do tempo maior. */
export function trigger(p: Prep, i: number, dir: Dir): RuleSetup | null {
  const s = p.states[i]; if (!emaOk(p, i, sgn(dir))) return null;
  return p.bos.has(i) && s.dir === dir ? "continuacao" : s.innerAt === i && s.inner === dir ? "recuo" : null;
}
/** Stop: além do fundo (ou topo) do recuo, com folga; nunca menor que o ruído normal das velas. */
export function stopAt(p: Prep, i: number, d: number, entry = p.c[i].c): number {
  const A = p.atr[i]; let e = d > 0 ? Infinity : -Infinity; for (let q = i; q > i - RULE.look && q >= 0; q--) e = d > 0 ? Math.min(e, p.c[q].l) : Math.max(e, p.c[q].h);
  const s = e - d * RULE.pad * A; return d * (entry - s) < RULE.minStop * A ? entry - d * RULE.minStop * A : s;
}
/** Stop móvel depois das velas fechadas `from..to` (posteriores à entrada): segue o melhor preço a 3 oscilações médias e nunca recua. */
export function trailStop(p: Prep, entryI: number, d: number, stop: number, to = p.c.length - 1): number {
  let best = p.c[entryI].c, s = stop; for (let j = entryI + 1; j <= to; j++) { best = d > 0 ? Math.max(best, p.c[j].h) : Math.min(best, p.c[j].l); const n = best - d * RULE.trail * p.atr[j]; s = d > 0 ? Math.max(s, n) : Math.min(s, n); } return s;
}
export const TF_MIN: Record<IntervalKey, number> = { "1": 1, "5": 5, "15": 15, "60": 60, "240": 240, D: 1440 };
const DAY = 864e5, WEEK = 7 * DAY;
/** Junta velas menores em maiores e descarta a última se ainda não fechou. `until` = fim da última vela de origem. */
export function group(c: Candle[], ms: number, until: number): Candle[] {
  const off = ms === WEEK ? 4 * DAY : 0, o: Candle[] = [];         // semana começa na segunda (1970-01-01 foi quinta)
  for (const x of c) { const t = Math.floor((x.t - off) / ms) * ms + off, l = o[o.length - 1]; if (l && l.t === t) { l.h = Math.max(l.h, x.h); l.l = Math.min(l.l, x.l); l.c = x.c; l.v += x.v; } else o.push({ ...x, t }); }
  if (o.length && o[o.length - 1].t + ms > until) o.pop(); if (o.length && c.length && c[0].t > o[0].t) o.shift(); return o;
}
export const DAY_MS = DAY, WEEK_MS = WEEK;
