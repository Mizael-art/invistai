/** Indicadores (arrays alinhados às velas; NaN onde ainda não há dados suficientes). Sem olhar para o futuro. */
export interface C { t: number; o: number; h: number; l: number; c: number; v: number }
export function ema(v: number[], n: number): number[] {
  const k = 2 / (n + 1); const out = new Array<number>(v.length).fill(NaN); let s = 0, e = NaN;
  for (let i = 0; i < v.length; i++) { if (i < n - 1) { s += v[i]; continue; } if (i === n - 1) { e = (s + v[i]) / n; } else e = v[i] * k + e * (1 - k); out[i] = e; }
  return out;
}
export function sma(v: number[], n: number): number[] {
  const out = new Array<number>(v.length).fill(NaN); let s = 0;
  for (let i = 0; i < v.length; i++) { s += v[i]; if (i >= n) s -= v[i - n]; if (i >= n - 1) out[i] = s / n; } return out;
}
export function atr(c: C[], n: number): number[] {
  const out = new Array<number>(c.length).fill(NaN); let a = NaN, s = 0;
  for (let i = 0; i < c.length; i++) {
    const tr = i === 0 ? c[i].h - c[i].l : Math.max(c[i].h - c[i].l, Math.abs(c[i].h - c[i - 1].c), Math.abs(c[i].l - c[i - 1].c));
    if (i < n) { s += tr; if (i === n - 1) { a = s / n; out[i] = a; } continue; }
    a = (a * (n - 1) + tr) / n; out[i] = a;
  } return out;
}
export function rsi(v: number[], n: number): number[] {
  const out = new Array<number>(v.length).fill(NaN); let g = 0, l = 0;
  for (let i = 1; i < v.length; i++) {
    const d = v[i] - v[i - 1], up = Math.max(d, 0), dn = Math.max(-d, 0);
    if (i <= n) { g += up; l += dn; if (i === n) { g /= n; l /= n; out[i] = l === 0 ? 100 : 100 - 100 / (1 + g / l); } continue; }
    g = (g * (n - 1) + up) / n; l = (l * (n - 1) + dn) / n; out[i] = l === 0 ? 100 : 100 - 100 / (1 + g / l);
  } return out;
}
/** Máxima/mínima dos N candles ANTERIORES (exclui o atual). */
export function donchian(c: C[], n: number): { hi: number[]; lo: number[] } {
  const hi = new Array<number>(c.length).fill(NaN), lo = new Array<number>(c.length).fill(NaN);
  for (let i = n; i < c.length; i++) { let h = -Infinity, l = Infinity; for (let j = i - n; j < i; j++) { if (c[j].h > h) h = c[j].h; if (c[j].l < l) l = c[j].l; } hi[i] = h; lo[i] = l; }
  return { hi, lo };
}
export function stdev(v: number[], n: number): number[] {
  const m = sma(v, n); const out = new Array<number>(v.length).fill(NaN);
  for (let i = n - 1; i < v.length; i++) { let s = 0; for (let j = i - n + 1; j <= i; j++) s += (v[j] - m[i]) ** 2; out[i] = Math.sqrt(s / n); } return out;
}
/** Supertrend: dir +1 alta / -1 baixa e a linha de stop. */
export function supertrend(c: C[], n: number, mult: number): { dir: number[]; line: number[] } {
  const a = atr(c, n); const dir = new Array<number>(c.length).fill(0), line = new Array<number>(c.length).fill(NaN);
  let up = NaN, dn = NaN, d = 1;
  for (let i = 0; i < c.length; i++) {
    if (!Number.isFinite(a[i])) continue; const mid = (c[i].h + c[i].l) / 2; const bu = mid - mult * a[i], bd = mid + mult * a[i];
    up = Number.isFinite(up) && c[i - 1].c > up ? Math.max(bu, up) : bu; dn = Number.isFinite(dn) && c[i - 1].c < dn ? Math.min(bd, dn) : bd;
    if (d === 1 && c[i].c < up) d = -1; else if (d === -1 && c[i].c > dn) d = 1;
    dir[i] = d; line[i] = d === 1 ? up : dn;
  } return { dir, line };
}
export function adx(c: C[], n: number): number[] {
  const out = new Array<number>(c.length).fill(NaN); let tr = 0, pd = 0, md = 0, ax = NaN; const dx: number[] = [];
  for (let i = 1; i < c.length; i++) {
    const up = c[i].h - c[i - 1].h, dn = c[i - 1].l - c[i].l; const p = up > dn && up > 0 ? up : 0, m = dn > up && dn > 0 ? dn : 0;
    const t = Math.max(c[i].h - c[i].l, Math.abs(c[i].h - c[i - 1].c), Math.abs(c[i].l - c[i - 1].c));
    if (i <= n) { tr += t; pd += p; md += m; if (i < n) continue; } else { tr = tr - tr / n + t; pd = pd - pd / n + p; md = md - md / n + m; }
    const pdi = (100 * pd) / tr, mdi = (100 * md) / tr; const x = pdi + mdi === 0 ? 0 : (100 * Math.abs(pdi - mdi)) / (pdi + mdi); dx.push(x);
    if (dx.length === n) ax = dx.reduce((s, y) => s + y, 0) / n; else if (dx.length > n) ax = (ax * (n - 1) + x) / n;
    if (dx.length >= n) out[i] = ax;
  } return out;
}
/** Agrega velas (ex.: 1h → 4h) alinhando pelo múltiplo do período em UTC. Só grupos completos. */
export function resample(c: C[], fromMs: number, toMs: number): C[] {
  const k = Math.round(toMs / fromMs); const out: C[] = []; let cur: C | null = null; let cnt = 0;
  for (const x of c) {
    const b = Math.floor(x.t / toMs) * toMs;
    if (!cur || cur.t !== b) { if (cur && cnt === k) out.push(cur); cur = { t: b, o: x.o, h: x.h, l: x.l, c: x.c, v: x.v }; cnt = 1; }
    else { cur.h = Math.max(cur.h, x.h); cur.l = Math.min(cur.l, x.l); cur.c = x.c; cur.v += x.v; cnt++; }
  }
  if (cur && cnt === k) out.push(cur); return out;
}
