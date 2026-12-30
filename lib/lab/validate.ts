/** Provas contra ajuste excessivo ao passado: fora da amostra, janelas seguidas, Monte Carlo, sensibilidade e desconto pelo número de tentativas. */
import type { Candle } from "@/lib/futures/market";
import { backtest, planOf, type Cfg, type Metrics, type Plan, type Trade } from "./backtest";
import { COND, type Rule, type Strategy } from "@/lib/chart/strategy";
/** Gerador com semente: a mesma prova dá sempre o mesmo número. */
export const rng = (seed: number) => { let s = (seed >>> 0) || 1; return () => { s = (s + 0x6d2b79f5) >>> 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; };
export const SPLIT = 0.7;
/** 70% das velas para estudar, 30% finais que o estudo nunca viu. */
export function outOfSample(d: Candle[], plan: Plan, cfg: Partial<Cfg>, cut = SPLIT) { const k = Math.floor(d.length * cut); return { cut: d[k]?.t ?? 0, is: backtest(d, plan, cfg, 0, k).m, oos: backtest(d, plan, cfg, k).m }; }
/** Divide o período em janelas iguais e testa a mesma regra em cada uma: resultado bom só em uma janela é sinal de sorte. */
export function windows(d: Candle[], plan: Plan, cfg: Partial<Cfg>, n = 6) { const w = Math.floor(d.length / n), out: { from: number; to: number; m: Metrics }[] = []; for (let k = 0; k < n; k++) { const a = k * w, b = k === n - 1 ? d.length : a + w; out.push({ from: d[a]?.t ?? 0, to: d[b - 1]?.t ?? 0, m: backtest(d, plan, cfg, a, b).m }); } return out; }
export interface Mc { runs: number; p5: number; p50: number; p95: number; dd50: number; dd95: number; loss: number; ruin: number }
/** Sorteia a ordem e a repetição dos trades reais (em R) para ver a faixa de resultados e de quedas possíveis. */
export function monteCarlo(t: Trade[], risk: number, runs = 1000, seed = 7): Mc | null {
  if (t.length < 10) return null; const r = rng(seed), end: number[] = [], dds: number[] = []; let loss = 0, ruin = 0;
  for (let k = 0; k < runs; k++) { let e = 1, pk = 1, dd = 0; for (let i = 0; i < t.length; i++) { e *= 1 + (t[Math.floor(r() * t.length)].r * risk) / 100; if (e <= 0) { e = 0; dd = 1; break; } pk = Math.max(pk, e); dd = Math.max(dd, 1 - e / pk); } end.push((e - 1) * 100); dds.push(dd * 100); if (e < 1) loss++; if (dd >= 0.5) ruin++; }
  const q = (l: number[], p: number) => l.sort((a, b) => a - b)[Math.min(l.length - 1, Math.floor(p * l.length))]; return { runs, p5: q(end, 0.05), p50: q(end, 0.5), p95: q(end, 0.95), dd50: q(dds, 0.5), dd95: q(dds, 0.95), loss: (100 * loss) / runs, ruin: (100 * ruin) / runs };
}
/** Muda cada número da estratégia para mais e para menos: se um passo pequeno destrói o resultado, o número foi ajustado ao passado. */
export function sensitivity(d: Candle[], s: Strategy, cfg: Partial<Cfg>, max = 14) {
  const out: { name: string; from: number; to: number; netPct: number; avgR: number; trades: number }[] = [], run = (x: Strategy, name: string, from: number, to: number) => { if (out.length < max) { const m = backtest(d, planOf(d, x), cfg).m; out.push({ name, from, to, netPct: m.netPct, avgR: m.avgR, trades: m.trades }); } };
  s.rules.forEach((r, i) => { const c = COND.get(r.c); if (!c?.num || r.n === undefined) return; for (const k of [0.75, 1.25]) { const n = Math.min(c.num.max, Math.max(c.num.min, c.num.def < 5 && !Number.isInteger(r.n) ? r.n * k : Math.round(r.n * k) === r.n ? r.n + (k > 1 ? 1 : -1) : Math.round(r.n * k))); if (n !== r.n) run({ ...s, rules: s.rules.map((q, j): Rule => (j === i ? { ...q, n } : q)) }, c.n, r.n, n); } });
  const e = s.exit; if (e) { for (const k of [0.75, 1.25]) { run({ ...s, exit: { ...e, stop: { ...e.stop, v: e.stop.v * k } } }, "Stop", e.stop.v, e.stop.v * k); if (e.tp.t !== "none") run({ ...s, exit: { ...e, tp: { ...e.tp, v: e.tp.v * k } } }, "Alvo", e.tp.v, e.tp.v * k); } } return out;
}
/** Quanto a estatística t precisa ter para não ser sorte, depois de testar `tries` ideias (Bonferroni, 5%). */
export function tNeeded(tries: number): number { const p = 0.05 / Math.max(1, tries) , t = Math.sqrt(-2 * Math.log(p)); return t - (2.515517 + 0.802853 * t + 0.010328 * t * t) / (1 + 1.432788 * t + 0.189269 * t * t + 0.001308 * t ** 3); }
export interface Check { ok: boolean; name: string; text: string }
const f = (v: number, d = 2) => v.toLocaleString("pt-BR", { minimumFractionDigits: d, maximumFractionDigits: d }).replace("-", "−");
/** Junta as provas em uma lista simples: o que passou, o que não passou e por quê. Não é previsão. */
export function verdict(o: { all: Metrics; is: Metrics; oos: Metrics; win: { m: Metrics }[]; mc: Mc | null; sens: { avgR: number }[]; tries: number }): Check[] {
  const good = o.win.filter((w) => w.m.trades > 0 && w.m.avgR > 0).length, used = o.win.filter((w) => w.m.trades > 0).length, need = tNeeded(o.tries), kept = o.sens.filter((x) => x.avgR > 0).length;
  return [
    { ok: o.all.trades >= 30, name: "Quantidade de trades", text: `${o.all.trades} trades. Com menos de 30, o resultado diz pouco.` },
    { ok: o.all.avgR > 0, name: "Ganha depois dos custos", text: `Média de ${f(o.all.avgR)}R por trade, já com taxa, escorregão e funding.` },
    { ok: o.oos.trades >= 5 && o.oos.avgR > 0, name: "Fora da amostra", text: o.oos.trades < 5 ? `Só ${o.oos.trades} trades nos 30% finais: não dá para confirmar.` : `${f(o.oos.avgR)}R nos 30% finais, contra ${f(o.is.avgR)}R no estudo.` },
    { ok: used >= 4 && good / used >= 0.6, name: "Constância", text: `Positiva em ${good} de ${used} janelas de tempo com trades.` },
    { ok: (o.all.tstat ?? 0) >= need, name: "Não parece sorte", text: `Estatística t de ${f(o.all.tstat ?? 0)}; ${o.tries > 1 ? `depois de ${o.tries.toLocaleString("pt-BR")} tentativas` : "para uma tentativa"} seria preciso ${f(need)}.` },
    { ok: !!o.mc && o.mc.p5 > 0, name: "Monte Carlo", text: o.mc ? `Em 1.000 sorteios, 5% terminaram abaixo de ${f(o.mc.p5, 1)}% e a queda chegou a ${f(o.mc.dd95, 1)}% nos piores 5%.` : "Precisa de pelo menos 10 trades." },
    { ok: !o.sens.length || kept / o.sens.length >= 0.7, name: "Aguenta mudança pequena", text: o.sens.length ? `Continuou positiva em ${kept} de ${o.sens.length} variações dos números.` : "Sem números para variar." },
  ];
}
