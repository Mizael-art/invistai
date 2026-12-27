/** Desempenho da conta a partir dos trades fechados na corretora. Sem rede. */
export interface Closed { symbol: string; pnl: number; time: string }
export interface Perf { n: number; wins: number; losses: number; rate: number | null; total: number; pct: number | null; /** saldo do começo do período, base da % */ base: number | null; avgWin: number | null; avgLoss: number | null; best: Closed | null; worst: Closed | null; curve: number[]; coins: { symbol: string; n: number; wins: number; pnl: number }[] }
/** `balance` = saldo de agora sem o resultado em aberto. A % compara com o saldo do começo do período (saldo de agora menos o resultado); some se der uma base sem sentido. */
export function performance(rows: Closed[], balance: number | null): Perf {
  const l = rows.filter((x) => Number.isFinite(x.pnl) && Number.isFinite(Date.parse(x.time))).sort((a, b) => Date.parse(a.time) - Date.parse(b.time)), w = l.filter((x) => x.pnl > 0), d = l.filter((x) => x.pnl < 0), sum = (a: Closed[]) => a.reduce((s, x) => s + x.pnl, 0);
  const gain = sum(w), loss = sum(d), total = gain + loss, base = balance === null ? null : balance - total, m = new Map<string, { symbol: string; n: number; wins: number; pnl: number }>(); let run = 0; const curve = l.length ? [0] : [];
  for (const x of l) { run += x.pnl; curve.push(run); const c = m.get(x.symbol) ?? { symbol: x.symbol, n: 0, wins: 0, pnl: 0 }; c.n++; if (x.pnl > 0) c.wins++; c.pnl += x.pnl; m.set(x.symbol, c); }
  const ok = base !== null && base > 0 && balance! > 0, by = [...l].sort((a, b) => b.pnl - a.pnl);
  return { n: l.length, wins: w.length, losses: d.length, rate: w.length + d.length ? (w.length / (w.length + d.length)) * 100 : null, total, pct: l.length && ok ? (total / base!) * 100 : null, base: ok ? base : null,
    avgWin: w.length ? gain / w.length : null, avgLoss: d.length ? loss / d.length : null, best: by[0]?.pnl > 0 ? by[0] : null, worst: by.length && by[by.length - 1].pnl < 0 ? by[by.length - 1] : null, curve, coins: [...m.values()].sort((a, b) => b.pnl - a.pnl) };
}
export interface Day { day: string; pnl: number; n: number; sum: number }
/** Resultado de cada dia do período (dia de Brasília), com os dias sem trade zerados, e o acumulado até ele. A soma final é igual ao total. */
export function daily(rows: Closed[], days: number, now: number): Day[] {
  const D = 864e5, dia = (ms: number) => Math.floor((ms - 3 * 36e5) / D), a = dia(now - days * D), out: Day[] = Array.from({ length: dia(now) - a + 1 }, (_, i) => ({ day: new Date((a + i) * D).toISOString().slice(0, 10), pnl: 0, n: 0, sum: 0 }));
  for (const x of rows) { const t = Date.parse(x.time); if (!Number.isFinite(x.pnl) || !Number.isFinite(t)) continue; const d = out[Math.max(0, Math.min(out.length - 1, dia(t) - a))]; d.pnl += x.pnl; d.n++; }
  let run = 0; for (const d of out) { run += d.pnl; d.sum = run; } return out;
}
/** Linhas de valor redondo para o eixo, sempre com o zero. */
export function ticks(lo: number, hi: number): number[] {
  const a = Math.min(0, lo), b = Math.max(0, hi), raw = (b - a || 1) / 3, p = 10 ** Math.floor(Math.log10(raw)), step = [1, 2, 2.5, 5, 10].find((k) => k * p >= raw - 1e-12)! * p, i0 = Math.floor(a / step + 1e-9), i1 = Math.ceil(b / step - 1e-9);
  return Array.from({ length: Math.max(1, i1 - i0) + 1 }, (_, i) => (i0 + i) * step);
}
export interface CalDay { d: number; pnl: number; n: number; coins: { symbol: string; pnl: number; n: number }[] }
export interface Month { key: string; /** 0 = domingo */ first: number; size: number; /** dia de hoje, se for o mês atual */ today: number | null; total: number; pct: number | null; n: number; days: CalDay[] }
/** Calendário: meses que cabem inteiros nos últimos `span` dias (e o atual), do mais novo para o mais antigo. `days` só traz os dias com trade.
 *  A % do mês compara com o saldo do começo dele: saldo de agora menos tudo que fechou desde então. */
export function months(rows: Closed[], balance: number | null, span: number, now: number): Month[] {
  const D = 864e5, br = (ms: number) => new Date(ms - 3 * 36e5), hoje = br(now), limite = Math.floor(br(now - span * D).getTime() / D), l = rows.filter((x) => Number.isFinite(x.pnl) && Number.isFinite(Date.parse(x.time))).map((x) => ({ x, iso: br(Math.min(Date.parse(x.time), now)).toISOString() })), out: Month[] = [];
  for (let k = 0; k < 13; k++) {
    const ini = Date.UTC(hoje.getUTCFullYear(), hoje.getUTCMonth() - k, 1); if (k && ini / D <= limite) break;
    const key = new Date(ini).toISOString().slice(0, 7), a = new Date(ini), m = l.filter((y) => y.iso.startsWith(key)), dias = new Map<number, CalDay>();
    for (const { x, iso } of m) { const d = +iso.slice(8, 10), c = dias.get(d) ?? { d, pnl: 0, n: 0, coins: [] }; c.pnl += x.pnl; c.n++; const q = c.coins.find((z) => z.symbol === x.symbol); if (q) { q.pnl += x.pnl; q.n++; } else c.coins.push({ symbol: x.symbol, pnl: x.pnl, n: 1 }); dias.set(d, c); }
    const total = m.reduce((s, y) => s + y.x.pnl, 0), base = balance === null || balance <= 0 ? null : balance - l.filter((y) => y.iso.slice(0, 7) >= key).reduce((s, y) => s + y.x.pnl, 0);
    out.push({ key, first: a.getUTCDay(), size: new Date(Date.UTC(a.getUTCFullYear(), a.getUTCMonth() + 1, 0)).getUTCDate(), today: k ? null : hoje.getUTCDate(), total, pct: m.length && base !== null && base > 0 ? (total / base) * 100 : null, n: m.length, days: [...dias.values()].sort((p, q) => p.d - q.d).map((c) => ({ ...c, coins: c.coins.sort((p, q) => q.pnl - p.pnl) })) });
  }
  return out;
}
