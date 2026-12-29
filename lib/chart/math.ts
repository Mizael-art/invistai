/** Contas básicas dos indicadores. Todas recebem e devolvem listas do mesmo tamanho; onde ainda não há dados suficientes vem NaN. */
export type Nums = number[];
export const nan = (n: number): Nums => new Array<number>(n).fill(NaN);
export const map2 = (a: Nums, b: Nums, f: (x: number, y: number) => number): Nums => a.map((x, i) => f(x, b[i]));
export const sub = (a: Nums, b: Nums) => map2(a, b, (x, y) => x - y);
export const add = (a: Nums, b: Nums) => map2(a, b, (x, y) => x + y);
export const mul = (a: Nums, k: number) => a.map((x) => x * k);
/** Divisão em que denominador zero vira 0 (mercado parado), e não infinito. */
export const div = (a: Nums, b: Nums) => map2(a, b, (x, y) => (Number.isNaN(x) || Number.isNaN(y) ? NaN : y === 0 ? 0 : x / y));
export const lag = (a: Nums, n = 1): Nums => a.map((_, i) => (i >= n && i - n < a.length ? a[i - n] : NaN));
export const chg = (a: Nums, n = 1) => sub(a, lag(a, n));
/** Aplica `f` na janela dos últimos n valores; só quando todos existem. */
export function win(a: Nums, n: number, f: (from: number, to: number) => number): Nums {
  const out = nan(a.length); let ok = 0;
  for (let i = 0; i < a.length; i++) { ok = Number.isNaN(a[i]) ? 0 : ok + 1; if (ok >= n) out[i] = f(i - n + 1, i); }
  return out;
}
export const sum = (a: Nums, n: number) => win(a, n, (f, t) => { let s = 0; for (let i = f; i <= t; i++) s += a[i]; return s; });
export const sma = (a: Nums, n: number) => mul(sum(a, n), 1 / n);
export const highest = (a: Nums, n: number) => win(a, n, (f, t) => { let m = -Infinity; for (let i = f; i <= t; i++) if (a[i] > m) m = a[i]; return m; });
export const lowest = (a: Nums, n: number) => win(a, n, (f, t) => { let m = Infinity; for (let i = f; i <= t; i++) if (a[i] < m) m = a[i]; return m; });
/** Suavização que começa pela média simples dos n primeiros (como TradingView e corretoras). */
function smooth(a: Nums, n: number, k: number): Nums {
  const out = nan(a.length); let c = 0, s = 0, e = NaN;
  for (let i = 0; i < a.length; i++) { const x = a[i]; if (Number.isNaN(x)) continue; if (c < n) { s += x; if (++c === n) out[i] = e = s / n; } else out[i] = e = x * k + e * (1 - k); }
  return out;
}
export const ema = (a: Nums, n: number) => smooth(a, n, 2 / (n + 1));
/** Média de Wilder (RSI, ATR, ADX). */
export const rma = (a: Nums, n: number) => smooth(a, n, 1 / n);
export const wma = (a: Nums, n: number) => win(a, n, (f, t) => { let s = 0; for (let i = f; i <= t; i++) s += a[i] * (i - f + 1); return s / ((n * (n + 1)) / 2); });
export const hma = (a: Nums, n: number) => wma(sub(mul(wma(a, Math.max(1, Math.floor(n / 2))), 2), wma(a, n)), Math.max(1, Math.floor(Math.sqrt(n))));
/** Desvio-padrão da população, o mesmo das Bandas de Bollinger. */
export const stdev = (a: Nums, n: number) => win(a, n, (f, t) => { let m = 0; for (let i = f; i <= t; i++) m += a[i]; m /= n; let v = 0; for (let i = f; i <= t; i++) v += (a[i] - m) ** 2; return Math.sqrt(v / n); });
export const meanDev = (a: Nums, n: number) => win(a, n, (f, t) => { let m = 0; for (let i = f; i <= t; i++) m += a[i]; m /= n; let v = 0; for (let i = f; i <= t; i++) v += Math.abs(a[i] - m); return v / n; });
/** Reta de mínimos quadrados na janela; `at` = posição a partir da última vela (0 = agora). */
export const linreg = (a: Nums, n: number, at = 0) => win(a, n, (f, t) => { const [m, b] = line(a, f, t); return b + m * (n - 1 - at); });
export const slope = (a: Nums, n: number) => win(a, n, (f, t) => line(a, f, t)[0]);
export function line(a: Nums, f: number, t: number): [number, number] {
  const n = t - f + 1; let sx = 0, sy = 0, sxy = 0, sxx = 0; for (let i = 0; i < n; i++) { const y = a[f + i]; sx += i; sy += y; sxy += i * y; sxx += i * i; }
  const d = n * sxx - sx * sx, m = d === 0 ? 0 : (n * sxy - sx * sy) / d; return [m, (sy - m * sx) / n];
}
export const cum = (a: Nums): Nums => { let s = 0; return a.map((x) => (s += Number.isNaN(x) ? 0 : x)); };
export const rsi = (a: Nums, n: number): Nums => { const d = chg(a); const u = rma(d.map((x) => (Number.isNaN(x) ? NaN : Math.max(x, 0))), n), w = rma(d.map((x) => (Number.isNaN(x) ? NaN : Math.max(-x, 0))), n); return u.map((x, i) => (Number.isNaN(x) ? NaN : w[i] === 0 ? (x === 0 ? 50 : 100) : 100 - 100 / (1 + x / w[i]))); };
/** Posição (0 a 100) do valor dentro da faixa da janela. */
export const stoch = (c: Nums, h: Nums, l: Nums, n: number): Nums => { const hh = highest(h, n), ll = lowest(l, n); return c.map((x, i) => (Number.isNaN(hh[i]) || Number.isNaN(ll[i]) ? NaN : hh[i] === ll[i] ? 50 : (100 * (x - ll[i])) / (hh[i] - ll[i]))); };
/** Topos e fundos confirmados: o ponto i só é conhecido em i + r. */
export function pivots(h: Nums, l: Nums, left: number, right = left): { i: number; at: number; p: number; k: "h" | "l" }[] {
  const out: { i: number; at: number; p: number; k: "h" | "l" }[] = [];
  for (let i = left; i + right < h.length; i++) { let hi = true, lo = true; for (let j = i - left; j <= i + right && (hi || lo); j++) { if (j === i) continue; if (j < i ? h[j] >= h[i] : h[j] > h[i]) hi = false; if (j < i ? l[j] <= l[i] : l[j] < l[i]) lo = false; } if (hi) out.push({ i, at: i + right, p: h[i], k: "h" }); if (lo) out.push({ i, at: i + right, p: l[i], k: "l" }); }
  return out;
}
