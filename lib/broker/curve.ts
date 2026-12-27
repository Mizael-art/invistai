/** Patrimônio dos últimos 7 dias, andando para trás a partir do saldo atual: só com pelo menos 3 trades fechados (nada é inventado). */
export function weekCurve(s: { equityUsd: number | null; unrealizedPnlUsd: number | null; closedPnl: { pnl: number; time: string }[] }): number[] | undefined {
  const week = Date.now() - 7 * 864e5, done = s.closedPnl.filter((x) => Date.parse(x.time) >= week).sort((a, b) => Date.parse(a.time) - Date.parse(b.time)); if (s.equityUsd === null || done.length < 3) return undefined;
  let v = s.equityUsd - (s.unrealizedPnlUsd ?? 0) - done.reduce((a, x) => a + x.pnl, 0); return [v, ...done.map((x) => (v += x.pnl)), s.equityUsd];
}
