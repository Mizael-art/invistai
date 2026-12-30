/** Acompanhamento ao vivo: o mesmo backtest, só com entradas a partir de quando a pessoa ligou. Por isso ao vivo e teste nunca divergem. */
import type { Candle } from "@/lib/futures/market";
import type { Strategy } from "@/lib/chart/strategy";
import { backtest, planOf, type Cfg, type Result } from "./backtest";
export interface Live { r: Result; d: Candle[]; state: "wait" | "sig" | "pos"; last: { t: number; dir: "long" | "short" } | null; net: number; worse: string[] }
export function watchNow(d: Candle[], s: Strategy, from: number, cfg: Cfg, until?: number, base?: { pf: number | null; maxDd: number; avgR: number; perMonth: number }): Live {
  const a = d.findIndex((x) => x.t >= from), i0 = a < 0 ? d.length : a, to = until ? Math.max(i0, d.findLastIndex((x) => x.t <= until) + 1) : d.length, p = planOf(d, s), r = backtest(d, p, cfg, Math.max(0, i0 - 1), to), l = p.sig.at(-1), fresh = l && l.i === d.length - 1 && d[l.i].t >= from ? { t: d[l.i].t, dir: l.dir } : null, m = r.m, worse: string[] = [], f = (v: number, k = 1) => v.toLocaleString("pt-BR", { maximumFractionDigits: k });
  if (base) { if (m.maxDd > base.maxDd * 1.25 && m.maxDd > 5) worse.push(`queda de ${f(m.maxDd)}% contra ${f(base.maxDd)}% no teste`); if (m.trades >= 15 && m.avgR < Math.min(0, base.avgR - 0.25)) worse.push(`média de ${f(m.avgR, 2).replace("-", "−")}R por trade contra ${f(base.avgR, 2)}R`); if (m.trades >= 15 && base.pf && m.pf !== null && m.pf < base.pf * 0.6) worse.push(`fator de lucro de ${f(m.pf, 2)} contra ${f(base.pf, 2)}`); const mo = r.bars ? ((d[to - 1].t - d[Math.max(0, i0 - 1)].t) / 2592e6) : 0; if (mo > 1 && base.perMonth > 4 && m.trades / mo < base.perMonth * 0.4) worse.push("bem menos trades que no teste"); }
  return { r, d, state: r.open ? "pos" : fresh ? "sig" : "wait", last: fresh, net: ((m.net + (r.open?.pnl ?? 0)) / cfg.capital) * 100, worse };
}
