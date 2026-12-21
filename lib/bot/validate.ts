/** Validação à frente (trades reais da simulação, depois do backtest). Estatística acumulada por estratégia, guardada em bot_state "meta:validation".
 *  Promove candidata para a conta principal e rebaixa validada que piorar — sempre com regras fixadas antes e margem estatística (IC 90%). */
import type { AccountCfg } from "./config";
export interface FStat { n: number; sumR: number; sumR2: number; gw: number; gl: number; wins: number; first: string | null; status: "lab" | "promoted" | "principal" | "demoted"; changedAt?: string }
export type Validation = Record<string, FStat>;
export const RULE = { minTrades: 40, pf: 1.2, expR: 0.08 };
export const empty = (status: FStat["status"]): FStat => ({ n: 0, sumR: 0, sumR2: 0, gw: 0, gl: 0, wins: 0, first: null, status });
export function addTrade(s: FStat, r: number, at: string): FStat {
  return { ...s, n: s.n + 1, sumR: s.sumR + r, sumR2: s.sumR2 + r * r, gw: s.gw + Math.max(0, r), gl: s.gl + Math.max(0, -r), wins: s.wins + (r > 0 ? 1 : 0), first: s.first ?? at };
}
export function summary(s: FStat) {
  const m = s.n ? s.sumR / s.n : 0; const sd = s.n > 1 ? Math.sqrt(Math.max(0, (s.sumR2 - s.n * m * m) / (s.n - 1))) : 0; const se = s.n ? sd / Math.sqrt(s.n) : 0;
  return { n: s.n, expR: m, pf: s.gl > 0 ? s.gw / s.gl : s.gw > 0 ? 99 : 0, winRate: s.n ? s.wins / s.n : 0, lo90: m - 1.645 * se, hi90: m + 1.645 * se };
}
/** Decide o novo status; null = sem mudança. */
export function decide(s: FStat): FStat["status"] | null {
  const x = summary(s); if (x.n < RULE.minTrades) return null;
  if (s.status === "lab" && x.pf >= RULE.pf && x.expR >= RULE.expR && x.lo90 > 0) return "promoted";
  if ((s.status === "principal" || s.status === "promoted") && x.hi90 < 0) return "demoted";
  return null;
}
/** Contas efetivas: promovidas passam para a principal; rebaixadas vão para o laboratório swing. */
export function effective(cfg: AccountCfg[], v: Validation): AccountCfg[] {
  const all = cfg.flatMap((a) => a.strategies.map((s) => ({ a: a.id, s })));
  const st = (id: string, home: string) => v[id]?.status ?? (home === "principal" ? "principal" : "lab");
  return cfg.map((a) => ({ ...a, strategies: all.filter(({ a: home, s }) => {
    const x = st(s.id, home);
    if (a.id === "principal") return home === "principal" ? x !== "demoted" : x === "promoted";
    if (home === a.id) return x !== "promoted";
    return a.id === "lab_swing" && home === "principal" && x === "demoted";
  }).map(({ s }) => s) }));
}
/** Tempo estimado para atingir o mínimo de trades, pelo ritmo atual. */
export function eta(s: FStat, now = Date.now()): number | null {
  if (s.n >= RULE.minTrades) return 0; if (!s.first || s.n < 2) return null; const days = (now - Date.parse(s.first)) / 864e5; if (days <= 0) return null;
  return Math.ceil((RULE.minTrades - s.n) / (s.n / days));
}
