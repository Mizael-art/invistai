import { describe, expect, it } from "vitest";
import { history, replay } from "@/lib/trading/chartHistory";
import { readChart } from "@/lib/trading/chartRead";
import type { Candle } from "@/lib/futures/market";
const M = 900e3, T = Math.floor(1.7e12 / 14400e3) * 14400e3;
function walk(seed: number, n: number): Candle[] { let x = seed * 7919; const r = () => ((x = (Math.imul(x, 1664525) + 1013904223) >>> 0) / 2 ** 32), g = () => (r() + r() + r() - 1.5) * 1.2; let p = 100, d = 0; return Array.from({ length: n }, (_, i) => { if (i % 24 === 0) d = g() * .35; const o = p, c = o * (1 + (g() + d) * .0022 * (r() < .07 ? 2.6 : 1)); p = c; return { t: T + i * M, o, h: Math.max(o, c) * (1 + r() * .0012), l: Math.min(o, c) * (1 - r() * .0012), c, v: 100 }; }); }
const agg = (c: Candle[]): Candle[] => { const o: Candle[] = []; for (let i = 0; i < c.length; i += 16) { const s = c.slice(i, i + 16); o.push({ t: s[0].t, o: s[0].o, h: Math.max(...s.map((x) => x.h)), l: Math.min(...s.map((x) => x.l)), c: s.at(-1)!.c, v: 1 }); } return o; };
describe("teste no histórico", () => {
  const c = walk(7, 6400), h = agg(c), a = replay({ symbol: "XUSDT", interval: "15", tick: 0.01, candles: c, htf: h });
  it("gera trades com custo descontado e conta certo", () => { const s = history(a, a.trades[0].setup, a.trades[0].side); expect(s.all.n).toBeGreaterThan(5); expect(s.same!.n).toBeGreaterThan(0); expect(s.all.n).toBe(a.trades.length); for (const t of a.trades) expect(t.win).toBe(t.r > 0); expect(a.trades.every((t) => t.r > -3 && t.end > t.at)).toBe(true); });
  it("não olha o futuro: mudar as velas depois de um ponto não muda os trades encerrados antes", () => {
    const cut = 4400, alt = c.map((x, i) => (i > cut ? { ...x, o: x.o * 1.3, h: x.h * 1.3, l: x.l * 1.3, c: x.c * 1.3 } : x)), b = replay({ symbol: "XUSDT", interval: "15", tick: 0.01, candles: alt, htf: agg(alt) }); const lim = c[cut - 200].t, f = (r: typeof a) => r.trades.filter((t) => t.at < lim); expect(f(b).slice(0, -1)).toEqual(f(a).slice(0, -1)); expect(f(a).length).toBeGreaterThan(2);
  });
  it("usa a mesma regra do gráfico: cada trade do teste é uma ideia confirmada na leitura daquele momento", () => { let ok = 0; for (const t of a.trades.slice(0, 8)) { const k = c.findIndex((x) => x.t === t.at), hk = h.findIndex((x) => x.t + 16 * M > c[k].t + M); const r = readChart({ symbol: "XUSDT", interval: "15", tick: 1e-6, candles: [...c.slice(0, k + 1), { ...c[k + 1], h: c[k + 1].o, l: c[k + 1].o, c: c[k + 1].o }], htf: h.slice(0, hk + 1) })!; expect(r.idea).toMatchObject({ side: t.side, setup: t.setup, confirmed: true, age: 0 }); ok++; } expect(ok).toBeGreaterThan(3); });
});
