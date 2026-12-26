import { DAY_MS, group, prep, RULE, sgn, stopAt, TF_MIN, trigger, WEEK_MS } from "./rule";
import { HTF, type Setup, type Side } from "./chartRead";
import type { Candle, IntervalKey } from "@/lib/futures/market";

/** Teste no histórico: percorre as velas passadas deste mesmo contrato e tempo e aplica, vela a vela, a MESMA regra que gera a ideia de agora (lib/trading/rule.ts).
 *  Sem olhar o futuro: do tempo maior só contam velas já fechadas. Um trade por vez, entrada no fechamento, stop móvel, taxas e slippage descontados. */
export interface HistStat { n: number; wins: number; sumR: number; avgR: number }
export interface History { bars: number; from: number; all: HistStat; same: HistStat | null; setup: Setup | null; side: Side | null }
export interface Tr { setup: Setup; side: Side; r: number; win: boolean; at: number; end: number }
/** Taxa taker (0,055%) + slippage (0,03%) por lado. */
const COST = 0.00055 + 0.0003;
/** Última vela do tempo maior já fechada quando cada vela menor fecha. */
function link(lo: Candle[], hi: Candle[], a: number, b: number): number[] { const o: number[] = []; let j = -1; for (const x of lo) { while (j + 1 < hi.length && hi[j + 1].t + b <= x.t + a) j++; o.push(j); } return o; }

export function replay(o: { symbol: string; interval: IntervalKey; tick: number; candles: Candle[]; htf: Candle[]; daily?: Candle[] }): { trades: Tr[]; bars: number; from: number } {
  const c = o.candles, trades: Tr[] = [], ms = TF_MIN[o.interval] * 60e3; if (c.length <= RULE.warm + 5) return { trades, bars: 0, from: c[0]?.t ?? 0 };
  const end = c[c.length - 1].t + ms, wk = o.interval === "D", hi = wk ? group(c, WEEK_MS, end) : o.htf, hms = wk ? WEEK_MS : TF_MIN[HTF[o.interval]] * 60e3, day = TF_MIN[o.interval] >= 240 ? [] : o.daily ?? (HTF[o.interval] === "240" ? group(hi, DAY_MS, end) : []);
  const P = prep(c), H = prep(hi), D = prep(day), mh = link(c, hi, ms, hms), md = link(c, day, ms, DAY_MS); let k: number = RULE.warm; const first = k;
  for (; k < c.length - 1; k++) {
    const dir = mh[k] >= 19 ? H.states[mh[k]].dir : null; if (!dir) continue; if (md[k] >= 29 && D.states[md[k]].dir && D.states[md[k]].dir !== dir) continue;
    const setup = trigger(P, k, dir); if (!setup) continue; const d = sgn(dir), e = c[k].c; let s = stopAt(P, k, d, e), best = e, j = k + 1, out: number | null = null; const risk = Math.abs(e - s); if (risk / e > 0.2) continue;
    for (; j < c.length; j++) { const x = c[j]; if (d > 0 ? x.l <= s : x.h >= s) { out = d > 0 ? Math.min(s, x.o) : Math.max(s, x.o); break; } best = d > 0 ? Math.max(best, x.h) : Math.min(best, x.l); const n = best - d * RULE.trail * P.atr[j]; s = d > 0 ? Math.max(s, n) : Math.min(s, n); }
    if (out === null) break; const r = (d * (out - e) - COST * (e + out)) / risk; trades.push({ setup, side: d > 0 ? "long" : "short", r, win: r > 0, at: c[k].t, end: c[j].t }); k = j - 1;
  }
  return { trades, bars: c.length - first, from: c[first].t };
}
const stat = (t: Tr[]): HistStat => { const sumR = t.reduce((s, x) => s + x.r, 0); return { n: t.length, wins: t.filter((x) => x.win).length, sumR, avgR: t.length ? sumR / t.length : 0 }; };
export function history(r: ReturnType<typeof replay>, setup: Setup | null, side: Side | null): History {
  return { bars: r.bars, from: r.from, all: stat(r.trades), same: setup && side ? stat(r.trades.filter((x) => x.setup === setup && x.side === side)) : null, setup, side };
}

/** Leitura do teste em uma frase, sem enfeitar: diz quando a amostra é pequena e quando a regra perdeu neste ativo. */
export function historyText(h: History, tf: string): { text: string; tone: "bad" | "neutral" | "good" } {
  const s = h.all, R = (v: number) => `${v >= 0 ? "+" : "−"}${Math.abs(v * 10).toFixed(2).replace(".", ",")}`; if (!s.n) return { text: `Nas últimas ${h.bars.toLocaleString("pt-BR")} velas de ${tf}, esta regra não gerou nenhum trade completo aqui. Não há histórico para medir.`, tone: "neutral" };
  const same = h.same && h.same.n && h.same.n < s.n ? ` Só deste setup nesta direção: ${h.same.wins} de ${h.same.n} no lucro.` : "", tone = s.avgR < -0.05 ? "bad" : s.avgR > 0.05 && s.n >= 20 ? "good" : "neutral";
  return { tone, text: `Nas últimas ${h.bars.toLocaleString("pt-BR")} velas de ${tf}, esta mesma regra fez ${s.n} ${s.n > 1 ? "trades" : "trade"} aqui, com stop móvel: ${s.wins} no lucro e ${s.n - s.wins} no prejuízo, média de ${R(s.avgR)} por trade para cada 10 arriscados, já com taxas.${same}${s.n < 20 ? " " : ""}${s.n < 20 ? "São poucos trades para concluir algo." : ""}${tone === "bad" ? " O saldo é **negativo**: trate esta ideia com cautela." : s.n < 20 ? "" : tone === "good" ? " O saldo é positivo, o que não garante o próximo." : " O resultado fica perto do zero a zero."}` };
}
