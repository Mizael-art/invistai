/** Desempenho da conta a partir dos trades fechados na corretora. Sem rede. */
export interface Closed { symbol: string; pnl: number; time: string }
export interface Perf { n: number; wins: number; losses: number; rate: number | null; total: number; pct: number | null; avgWin: number | null; avgLoss: number | null; best: Closed | null; worst: Closed | null; curve: number[]; coins: { symbol: string; n: number; wins: number; pnl: number }[] }
/** `balance` = saldo de agora sem o resultado em aberto. A % compara com o saldo do começo do período (saldo de agora menos o resultado); some se der uma base sem sentido. */
export function performance(rows: Closed[], balance: number | null): Perf {
  const l = rows.filter((x) => Number.isFinite(x.pnl) && Number.isFinite(Date.parse(x.time))).sort((a, b) => Date.parse(a.time) - Date.parse(b.time)), w = l.filter((x) => x.pnl > 0), d = l.filter((x) => x.pnl < 0), sum = (a: Closed[]) => a.reduce((s, x) => s + x.pnl, 0);
  const gain = sum(w), loss = sum(d), total = gain + loss, base = balance === null ? null : balance - total, m = new Map<string, { symbol: string; n: number; wins: number; pnl: number }>(); let run = 0; const curve = l.length ? [0] : [];
  for (const x of l) { run += x.pnl; curve.push(run); const c = m.get(x.symbol) ?? { symbol: x.symbol, n: 0, wins: 0, pnl: 0 }; c.n++; if (x.pnl > 0) c.wins++; c.pnl += x.pnl; m.set(x.symbol, c); }
  const by = [...l].sort((a, b) => b.pnl - a.pnl);
  return { n: l.length, wins: w.length, losses: d.length, rate: w.length + d.length ? (w.length / (w.length + d.length)) * 100 : null, total, pct: l.length && base !== null && base > 0 && balance! > 0 ? (total / base) * 100 : null,
    avgWin: w.length ? gain / w.length : null, avgLoss: d.length ? loss / d.length : null, best: by[0]?.pnl > 0 ? by[0] : null, worst: by.length && by[by.length - 1].pnl < 0 ? by[by.length - 1] : null, curve, coins: [...m.values()].sort((a, b) => b.pnl - a.pnl) };
}
