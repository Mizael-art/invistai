import { HTF, MIN_RR_CONFIRMED, readChart, type Setup, type Side } from "./chartRead";
import type { Candle, IntervalKey } from "@/lib/futures/market";

/** Teste no histórico: percorre as velas passadas deste mesmo contrato e tempo e aplica, vela a vela, a MESMA regra que gera a ideia de agora.
 *  Sem olhar o futuro: em cada ponto só entram velas já conhecidas. Um trade por vez; stop conta antes do alvo quando os dois cabem na mesma vela. */
export interface HistStat { n: number; wins: number; sumR: number; avgR: number }
export interface History { bars: number; from: number; all: HistStat; same: HistStat | null; setup: Setup | null; side: Side | null }
interface Tr { setup: Setup; side: Side; r: number; win: boolean; at: number }
/** Taxa taker (0,055%) + slippage (0,03%), na entrada e na saída. */
const COST = 2 * (0.00055 + 0.0003), WIN = 300, FILL = 40;

export function replay(o: { symbol: string; interval: IntervalKey; tick: number; candles: Candle[]; htf: Candle[]; budgetMs?: number }): { trades: Tr[]; bars: number; from: number } {
  const c = o.candles, trades: Tr[] = [], t0 = Date.now(), noHtf = HTF[o.interval] === o.interval; let h = 0, k = Math.min(WIN, Math.floor(c.length / 2)); const first = k;
  for (; k < c.length - 2; k++) {
    if (o.budgetMs && Date.now() - t0 > o.budgetMs) break;
    while (h < o.htf.length && o.htf[h].t <= c[k].t) h++;
    const r = readChart({ symbol: o.symbol, interval: o.interval, tick: o.tick, candles: c.slice(Math.max(0, k + 1 - WIN), k + 1), htf: noHtf ? undefined : o.htf.slice(Math.max(0, h - WIN), h) }), i = r?.idea; if (!i) continue;
    const d = i.side === "long" ? 1 : -1; let j = k + 1, E = i.confirmed ? c[k].c : 0, touched = false, res: number | null = null;
    // espera o toque na zona e o fechamento a favor, como o plano manda; stop ou alvo antes disso cancela
    for (; !E && j < c.length && j - k <= FILL; j++) { const x = c[j]; if (d > 0 ? x.l <= i.stop || x.h >= i.target : x.h >= i.stop || x.l <= i.target) break; if (d > 0 ? x.l <= i.zone.top : x.h >= i.zone.bottom) touched = true; if (touched && d * (x.c - x.o) > 0 && (d > 0 ? x.c > i.zone.top : x.c < i.zone.bottom)) E = x.c; }
    if (!E) { if (j >= c.length) break; k = Math.max(k, j - 1); continue; }
    const risk = Math.abs(E - i.stop), rr = Math.abs(i.target - E) / risk; if (rr < MIN_RR_CONFIRMED) { k = j - 1; continue; }
    for (; j < c.length; j++) { const x = c[j]; if (d > 0 ? x.l <= i.stop : x.h >= i.stop) { res = -1; break; } if (d > 0 ? x.h >= i.target : x.l <= i.target) { res = rr; break; } }
    if (res !== null) trades.push({ setup: i.setup, side: i.side, r: res - (COST * E) / risk, win: res > 0, at: c[k].t });
    if (j >= c.length) break; k = j;                             // a próxima ideia só depois de esta terminar
  }
  return { trades, bars: Math.max(0, Math.min(k, c.length) - first), from: c[first]?.t ?? 0 };
}
const stat = (t: Tr[]): HistStat => { const sumR = t.reduce((s, x) => s + x.r, 0); return { n: t.length, wins: t.filter((x) => x.win).length, sumR, avgR: t.length ? sumR / t.length : 0 }; };
export function history(r: ReturnType<typeof replay>, setup: Setup | null, side: Side | null): History {
  return { bars: r.bars, from: r.from, all: stat(r.trades), same: setup && side ? stat(r.trades.filter((x) => x.setup === setup && x.side === side)) : null, setup, side };
}

/** Leitura do teste em uma frase, sem enfeitar: diz quando a amostra é pequena e quando a regra perdeu neste ativo. */
export function historyText(h: History, tf: string): { text: string; tone: "bad" | "neutral" | "good" } {
  const s = h.all, R = (v: number) => `${v >= 0 ? "+" : "−"}${Math.abs(v).toFixed(2).replace(".", ",")}R`; if (!s.n) return { text: `Nas últimas ${h.bars.toLocaleString("pt-BR")} velas de ${tf}, esta regra não gerou nenhum trade completo aqui. Não há histórico para medir.`, tone: "neutral" };
  const same = h.same && h.same.n && h.same.n < s.n ? ` Só deste setup nesta direção: ${h.same.wins} de ${h.same.n}.` : "", tone = s.avgR < -0.05 ? "bad" : s.avgR > 0.05 && s.n >= 20 ? "good" : "neutral";
  return { tone, text: `Nas últimas ${h.bars.toLocaleString("pt-BR")} velas de ${tf}, esta mesma regra fez ${s.n} trades aqui: ${s.wins} no alvo e ${s.n - s.wins} no stop, média de ${R(s.avgR)} por trade já com taxas.${same}${s.n < 20 ? " " : ""}${s.n < 20 ? "São poucos trades para concluir algo." : ""}${tone === "bad" ? " O saldo é **negativo**: trate esta ideia com cautela." : s.n < 20 ? "" : tone === "good" ? " O saldo é positivo, o que não garante o próximo." : " O resultado fica perto do zero a zero."}` };
}
