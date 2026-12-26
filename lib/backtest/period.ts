/** Teste no passado: recorta a curva do backtest no período escolhido. Sem rede. Só saldo por dia e resultado dos trades. */
export interface Track { start: number; eq: number[]; trades: number[][] }
export interface MonthRow { key: string; pct: number; end: number; trades: number }
export interface PeriodOut { days: number; final: number; pct: number; drop: number; trades: number; won: number; good: number; bad: number; months: MonthRow[]; curve: number[] }
const DAY = 864e5;
export const toDay = (iso: string) => (/^\d{4}-\d{2}-\d{2}$/.test(iso) ? Math.floor(Date.parse(`${iso}T00:00:00Z`) / DAY) : NaN);
export const toIso = (d: number) => new Date(d * DAY).toISOString().slice(0, 10);
/** Primeiro e último dia com dado. */
export const range = (t: Track): [number, number] => [t.start, t.start + t.eq.length - 1];
/** Datas trocadas, fora do alcance ou inválidas viram o período válido mais próximo, com pelo menos 30 dias. */
export function fit(t: Track, from: number, to: number): [number, number] {
  const [a, b] = range(t); let x = Number.isFinite(from) ? from : a, y = Number.isFinite(to) ? to : b; if (x > y) [x, y] = [y, x]; x = Math.min(Math.max(x, a), b - 30); y = Math.max(Math.min(y, b), x + 30); return [x, y];
}
/** Últimos `months` meses com dado. */
export function lastMonths(t: Track, months: number): [number, number] { const b = range(t)[1], d = new Date(b * DAY); d.setUTCMonth(d.getUTCMonth() - months); return fit(t, Math.floor(d.getTime() / DAY), b); }
export function runPeriod(t: Track, from: number, to: number, capital: number): PeriodOut {
  const [x, y] = fit(t, from, to), i0 = x - t.start, i1 = y - t.start, k = capital / t.eq[i0], curve = t.eq.slice(i0, i1 + 1).map((v) => v * k), inside = t.trades.filter((q) => q[0] >= i0 && q[0] < i1), months: MonthRow[] = [];
  let peak = capital, drop = 0; for (const v of curve) { peak = Math.max(peak, v); drop = Math.max(drop, 1 - v / peak); }
  for (let i = 0, open = capital; i < curve.length - 1; ) { const key = toIso(x + i).slice(0, 7); let j = i; while (j < curve.length - 1 && toIso(x + j).slice(0, 7) === key) j++; months.push({ key, pct: (curve[j] / open - 1) * 100, end: curve[j], trades: inside.filter((q) => q[0] - i0 >= i && q[0] - i0 < j).length }); open = curve[j]; i = j; }
  const final = curve[curve.length - 1]; return { days: y - x, final, pct: (final / capital - 1) * 100, drop: drop * 100, trades: inside.length, won: inside.filter((q) => q[1] > 0).length, good: months.filter((m) => m.pct > 0.05).length, bad: months.filter((m) => m.pct < -0.05).length, months, curve };
}
/** Vários métodos ligados juntos: o dinheiro é dividido em partes iguais no começo do período e cada parte segue o seu método. Devolve uma curva só, que já começa em `from`. */
export function combine(ts: Track[], from: number, to: number): Track {
  if (ts.length === 1) return ts[0]; const [x, y] = fit(ts[0], from, to);
  return { start: x, eq: Array.from({ length: y - x + 1 }, (_, i) => ts.reduce((s, t) => s + (1000 / ts.length) * (t.eq[x - t.start + i] / t.eq[x - t.start]), 0)), trades: ts.flatMap((t) => t.trades.filter((q) => q[0] + t.start >= x && q[0] + t.start < y).map((q) => [q[0] + t.start - x, q[1]])).sort((a, b) => a[0] - b[0]) };
}
/** Todos os períodos do mesmo tamanho, começando a cada 7 dias: mostra se a data escolhida foi sorte. Com vários métodos, divide o dinheiro em cada começo. */
export function sameLength(t: Track | Track[], days: number): { n: number; worst: number; median: number; best: number; lossShare: number } | null {
  const ts = Array.isArray(t) ? t : [t], r: number[] = []; for (let i = 0; i + days < ts[0].eq.length; i += 7) r.push((ts.reduce((s, z) => s + z.eq[i + days] / z.eq[i], 0) / ts.length - 1) * 100); if (r.length < 8) return null; r.sort((a, b) => a - b); return { n: r.length, worst: r[0], median: r[r.length >> 1], best: r[r.length - 1], lossShare: (r.filter((v) => v < 0).length / r.length) * 100 };
}
