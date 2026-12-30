/** Tarefas pesadas do laboratório. Rodam fora da tela (Web Worker), com andamento e cancelamento; o mesmo código roda nos testes. */
import type { Candle } from "@/lib/futures/market";
import { DEF_EXIT, type Strategy } from "@/lib/chart/strategy";
import { backtest, breakdown, planOf, quality, type Cfg, type Metrics, type Plan, type Result, type Trade } from "./backtest";
import { memory, type Mem } from "./memory";
import { byRegime } from "./regime";
import { runScript, type Input } from "./script";
import { find, optimize, overlap, variants, dna, type FindOpt, type Found, type Knob, type OptResult, type Goal } from "./search";
import { monteCarlo, outOfSample, sensitivity, verdict, windows, type Check, type Mc } from "./validate";
export interface Src { strategy?: Strategy; script?: { src: string; inputs?: Record<string, never>; name?: string } }
export interface TestOut { r: Result; oos: ReturnType<typeof outOfSample>; win: ReturnType<typeof windows>; mc: Mc | null; sens: ReturnType<typeof sensitivity>; checks: Check[]; by: ReturnType<typeof breakdown>; regime: ReturnType<typeof byRegime>; q: ReturnType<typeof quality>; inputs: Input[] }
export interface MultiRow { key: string; m: Metrics; oos: Metrics; bars: number; error?: string }
export type Job =
  | { k: "test"; d: Candle[]; ms: number; src: Src; cfg: Partial<Cfg>; tries: number }
  | { k: "find"; d: Candle[]; o: FindOpt; cfg: Partial<Cfg> }
  | { k: "opt"; d: Candle[]; s: Strategy; ks: Knob[]; o: { method: "grid" | "random" | "evolve"; max: number; goal: Goal; minTrades: number; seed: number }; cfg: Partial<Cfg> }
  | { k: "cmp"; d: Candle[]; l: { name: string; src: Src }[]; cfg: Partial<Cfg> } | { k: "variants"; d: Candle[]; s: Strategy; cfg: Partial<Cfg> }
  | { k: "multi"; sets: { key: string; d: Candle[] }[]; src: Src; cfg: Partial<Cfg> } | { k: "mem"; d: Candle[]; src: Src };
export interface CmpOut { rows: { name: string; m: Metrics; oos: Metrics; dna: { k: string; n: number }[]; eq: number[] }[]; corr: (number | null)[][]; joint: { net: number; maxDd: number; eq: number[] } }
export type Out = { test: TestOut; find: Found; opt: OptResult; cmp: CmpOut; variants: CmpOut; multi: MultiRow[]; mem: Mem };
export function plan(d: Candle[], s: Src): { p: Plan; inputs: Input[] } { if (s.script) { const r = runScript(s.script.src, d, { inputs: s.script.inputs }); return { p: r.plan, inputs: r.inputs }; } return { p: planOf(d, { ...s.strategy!, exit: s.strategy!.exit ?? DEF_EXIT }), inputs: [] }; }
/** Menos pontos para a curva: guarda o pior valor de cada pedaço, para a queda não sumir do desenho. */
export function thin(eq: Result["equity"], n = 600) { if (eq.length <= n) return eq; const w = eq.length / n, o: Result["equity"] = []; for (let i = 0; i < n; i++) { const p = eq.slice(Math.floor(i * w), Math.floor((i + 1) * w)); o.push(p.reduce((a, b) => (b.dd > a.dd ? b : a))); } o.push(eq[eq.length - 1]); return o; }
function compare(d: Candle[], l: { name: string; src: Src }[], cfg: Partial<Cfg>): CmpOut {
  const all = l.map((x) => { const { p } = plan(d, x.src), r = backtest(d, p, cfg), o = outOfSample(d, p, cfg); return { name: x.name, r, oos: o.oos, dna: x.src.strategy ? dna(x.src.strategy) : [] }; }), n = 200, w = Math.max(1, d.length / n), pts = (r: Result) => Array.from({ length: n }, (_, i) => r.equity[Math.min(r.equity.length - 1, Math.floor(i * w))]?.v ?? 0), cap = cfg.capital ?? 1000, eq = all.map((x) => pts(x.r));
  // conjunto: capital dividido em partes iguais, cada estratégia na sua
  const joint = Array.from({ length: d.length }, (_, i) => all.reduce((a, x) => a + (x.r.equity[i]?.v ?? cap) / all.length, 0)); let pk = cap, dd = 0; for (const v of joint) { pk = Math.max(pk, v); dd = Math.max(dd, ((pk - v) / pk) * 100); }
  const tr = all.map((x) => x.r.trades.map((t: Trade) => ({ t: t.to, pnl: t.pnl }))); return { rows: all.map((x, i) => ({ name: x.name, m: x.r.m, oos: x.oos, dna: x.dna, eq: eq[i] })), corr: tr.map((a) => tr.map((b) => (a === b ? 1 : overlap(a, b)))), joint: { net: ((joint.at(-1) ?? cap) / cap - 1) * 100, maxDd: dd, eq: Array.from({ length: n }, (_, i) => joint[Math.min(joint.length - 1, Math.floor(i * w))] ?? cap) } };
}
export function runJob(j: Job, progress: (done: number, all: number, best?: unknown) => void): Out[Job["k"]] {
  switch (j.k) {
    case "test": { const { p, inputs } = plan(j.d, j.src); progress(1, 6); const r = backtest(j.d, p, j.cfg), oos = outOfSample(j.d, p, j.cfg); progress(2, 6); const win = windows(j.d, p, j.cfg), mc = monteCarlo(r.trades, j.cfg.risk ?? 1); progress(3, 6); const sens = j.src.strategy ? sensitivity(j.d, { ...j.src.strategy, exit: j.src.strategy.exit ?? DEF_EXIT }, j.cfg) : []; progress(5, 6); const regime = byRegime(j.d, r.trades), checks = verdict({ all: r.m, is: oos.is, oos: oos.oos, win, mc, sens, tries: j.tries }); return { r: { ...r, equity: thin(r.equity) }, oos, win, mc, sens, checks, by: breakdown(r.trades), regime, q: quality(j.d, j.ms), inputs }; }
    case "find": { const g = find(j.d, j.o, j.cfg); for (;;) { const x = g.next(); if (x.done) return x.value; progress(x.value.done, x.value.all, x.value.best.map((b) => ({ name: b.s.name, r: b.is.avgR, oos: b.oos.avgR }))); } }
    case "opt": { const g = optimize(j.d, j.s, j.ks, j.o, j.cfg); for (;;) { const x = g.next(); if (x.done) return x.value; progress(x.value.done, x.value.all); } }
    case "cmp": return compare(j.d, j.l, j.cfg);
    case "variants": return compare(j.d, variants(j.s).map((v) => ({ name: v.name, src: { strategy: v.s } })), j.cfg);
    case "multi": return j.sets.map((x, i) => { progress(i, j.sets.length); try { const { p } = plan(x.d, j.src); return { key: x.key, m: backtest(x.d, p, j.cfg).m, oos: outOfSample(x.d, p, j.cfg).oos, bars: x.d.length }; } catch (e) { return { key: x.key, m: null as never, oos: null as never, bars: x.d.length, error: (e as Error).message }; } });
    case "mem": return memory(j.d, plan(j.d, j.src).p.sig);
  }
}
