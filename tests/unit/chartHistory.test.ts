import { describe, expect, it } from "vitest";
import { history, replay } from "@/lib/trading/chartHistory";
import type { Candle } from "@/lib/futures/market";
const M = 900e3, T = Math.floor(1.7e12 / 14400e3) * 14400e3;
function walk(seed: number, n: number): Candle[] { let x = seed * 7919; const r = () => ((x = (Math.imul(x, 1664525) + 1013904223) >>> 0) / 2 ** 32), g = () => (r() + r() + r() - 1.5) * 1.2; let p = 100, d = 0; return Array.from({ length: n }, (_, i) => { if (i % 24 === 0) d = g() * .35; const o = p, c = o * (1 + (g() + d) * .0022 * (r() < .07 ? 2.6 : 1)); p = c; return { t: T + i * M, o, h: Math.max(o, c) * (1 + r() * .0012), l: Math.min(o, c) * (1 - r() * .0012), c, v: 100 }; }); }
const agg = (c: Candle[]): Candle[] => { const o: Candle[] = []; for (let i = 0; i < c.length; i += 16) { const s = c.slice(i, i + 16); o.push({ t: s[0].t, o: s[0].o, h: Math.max(...s.map((x) => x.h)), l: Math.min(...s.map((x) => x.l)), c: s.at(-1)!.c, v: 1 }); } return o; };
describe("teste no histórico", () => {
  const c = walk(7, 1600), h = agg(c), a = replay({ symbol: "XUSDT", interval: "15", tick: 0.01, candles: c, htf: h });
  it("gera trades com custo descontado e conta certo", () => { const s = history(a, a.trades[0].setup, a.trades[0].side); expect(s.all.n).toBeGreaterThan(5); expect(s.same!.n).toBeGreaterThan(0); expect(s.all.n).toBe(a.trades.length); for (const t of a.trades) t.win ? expect(t.r).toBeGreaterThan(0.5) : expect(t.r).toBeLessThan(-1); });
  it("não olha o futuro: mudar as velas depois de um ponto não muda os trades encerrados antes", () => {
    const cut = 1100, alt = c.map((x, i) => (i > cut ? { ...x, o: x.o * 1.3, h: x.h * 1.3, l: x.l * 1.3, c: x.c * 1.3 } : x)), b = replay({ symbol: "XUSDT", interval: "15", tick: 0.01, candles: alt, htf: agg(alt) }); const lim = c[cut - 200].t, f = (r: typeof a) => r.trades.filter((t) => t.at < lim); expect(f(b).slice(0, -1)).toEqual(f(a).slice(0, -1)); expect(f(a).length).toBeGreaterThan(2);
  });
  it("respeita o limite de tempo", () => { const t = Date.now(); const r = replay({ symbol: "XUSDT", interval: "15", tick: 0.01, candles: c, htf: h, budgetMs: 5 }); expect(Date.now() - t).toBeLessThan(400); expect(r.bars).toBeLessThan(a.bars); });
});
