/** Validação à frente (trades reais da simulação, depois do backtest). Estatística acumulada por estratégia, guardada em bot_state "meta:validation".
 *  Promove candidata para a conta principal e rebaixa validada que piorar — sempre com regras fixadas antes e margem estatística (IC 90%). */
import type { AccountCfg } from "./config";
export interface FStat { n: number; sumR: number; sumR2: number; gw: number; gl: number; wins: number; first: string | null; status: "lab" | "promoted" | "principal" | "demoted"; changedAt?: string;
  /** Agrupamento por dia de fechamento: 30 moedas caindo juntas são UM evento, não 30 provas independentes. nd = dias fechados; a/b/c = Σ S², Σ S·n, Σ n² por dia; cur = dia em curso. */
  days?: { nd: number; a: number; b: number; c: number; cur: { d: string; s: number; n: number } } }
export type Validation = Record<string, FStat>;
export const RULE = { minTrades: 40, minDays: 20, pf: 1.2, expR: 0.08 };
export const empty = (status: FStat["status"]): FStat => ({ n: 0, sumR: 0, sumR2: 0, gw: 0, gl: 0, wins: 0, first: null, status });
/** Registros de antes do agrupamento entram como um único dia (o do primeiro trade). */
const daysOf = (s: FStat): NonNullable<FStat["days"]> => s.days ?? { nd: 0, a: 0, b: 0, c: 0, cur: { d: s.first?.slice(0, 10) ?? "", s: s.sumR, n: s.n } };
export const dayCount = (s: FStat) => { const g = daysOf(s); return g.nd + (g.cur.n ? 1 : 0); };
export function addTrade(s: FStat, r: number, at: string): FStat {
  const g = daysOf(s), d = at.slice(0, 10), c = g.cur; const same = !c.n || c.d === d;
  const days = same ? { ...g, cur: { d, s: c.s + r, n: c.n + 1 } } : { nd: g.nd + 1, a: g.a + c.s * c.s, b: g.b + c.s * c.n, c: g.c + c.n * c.n, cur: { d, s: r, n: 1 } };
  return { ...s, n: s.n + 1, sumR: s.sumR + r, sumR2: s.sumR2 + r * r, gw: s.gw + Math.max(0, r), gl: s.gl + Math.max(0, -r), wins: s.wins + (r > 0 ? 1 : 0), first: s.first ?? at, days };
}
/** Média por trade com intervalo de 90% robusto a dias correlacionados (erro-padrão agrupado por dia). Com um dia só não há como medir o erro: intervalo infinito. */
export function summary(s: FStat) {
  const m = s.n ? s.sumR / s.n : 0, g = daysOf(s), k = dayCount(s), a = g.a + g.cur.s ** 2, b = g.b + g.cur.s * g.cur.n, c = g.c + g.cur.n ** 2;
  const se = k > 1 ? Math.sqrt((Math.max(0, a - 2 * m * b + m * m * c) * k) / (k - 1)) / s.n : s.n ? Infinity : 0;
  return { n: s.n, days: k, expR: m, pf: s.gl > 0 ? s.gw / s.gl : s.gw > 0 ? 99 : 0, winRate: s.n ? s.wins / s.n : 0, lo90: m - 1.645 * se, hi90: m + 1.645 * se };
}
/** Decide o novo status; null = sem mudança. */
export function decide(s: FStat): FStat["status"] | null {
  const x = summary(s); if (x.n < RULE.minTrades || x.days < RULE.minDays) return null;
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
  const k = dayCount(s); if (s.n >= RULE.minTrades && k >= RULE.minDays) return 0; if (!s.first || s.n < 2) return null; const days = (now - Date.parse(s.first)) / 864e5; if (days <= 0) return null;
  return Math.ceil(Math.max((RULE.minTrades - s.n) / (s.n / days), (RULE.minDays - k) / Math.min(1, k / Math.max(1, days))));
}
