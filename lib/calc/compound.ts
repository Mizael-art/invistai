/** Simulação de juros compostos com aporte mensal. É conta de matemática: não usa nem promete resultado do TRADEON. */
export const LIMITS = { capital: 100_000_000, monthly: 10_000_000, months: 60, minRate: 0.5, maxRate: 5 } as const;
export interface CalcInput { capital: number; monthly: number; months: number; ratePct: number; /** um mês ruim a cada N meses (0 = nenhum) */ badEvery: number }
export interface CalcRow { month: number; start: number; ratePct: number; result: number; deposit: number; end: number }
export interface CalcOut { rows: CalcRow[]; invested: number; final: number; result: number }
const clamp = (v: number, a: number, b: number) => (Number.isFinite(v) ? Math.min(b, Math.max(a, v)) : a);
/** O mês rende sobre o saldo do início; o aporte entra no fim do mês. Mês ruim = perda do mesmo tamanho do ganho escolhido. */
export function compound(i: CalcInput): CalcOut {
  const capital = clamp(i.capital, 0, LIMITS.capital), monthly = clamp(i.monthly, 0, LIMITS.monthly), months = Math.round(clamp(i.months, 1, LIMITS.months)), rate = clamp(i.ratePct, LIMITS.minRate, LIMITS.maxRate);
  const rows: CalcRow[] = []; let bal = capital;
  for (let m = 1; m <= months; m++) {
    const r = i.badEvery > 0 && m % i.badEvery === 0 ? -rate : rate, result = bal * r / 100, start = bal;
    bal = start + result + monthly; rows.push({ month: m, start, ratePct: r, result, deposit: monthly, end: bal });
  }
  const invested = capital + monthly * months; return { rows, invested, final: bal, result: bal - invested };
}
/** "1.500,50", "1500.50" e "1500" viram número. Vazio ou inválido = 0. */
export function parseMoney(t: string): number {
  const s = t.replace(/[^\d.,]/g, ""); if (!s) return 0;
  const n = s.includes(",") ? s.replace(/\./g, "").replace(",", ".") : /^\d{1,3}(\.\d{3})+$/.test(s) ? s.replace(/\./g, "") : s; const v = Number(n); return Number.isFinite(v) ? v : 0;
}
