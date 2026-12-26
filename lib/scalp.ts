/** Contas da aba Scalp (sem rede). Resultado em dólares das duas contas simuladas de US$ 100 de cada robô. */
export interface ScalpRow { id: string; robot: "nasdaq" | "ouro"; symbol: string; side: "long" | "short"; entry: number; stop: number | null; status: "active" | "closed"; opened_at: string; closed_at: string | null; exit_price: number | null; reason: string | null; pnl_low: number | null; pnl_fee: number | null }
export interface RobotRow { robot: "nasdaq" | "ouro"; since: string; low: number; fee: number }
export const START = 100, NEED = 100;
export function scalpStats(robots: RobotRow[], rows: ScalpRow[]) {
  const done = rows.filter((r) => r.status === "closed" && r.pnl_low !== null).sort((a, b) => (a.closed_at ?? "").localeCompare(b.closed_at ?? "")), won = done.filter((r) => Number(r.pnl_low) > 0).length, base = robots.length * START, sum = (k: "low" | "fee") => robots.reduce((s, r) => s + Number(r[k]), 0);
  let v = base; const curve = [base, ...done.map((r) => (v += Number(r.pnl_low)))], months = new Map<string, { n: number; won: number; low: number; fee: number }>();
  for (const r of done) { const k = (r.closed_at ?? r.opened_at).slice(0, 7), m = months.get(k) ?? { n: 0, won: 0, low: 0, fee: 0 }; m.n++; if (Number(r.pnl_low) > 0) m.won++; m.low += Number(r.pnl_low); m.fee += Number(r.pnl_fee ?? 0); months.set(k, m); }
  const pct = (x: number) => (base ? (x / base - 1) * 100 : 0); return { trades: done.length, won, rate: done.length ? (won / done.length) * 100 : null, low: sum("low"), fee: sum("fee"), base, lowPct: pct(sum("low")), feePct: pct(sum("fee")), curve, months: [...months].reverse(), missing: Math.max(0, NEED - done.length) };
}
