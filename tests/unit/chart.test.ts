import { describe, expect, it } from "vitest";
import { blocks, cleanParams, colsOf, gaps, heikin, IND, INDICATORS, profile, structure, vwap, zigzag } from "@/lib/chart/indicators";
import { ema, hma, pivots, rma, rsi, sma, stdev, wma } from "@/lib/chart/math";
import { cleanStrategy, CONDS, lastSignal, PRESETS, signals } from "@/lib/chart/strategy";
import type { Candle } from "@/lib/futures/market";

/** Mercado de mentira, sempre igual, com tendência, queda e lateral. */
function market(n: number, seed = 7): Candle[] { let s = seed, p = 100; const r = () => ((s = (s * 16807) % 2147483647) / 2147483647); return Array.from({ length: n }, (_, i) => { const o = p; p = Math.max(5, p * (1 + (r() - 0.5) * 0.03 + Math.sin(i / 40) * 0.004)); const h = Math.max(o, p) * (1 + r() * 0.008), l = Math.min(o, p) * (1 - r() * 0.008); return { t: 1.7e12 + i * 36e5, o, h, l, c: p, v: 100 + r() * 900 }; }); }
const D = market(900);
const near = (a: number, b: number, e = 1e-6) => expect(Math.abs(a - b)).toBeLessThan(e);
const bar = (i: number, o: number, h: number, l: number, c: number, v = 10): Candle => ({ t: i * 36e5, o, h, l, c, v });

describe("contas básicas, conferidas à mão", () => {
  it("médias", () => { const a = [1, 2, 3, 4, 5, 6]; expect(sma(a, 3).slice(2)).toEqual([2, 3, 4, 5]); expect(ema(a, 3).slice(2)).toEqual([2, 3, 4, 5]); near(wma([1, 2, 4], 3)[2], (1 + 4 + 12) / 6); near(rma([2, 4, 8], 2)[2], 5.5); near(stdev([2, 4, 4, 4, 5, 5, 7, 9], 8)[7], 2); expect(hma(a, 4).at(-1)).toBeCloseTo(6, 5); });
  it("RSI de Wilder: exemplo clássico dá 70,46 e depois 66,25", () => { const c = [44.34, 44.09, 44.15, 43.61, 44.33, 44.83, 45.1, 45.42, 45.84, 46.08, 45.89, 46.03, 45.61, 46.28, 46.28, 46.0]; const r = rsi(c, 14); near(r[14], 70.46, 0.1); near(r[15], 66.25, 0.1); expect(rsi(c.map(() => 5), 14)[15]).toBe(50); });
  it("VWAP reinicia no dia novo", () => { const d = [bar(22, 10, 10, 10, 10, 1), bar(23, 20, 20, 20, 20, 3), bar(24, 50, 50, 50, 50, 5)]; expect(vwap(d, 0).v).toEqual([10, 17.5, 50]); });
  it("pivô só conta depois de confirmado", () => { expect(pivots([1, 2, 5, 2, 1], [1, 2, 5, 2, 1], 2)).toEqual([{ i: 2, at: 4, p: 5, k: "h" }]); });
  it("Heikin Ashi", () => { const h = heikin([bar(0, 10, 14, 8, 12), bar(1, 12, 16, 11, 15)]); expect(h[0]).toMatchObject({ o: 11, c: 11 }); expect(h[1]).toMatchObject({ o: 11, c: 13.5, h: 16, l: 11 }); });
});

describe("catálogo de indicadores", () => {
  it("mais de 80, sem nome nem código repetido", () => { expect(INDICATORS.length).toBeGreaterThan(80); expect(IND.size).toBe(INDICATORS.length); expect(new Set(INDICATORS.map((x) => x.n)).size).toBe(INDICATORS.length); });
  for (const x of INDICATORS) it(`${x.id}: tamanho certo, sem infinito, dentro da faixa e com valor no fim`, () => {
    const p = x.p.map((q) => q[1]), r = x.f(D, p); for (const c of colsOf(x, p)) { const a = r[c.k]; expect(a, c.k).toHaveLength(D.length); expect(a.some((v) => Number.isFinite(v)), c.k).toBe(true); expect(a.every((v) => Number.isNaN(v) || Number.isFinite(v)), c.k).toBe(true); if (x.min !== undefined) expect(Math.min(...a.filter(Number.isFinite))).toBeGreaterThanOrEqual(x.min - 1e-6); if (x.max !== undefined) expect(Math.max(...a.filter(Number.isFinite))).toBeLessThanOrEqual(x.max + 1e-6); }
    expect(() => x.f([], p)).not.toThrow(); expect(() => x.f(D.slice(0, 1), p)).not.toThrow(); expect(() => x.f(D.map((q) => ({ ...q, o: 5, h: 5, l: 5, c: 5, v: 0 })), p)).not.toThrow(); expect(cleanParams(x, p)).toEqual(p); });
  it("replay honesto: o passado não muda quando chegam velas novas (fora os que avisam)", () => {
    const late = new Set(["LRC", "ICHI", "FRAC", "HV"]);
    for (const x of INDICATORS) { if (late.has(x.id)) continue; const p = x.p.map((q) => q[1]), a = x.f(D, p), b = x.f(D.slice(0, 700), p); for (const c of colsOf(x, p)) for (const i of [300, 500, 699]) { const u = a[c.k][i], v = b[c.k][i]; if (Number.isNaN(u)) expect(v, `${x.id}.${c.k}`).toBeNaN(); else expect(Math.abs(u - v), `${x.id}.${c.k}@${i}`).toBeLessThan(1e-6 * Math.max(1, Math.abs(u))); } } });
  it("parâmetro absurdo é corrigido", () => { const s = IND.get("SMA")!; expect(cleanParams(s, [-3])).toEqual([1]); expect(cleanParams(s, [1e9])).toEqual([1000]); expect(cleanParams(s, [NaN])).toEqual([20]); expect(cleanParams(IND.get("BB")!, [20, 1.5])).toEqual([20, 1.5]); });
});

describe("estrutura, FVG e order block", () => {
  it("FVG: acha o vazio e fecha quando é preenchido", () => { const d = [...Array.from({ length: 16 }, (_, i) => bar(i, 10, 10.5, 9.5, 10)), bar(16, 10, 13, 10, 13), bar(17, 13, 14, 12, 13.5), bar(18, 13.5, 13.6, 10.4, 11)]; const g = gaps(d, 0.25); expect(g).toEqual([{ i: 16, end: 18, hi: 12, lo: 10.5, up: true }]); });
  it("quebra é sempre depois do pivô confirmado; CHoCH só quando vira", () => { const s = structure(D, 5); expect(s.length).toBeGreaterThan(10); let dir = 0; for (const b of s) { expect(b.at).toBeGreaterThan(b.from + 5); expect(b.choch).toBe(dir !== 0 && dir !== (b.up ? 1 : -1)); dir = b.up ? 1 : -1; expect(b.up ? D[b.at].c > b.p : D[b.at].c < b.p).toBe(true); } });
  it("order block só vale depois da quebra e acaba num fechamento além dele", () => { const o = blocks(D, 5); expect(o.length).toBeGreaterThan(5); for (const b of o) { expect(b.from).toBeGreaterThan(b.i); if (b.end !== null) expect(b.up ? D[b.end].c < b.lo : D[b.end].c > b.hi).toBe(true); } });
  it("zigzag alterna e perfil soma o volume todo", () => { const z = zigzag(D, 5); z.forEach((x, i) => i && expect(x.k).not.toBe(z[i - 1].k)); const p = profile(D, 40, 70)!; near(p.tot.reduce((a, b) => a + b, 0), D.reduce((a, b) => a + b.v, 0), 1e-3); expect(p.poc).toBeGreaterThanOrEqual(p.from); expect(p.poc).toBeLessThanOrEqual(p.to); });
});

describe("estratégias do usuário", () => {
  it("nenhuma condição olha o futuro", () => { for (const c of CONDS) for (const up of [true, false]) { const n = c.num?.def ?? 0, a = c.f(D, up, n); expect(a).toHaveLength(D.length); for (const cut of [350, 512, 733]) expect(c.f(D.slice(0, cut + 1), up, n)[cut], `${c.id} ${up} ${cut}`).toBe(a[cut]); } });
  it("toda condição acontece alguma vez", () => { const big = [D, market(900, 11), market(900, 99)]; for (const c of CONDS) for (const up of [true, false]) expect(big.some((d) => c.f(d, up, c.num?.def ?? 0).some(Boolean)), `${c.id} ${up}`).toBe(true); });
  it("sinal exige todas as condições juntas e conta uma vez só", () => { const s = PRESETS[0], all = signals(D, s); for (const x of all) { for (const r of s.rules) { const c = CONDS.find((q) => q.id === r.c)!; expect(c.f(D, x.dir === "long", r.n ?? c.num?.def ?? 0)[x.i]).toBe(true); } } const long = all.filter((x) => x.dir === "long").map((x) => x.i); long.forEach((x, i) => i && expect(x).toBeGreaterThan(long[i - 1] + 1)); });
  it("último sinal respeita a idade", () => { const s = PRESETS.find((p) => p.id === "p-break")!, all = signals(D, s), x = all.at(-1)!; expect(all.length).toBeGreaterThan(0); const cut = D.slice(0, x.i + 3); expect(lastSignal(cut, s, 2)).toMatchObject({ dir: x.dir, ago: 2 }); expect(lastSignal(cut, s, 1)).toBeNull(); });
  it("estratégia estragada não passa", () => { expect(cleanStrategy(null)).toBeNull(); expect(cleanStrategy({ id: "a", name: " ", dir: "x", rules: [{ c: "bos", n: 9999 }, { c: "bos" }, { c: "nada" }, { c: "trend", n: 4 }] })).toEqual({ id: "a", name: "Minha estratégia", dir: "both", rules: [{ c: "bos", n: 100 }, { c: "trend" }] }); expect(signals(D, { id: "a", name: "a", dir: "both", rules: [] })).toEqual([]); for (const p of PRESETS) expect(cleanStrategy(p)).toEqual(p); });
});

describe("app de PC", async () => { const { canPcApp, inPcApp } = await import("@/lib/desktop"); const win = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) Chrome/150";
  it("oferece o download só no Windows e fora do próprio app", () => { expect(canPcApp(win)).toBe(true); expect(canPcApp(`${win} TradeonPC/1.0.0`)).toBe(false); expect(inPcApp(`${win} TradeonPC/1.0.0`)).toBe(true); expect(canPcApp("Mozilla/5.0 (iPhone; CPU iPhone OS 18)")).toBe(false); expect(canPcApp("Mozilla/5.0 (Linux; Android 15) Mobile")).toBe(false); }); });
