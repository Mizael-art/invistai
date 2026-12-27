/** Escolha de moeda e configuração para o robô de preço médio (DCA) e Martingale. Sem rede.
 *  A configuração é escolhida na parte antiga das velas e conferida na parte nova, que não participou da escolha. Passado não garante futuro. */
import type { ComboParams, DcaParams } from "./engine";
export interface Bar { t: number; o: number; h: number; l: number; c: number }
export type Kind = "avg" | "mart";
export type Cfg = Omit<DcaParams, "baseUsd" | "cycles">;
/** net e worst em fração da posição completa (primeira compra mais todos os reforços). */
export interface Sim { net: number; worst: number; cycles: number; stops: number; days: number; end: number }
const TAKER = 0.00055, SLIP = 0.0003, MAKER = 0.0002, FUND = 0.0001 / 8, H = 3600e3;
export const MIN_BARS = 1200;
/** Repete o robô vela a vela. Na dúvida dentro da vela, conta o pior: primeiro o lado ruim, e quem reforçou só pode sair no alvo na vela seguinte. */
export function simulate(p: Cfg, c: Bar[], from = 0, to = c.length, once = false): Sim {
  const d = p.side === "long" ? 1 : -1, W = [1, ...Array.from({ length: p.safetyCount }, (_, k) => p.volScale ** k)], total = W.reduce((a, b) => a + b, 0), devs: number[] = []; let x = 0; for (let k = 0; k < p.safetyCount; k++) { x += (p.stepPct / 100) * p.stepScale ** k; devs.push(x); }
  let cash = 0, qty = 0, cost = 0, entry = 0, stop = 0, n = 0, top = 0, worst = 0, cycles = 0, stops = 0, i = from;
  for (; i < to; i++) {
    const b = c[i]; if (!qty) { entry = b.o; stop = entry * (1 - (d * p.slPct) / 100); qty = 1 / entry; cost = 1; n = 0; cash -= TAKER + SLIP; }
    const bad = d > 0 ? b.l : b.h, good = d > 0 ? b.h : b.l; let added = false;
    while (n < devs.length) { const px = entry * (1 - d * devs[n]); if (d * (bad - px) > 0) break; const u = W[n + 1]; qty += u / px; cost += u; cash -= u * MAKER; n++; added = true; }
    cash -= cost * FUND;
    if (d * (bad - stop) <= 0) { const px = d * (b.o - stop) < 0 ? b.o : stop; cash += d * (qty * px - cost) - qty * px * (TAKER + SLIP); qty = cost = 0; stops++; worst = Math.max(worst, top - cash); if (once) { i++; break; } continue; }
    const tp = (cost / qty) * (1 + (d * p.tpPct) / 100); worst = Math.max(worst, top - (cash + d * (qty * bad - cost)));
    if (!added && d * (good - tp) >= 0) { cash += d * (qty * tp - cost) - qty * tp * MAKER; qty = cost = 0; cycles++; top = Math.max(top, cash); }
  }
  if (qty) { const px = c[i - 1].c; cash += d * (qty * px - cost) - qty * px * (TAKER + SLIP); }
  return { net: cash / total, worst: worst / total, cycles, stops, days: ((i - from) * H) / 864e5, end: i };
}
const ema = (v: number[], n: number) => { const k = 2 / (n + 1); let e = v.slice(0, n).reduce((a, b) => a + b, 0) / n; for (let i = n; i < v.length; i++) e = v[i] * k + e * (1 - k); return e; };
const h4 = (c: Bar[]): Bar[] => { const o: Bar[] = []; let g = -1; for (const b of c) { const k = Math.floor(b.t / (4 * H)); if (k !== g) { o.push({ ...b }); g = k; } else { const x = o[o.length - 1]; x.h = Math.max(x.h, b.h); x.l = Math.min(x.l, b.l); x.c = b.c; } } return o; };
/** Lado da tendência no 4h (preço e MM50 do mesmo lado da MM200) e oscilação média de uma vela de 4h, em %. */
export function trend(c: Bar[]): { side: "long" | "short" | null; atr: number } {
  const x = h4(c), v = x.map((b) => b.c); if (v.length < 210) return { side: null, atr: NaN }; const p = v[v.length - 1], a = ema(v, 50), b = ema(v, 200), L = x.slice(-14);
  return { side: p > b && a > b ? "long" : p < b && a < b ? "short" : null, atr: (L.reduce((s, q, i) => { const pc = x[x.length - 15 + i].c; return s + Math.max(q.h - q.l, Math.abs(q.h - pc), Math.abs(q.l - pc)); }, 0) / 14 / p) * 100 };
}
/** Correções contra o lado, em % do extremo: recuo de 1 ATR ou mais que terminou com um novo extremo. Típica = mediana; grande = a de 80%. */
export function pullbacks(c: Bar[], side: "long" | "short", atr: number): { typical: number; big: number; n: number } | null {
  const d = side === "long" ? 1 : -1, L: number[] = []; let ext = NaN, deep = 0;
  for (const b of h4(c)) { const hi = d > 0 ? b.h : b.l, lo = d > 0 ? b.l : b.h; if (!(d * (hi - ext) <= 0)) { if (deep >= atr) L.push(deep); ext = hi; deep = 0; } deep = Math.max(deep, (d * (ext - lo) * 100) / ext); }
  if (deep >= atr) L.push(deep); if (L.length < 3) return null; L.sort((a, b) => a - b); const q = (f: number) => L[Math.min(L.length - 1, Math.floor(f * L.length))]; return { typical: q(0.5), big: q(0.8), n: L.length };
}
/** Quanto a moeda andou de verdade nos últimos `days` dias, de 0 (só vai e vem) a 1 (só anda para um lado), no 4h. */
export function drift(c: Bar[], days = 14): number { const v = h4(c).slice(-(days * 6 + 1)).map((b) => b.c); let sum = 0; for (let i = 1; i < v.length; i++) sum += Math.abs(v[i] - v[i - 1]); return sum > 0 ? Math.abs(v[v.length - 1] - v[0]) / sum : 1; }
const r1 = (v: number) => Math.round(v * 10) / 10;
export function configs(side: "long" | "short", kind: Kind, atr: number): Cfg[] {
  const out: Cfg[] = []; for (const s of [0.6, 1, 1.5]) for (const safetyCount of [3, 5]) for (const t of [0.6, 1, 1.4]) for (const stepScale of [1, 1.2]) for (const volScale of kind === "avg" ? [1] : [1.3, 1.5]) {
    const stepPct = r1(Math.min(8, Math.max(0.5, s * atr))), tpPct = r1(Math.min(10, Math.max(0.5, stepPct * t))); let dev = 0; for (let k = 0; k < safetyCount; k++) dev += stepPct * stepScale ** k; const slPct = r1(dev + Math.max(0.5, atr)); if (slPct <= 40) out.push({ side, safetyCount, stepPct, stepScale, volScale, tpPct, slPct });
  } return out;
}
export const reach = (p: Pick2) => { let x = 0; for (let k = 0; k < p.safetyCount; k++) x += p.stepPct * p.stepScale ** k; return x; };
type Pick2 = Pick<Cfg, "safetyCount" | "stepPct" | "stepScale">;
export interface Choice { cfg: Cfg; /** correções medidas, em % */ dip: { typical: number; big: number; n: number }; atr: number; train: Sim; test: Sim; /** lucro nas duas partes */ passed: boolean; score: number }
/** Melhor configuração de uma moeda. `side` fixo vale mesmo contra a tendência (a tela avisa). Null: sem tendência, velas de menos ou nada viável. */
export function pick(c: Bar[], kind: Kind, side?: "long" | "short"): Choice | null {
  if (c.length < MIN_BARS) return null; const t = trend(c), s = side ?? t.side; if (!s || !(t.atr > 0)) return null; const dip = pullbacks(c, s, t.atr); if (!dip) return null; const cut = Math.floor(c.length * 0.65); let best: { cfg: Cfg; train: Sim; score: number } | null = null;
  for (const cfg of configs(s, kind, t.atr)) { if (reach(cfg) < dip.typical || cfg.slPct <= dip.big) continue; const train = simulate(cfg, c, 0, cut), score = train.net / (train.worst + 0.02); if (train.cycles >= 4 && (!best || score > best.score)) best = { cfg, train, score }; }
  if (!best) return null; const test = simulate(best.cfg, c, cut); return { ...best, dip, atr: t.atr, test, passed: best.train.net > 0 && test.net > 0 && test.cycles >= 2 };
}


/* ---------------- Grid */
export interface GridCfg { dir: "long" | "short" | "neutral"; /** meia faixa e stop, em % do preço de início */ half: number; grids: number; sl: number }
const levels = (g: GridCfg, p: number) => { const lo = p * (1 - g.half / 100), up = p * (1 + g.half / 100); return Array.from({ length: g.grids + 1 }, (_, i) => lo * (up / lo) ** (i / g.grids)); };
/** Grid vela a vela, com as ordens do motor: compra executada põe venda na linha de cima e o contrário. Caminho na vela: abertura, extremo contrário ao fechamento, outro extremo, fechamento. */
export function simGrid(g: GridCfg, c: Bar[], from = 0, to = c.length, once = false): Sim {
  let cash = 0, pos = 0, on = false, L: number[] = [], side: number[] = [], q = 0, lo = 0, hi = 0, top = 0, worst = 0, fills = 0, stops = 0, i = from, last = 0;
  const mark = (p: number) => { const e = cash + pos * p; if (e > top) top = e; if (top - e > worst) worst = top - e; }, out = (p: number) => { cash += pos * p - Math.abs(pos) * p * (TAKER + SLIP); pos = 0; on = false; };
  for (; i < to; i++) {
    const b = c[i]; if (!on) { L = levels(g, b.o); q = 1 / g.grids / b.o; side = L.map((x) => (x < b.o * 0.9995 ? 1 : x > b.o * 1.0005 ? -1 : 0)); const n = side.filter((x) => x === (g.dir === "long" ? -1 : 1)).length; pos = g.dir === "long" ? n * q : g.dir === "short" ? -n * q : 0; cash -= pos * b.o + Math.abs(pos) * b.o * (TAKER + SLIP); lo = b.o * (1 - g.sl / 100); hi = b.o * (1 + g.sl / 100); on = true; last = b.o; }
    cash -= Math.abs(pos) * b.o * FUND; let dead = false;
    for (const p of b.c >= b.o ? [b.o, b.l, b.h, b.c] : [b.o, b.h, b.l, b.c]) {
      if (p < last) { for (let k = L.length - 1; k >= 0; k--) if (side[k] === 1 && L[k] >= p && L[k] >= lo) { cash -= q * L[k] * (1 + MAKER); pos += q; fills++; side[k] = 0; if (k + 1 < L.length && !side[k + 1]) side[k + 1] = -1; } } else for (let k = 0; k < L.length; k++) if (side[k] === -1 && L[k] <= p && L[k] <= hi) { cash += q * L[k] * (1 - MAKER); pos -= q; fills++; side[k] = 0; if (k && !side[k - 1]) side[k - 1] = 1; }
      last = p; if ((g.dir !== "short" && p <= lo) || (g.dir !== "long" && p >= hi)) { const x = p <= lo ? (b.o < lo ? b.o : lo) : b.o > hi ? b.o : hi; mark(x); out(x); mark(x); stops++; dead = true; break; } mark(p);
    }
    if (dead && once) { i++; break; }
  }
  if (on) out(c[i - 1].c); return { net: cash, worst, cycles: Math.floor(fills / 2), stops, days: ((i - from) * H) / 864e5, end: i };
}
export function gridConfigs(dir: GridCfg["dir"], atr: number): GridCfg[] { const o: GridCfg[] = []; for (const w of [3, 5, 8]) for (const grids of [10, 20]) { const half = r1(w * atr); if (half <= 35 && (((1 + half / 100) / (1 - half / 100)) ** (1 / grids) - 1) * 100 >= 0.4) o.push({ dir, half, grids, sl: r1(half + 1.5 * atr) }); } return o; }
/* ---------------- Combo de duas moedas, meio a meio */
export interface ComboCfg { side: "long" | "short"; /** alvo e stop em % da posição */ tp: number; sl: number }
export function simCombo(g: ComboCfg, a: Bar[], b: Bar[], from = 0, to = a.length, once = false): Sim {
  const d = g.side === "long" ? 1 : -1; let cash = 0, on = false, pa = 0, pb = 0, top = 0, worst = 0, cycles = 0, stops = 0, i = from; const val = (x: number, y: number) => d * (x / pa / 2 + y / pb / 2 - 1);
  for (; i < to; i++) { const x = a[i], y = b[i]; if (!on) { pa = x.o; pb = y.o; cash -= TAKER + SLIP; on = true; } cash -= FUND; const v = val(x.c, y.c), m = val(d > 0 ? x.l : x.h, d > 0 ? y.l : y.h); worst = Math.max(worst, top - (cash + Math.max(m, -g.sl / 100)));
    if (m <= -g.sl / 100) { cash += Math.min(-g.sl / 100, Math.max(m, val(x.o, y.o))) - TAKER - SLIP; on = false; stops++; if (once) { i++; break; } } else if (v >= g.tp / 100) { cash += v - TAKER - SLIP; on = false; cycles++; top = Math.max(top, cash); if (once) { i++; break; } } }
  if (on) cash += val(a[i - 1].c, b[i - 1].c) - TAKER - SLIP; return { net: cash, worst, cycles, stops, days: ((i - from) * H) / 864e5, end: i };
}
/* ---------------- Decisão */
export type Method = "dca" | "mart" | "grid" | "combo";
export interface Found { method: Method; side: "long" | "short" | "neutral"; atr: number; train: Sim; test: Sim; passed: boolean; score: number; /** menor das duas notas */ low: number; dca?: Choice; grid?: GridCfg; combo?: ComboCfg }
const CUT = 0.65, note = (x: Sim) => x.net / (x.worst + 0.02);
function best<T>(L: T[], run: (g: T, a?: number, b?: number) => Sim, n: number, min: number) { const cut = Math.floor(n * CUT); let w: { g: T; train: Sim } | null = null; for (const g of L) { const train = run(g, 0, cut); if (train.cycles >= min && (!w || note(train) > note(w.train))) w = { g, train }; } if (!w) return null; const test = run(w.g, cut, n); return { ...w, test, score: note(w.train), low: Math.min(note(w.train), note(test)), passed: w.train.net > 0 && test.net > 0 }; }
/** Melhor configuração de cada método para uma moeda. `side` fixo vale mesmo contra a tendência. */
export function methods(c: Bar[], only?: Method | null, side?: "long" | "short"): Found[] {
  if (c.length < MIN_BARS) return []; const out: Found[] = [], t = trend(c); if (!(t.atr > 0)) return [];
  for (const k of ["avg", "mart"] as const) { const m: Method = k === "avg" ? "dca" : "mart"; if (only && only !== m) continue; const p = pick(c, k, side); if (p) out.push({ method: m, side: p.cfg.side, atr: t.atr, train: p.train, test: p.test, passed: p.passed, score: p.score, low: Math.min(p.score, note(p.test)), dca: p }); }
  if (!only || only === "grid") { const dir = side ?? t.side ?? "neutral", b = best(gridConfigs(dir, t.atr), (g, x, y) => simGrid(g, c, x, y), c.length, 5); if (b) out.push({ method: "grid", side: dir, atr: t.atr, train: b.train, test: b.test, passed: b.passed, score: b.score, low: b.low, grid: b.g }); }
  return out;
}
export function comboOf(a: Bar[], b: Bar[], side?: "long" | "short"): Found | null {
  const x = trend(a), y = trend(b), s = side ?? (x.side && x.side === y.side ? x.side : null); if (!s || a.length !== b.length || a.length < MIN_BARS || a[0].t !== b[0].t) return null;
  const L: ComboCfg[] = []; for (const tp of [3, 6, 10]) for (const sl of [4, 6]) L.push({ side: s, tp, sl }); const w = best(L, (g, i, j) => simCombo(g, a, b, i, j), a.length, 1); return w ? { method: "combo", side: s, atr: Math.max(x.atr, y.atr), train: w.train, test: w.test, passed: w.passed, score: w.score, low: w.low, combo: w.g } : null;
}
/** Método de maior nota na parte antiga, entre os aprovados nas duas. */
export const decide = (L: Found[]) => L.filter((x) => x.passed).sort((a, b) => b.score - a.score)[0] ?? null;

export const METHOD_NAME: Record<Method, string> = { dca: "DCA", mart: "Martingale", grid: "Grid", combo: "Combo" };
/** Robô sugerido, sem capital: quem copia põe o valor. As distâncias são em % para valer com o preço da hora de criar. */
export interface BotIdea { symbol: string; symbols: string[]; method: Method; side: "long" | "short" | "neutral"; leverage: number; dca?: Cfg; grid?: GridCfg; combo?: Omit<ComboParams, "tpPct"> & { tpPct: number };
  /** menor capital aceito pela corretora com essas ordens, em US$ */ min: number; /** perda no stop, em % do capital */ lossPct: number; why: string; passed: boolean; test: { days: number; cycles: number; stops: number; pct: number } }
export interface IdeaResult { ideas: BotIdea[]; conn: { id: string; demo: boolean; label: string }; scanned: number; asOf: string }
/** Resultado do método no nosso teste (pesquisa/robo-metodo.mjs, 563 robôs). Vai escrito na tela. */
export const IDEA_PROOF = "No nosso teste de 2023 a 2026, 58% dos robôs sugeridos assim deram lucro em 14 dias e 34% bateram no stop. Somando tudo, a média ficou perto de zero. Use como ponto de partida, não como promessa de lucro.";
