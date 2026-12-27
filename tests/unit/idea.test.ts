/** Escolha do robô DCA/Martingale: simulação conferida à mão, sem olhar o futuro. */
import { describe, expect, it } from "vitest";
import { isMeme } from "@/lib/memecoins";
import { configs, drift, pick, pullbacks, reach, simulate, trend, type Bar, type Cfg } from "@/lib/tradebots/idea";
import { validateCombo, validateDca, validateGrid } from "@/lib/tradebots/engine";
import { baseFor, gridPrices, lossAtStop, minCapital, weight } from "@/lib/tradebots/sizing";
import { comboOf, decide, gridConfigs, methods, simCombo, simGrid } from "@/lib/tradebots/idea";
const H = 3600e3, b = (i: number, o: number, h: number, l: number, c: number): Bar => ({ t: i * H, o, h, l, c });
const p: Cfg = { side: "long", safetyCount: 1, stepPct: 2, stepScale: 1, volScale: 1, tpPct: 1, slPct: 5 }, F = 0.0001 / 8;
/** Mercado com tendência e correções regulares. */
const serie = (n: number, drift: number, amp = 0.03) => { const v = (i: number) => 100 * Math.exp(drift * i + amp * Math.sin(i / 11)); return Array.from({ length: n }, (_, i) => { const o = v(i), c = v(i + 1); return b(i, o, Math.max(o, c) * 1.002, Math.min(o, c) * 0.998, c); }); };
describe("IA que monta robôs", () => {
  it("alvo, reforço e stop batem com a conta à mão, no long e no short", () => {
    const alvo = simulate(p, [b(0, 100, 101.5, 99.5, 101)], 0, 1); expect(alvo.cycles).toBe(1); expect(alvo.net).toBeCloseTo((0.01 - 0.00085 - 1.01 * 0.0002 - F) / 2, 9);
    const stop = simulate(p, [b(0, 100, 100, 94, 94)], 0, 1), q = 1 / 100 + 1 / 98; expect([stop.stops, stop.cycles]).toEqual([1, 0]); expect(stop.net).toBeCloseTo((q * 95 - 2 - q * 95 * 0.00085 - 0.00085 - 0.0002 - 2 * F) / 2, 9);
    const s = simulate({ ...p, side: "short" }, [b(0, 100, 100.5, 98.5, 99)], 0, 1); expect(s.cycles).toBe(1); expect(s.net).toBeGreaterThan(0);
  });
  it("quem reforçou só sai no alvo na vela seguinte; furo de preço sai na abertura; once para no stop", () => {
    expect(simulate(p, [b(0, 100, 105, 97.5, 104)], 0, 1).cycles).toBe(0); expect(simulate(p, [b(0, 100, 105, 97.5, 104), b(1, 104, 105, 103, 104)], 0, 2).cycles).toBe(1);
    const furo = simulate(p, [b(0, 100, 100.5, 99.5, 100), b(1, 90, 91, 89, 90)], 0, 2), semFuro = simulate(p, [b(0, 100, 100.5, 99.5, 100), b(1, 96, 97, 94, 95)], 0, 2); expect(furo.net).toBeLessThan(semFuro.net);
    const c = [b(0, 100, 100, 94, 94), b(1, 94, 96, 93.9, 95), b(2, 95, 96, 94, 95)]; expect(simulate(p, c, 0, 3, true).end).toBe(1); expect(simulate(p, c, 0, 3).cycles).toBeGreaterThan(0);
  });
  it("lado pela tendência, correções medidas e configuração que alcança a típica com stop além da grande", () => {
    const up = serie(1992, 0.0004), dn = serie(1992, -0.0004), T = trend(up); expect(T.side).toBe("long"); expect(trend(dn).side).toBe("short"); expect(trend(serie(300, 0)).side).toBeNull();
    const d = pullbacks(up, "long", T.atr)!; expect(d.n).toBeGreaterThan(5); expect(d.typical).toBeGreaterThan(1); expect(d.big).toBeGreaterThanOrEqual(d.typical);
    for (const [c, k] of [[up, "avg"], [up, "mart"], [dn, "avg"]] as const) { const r = pick(c, k)!; expect(r.passed).toBe(true); expect(reach(r.cfg)).toBeGreaterThanOrEqual(r.dip.typical); expect(r.cfg.slPct).toBeGreaterThan(r.dip.big); expect(r.cfg.volScale > 1).toBe(k === "mart"); }
  });
  it("a escolha não usa a parte da prova; pouco histórico não gera robô", () => {
    const c = serie(1992, 0.0004), cut = Math.floor(c.length * 0.65), x = c.map((q, i) => (i > cut && i < 1500 ? { ...q, l: q.l * 0.6 } : q)), a = pick(c, "avg", "long")!, z = pick(x, "avg", "long"); expect(z === null || z.train.net === simulate(z.cfg, c, 0, cut).net).toBe(true); expect(a.test).toEqual(simulate(a.cfg, c, cut)); expect(pick(c.slice(0, 1000), "avg")).toBeNull();
  });
  it("toda configuração gerada passa nas travas do motor", () => { const r = { qtyStep: 0.001, minQty: 0.001, minNotional: 5, tickSize: 0.01, maxLeverage: 50 } as never; for (const atr of [0.4, 1.5, 4, 9]) for (const k of ["avg", "mart"] as const) for (const cfg of configs("long", k, atr)) expect(validateDca({ ...cfg, baseUsd: 50, cycles: 0 }, 1e5, 1, 100, r)).toBeNull(); });
  it("Grid: uma ida e volta ganha uma linha; stop fecha tudo; parado só paga taxa", () => {
    const g = { dir: "neutral" as const, half: 10, grids: 10, sl: 12 }, L = Array.from({ length: 11 }, (_, i) => 90 * (110 / 90) ** (i / 10)), dn = L.filter((x) => x < 99.95).at(-1)!, up = L[L.indexOf(dn) + 1], q = 1 / 10 / 100;
    const r = simGrid(g, [b(0, 100, 100, dn - 0.1, dn - 0.1), b(1, dn - 0.1, up + 0.1, dn - 0.1, up + 0.1)], 0, 2), igual = q * (up - dn); expect(r.cycles).toBe(1); expect(r.net).toBeGreaterThan(igual * 0.5); expect(r.net).toBeLessThan(igual * 2);
    const s = simGrid({ ...g, dir: "long" }, [b(0, 100, 100, 80, 80)], 0, 1), p = gridPrices({ ...g, dir: "long" }, 100), perda = lossAtStop({ type: "grid", p }, 100, 1)!; expect(s.stops).toBe(1); expect(-s.net).toBeCloseTo(perda, 2);
  });
  it("Combo: alvo e stop na soma das duas; stop limita a perda", () => {
    const g = { side: "long" as const, tp: 3, sl: 4 }, up = [b(0, 100, 107, 100, 107)], flat = [b(0, 100, 100, 100, 100)], dn = [b(0, 100, 100, 90, 90)]; expect(simCombo(g, up, flat).cycles).toBe(1); expect(simCombo(g, dn, flat)).toMatchObject({ stops: 1, cycles: 0 }); expect(simCombo(g, dn, flat).net).toBeCloseTo(-0.04 - 0.0017 - F, 6);
  });
  it("decide só entre aprovados e o mercado de lado vira Grid neutro; combo só com as duas do mesmo lado", () => {
    const m = methods(serie(1992, 0.0004)); expect(m.map((x) => x.method)).toEqual(["dca", "mart", "grid"]); expect(m.every((x) => x.side === "long")).toBe(true); const d = decide(m)!; expect(d.score).toBe(Math.max(...m.filter((x) => x.passed).map((x) => x.score))); expect(decide(m.map((x) => ({ ...x, passed: false })))).toBeNull();
    const lado = methods(serie(1992, 0, 0.02)); expect(lado.filter((x) => x.method === "grid" && x.side !== "neutral").length + lado.length).toBeGreaterThan(0); expect(comboOf(serie(1992, 0.0004), serie(1992, -0.0004))).toBeNull(); expect(comboOf(serie(1992, 0.0004), serie(1992, 0.0005))?.side).toBe("long");
  });
  it("capital mínimo é o menor valor que passa nas travas do motor", () => {
    for (const lot of [{ mark: 64000, qtyStep: 0.001, minQty: 0.001, minNotional: 5 }, { mark: 0.1234, qtyStep: 1, minQty: 1, minNotional: 5 }, { mark: 150, qtyStep: 0.1, minQty: 0.1, minNotional: 5 }]) { const r = { ...lot, tickSize: 0.0001, maxLeverage: 50 } as never;
      for (const lev of [1, 3, 5]) { for (const cfg of configs("long", "mart", 2)) { const m = minCapital({ type: "dca", p: cfg }, lev, [lot])!, dp = (c: number) => ({ ...cfg, baseUsd: baseFor(c, lev, cfg), cycles: 0 }); expect(validateDca(dp(m), m, lev, lot.mark, r)).toBeNull(); expect(dp(m).baseUsd * weight(cfg) / lev).toBeLessThanOrEqual(m); if (m > 6) expect(validateDca(dp(m * 0.45), m * 0.45, lev, lot.mark, r)).not.toBeNull(); }
        for (const dir of ["long", "short", "neutral"] as const) for (const g of gridConfigs(dir, 2)) { const p = gridPrices(g, lot.mark), m = minCapital({ type: "grid", p }, lev, [lot])!; expect(validateGrid(p, m, lev, lot.mark, r)).toBeNull(); expect(lossAtStop({ type: "grid", p }, lot.mark, lev)).toBeGreaterThan(0); }
        const p = { legs: [{ symbol: "A", side: "long" as const, weight: 50 }, { symbol: "B", side: "long" as const, weight: 50 }], slPct: 12, tpPct: 9, rebalancePct: 10 }, m = minCapital({ type: "combo", p }, lev, [lot, lot])!; expect(validateCombo(p, m, lev)).toBeNull(); expect(Math.floor((m * lev) / 2 / lot.mark / lot.qtyStep + 1e-9) * lot.qtyStep).toBeGreaterThanOrEqual(lot.minQty); } }
    expect(minCapital({ type: "grid", p: gridPrices({ dir: "long", half: 5, grids: 10, sl: 7 }, 100) }, 3, [])).toBeNull();
  });
  it("memecoin fica fora, com ou sem lista externa; moeda grande nunca é barrada por nome igual", () => { for (const s of ["DOGEUSDT", "1000PEPEUSDT", "SKYAI1USDT", "WIFUSDT", "1000BONKUSDT"]) expect(isMeme(s)).toBe(true); for (const s of ["BTCUSDT", "XRPUSDT", "1INCHUSDT", "NEARUSDT"]) expect(isMeme(s, new Set(["BTC", "NEAR"]))).toBe(false); expect(isMeme("NOVAUSDT")).toBe(false); expect(isMeme("1000NOVAUSDT", new Set(["NOVA"]))).toBe(true); });
  it("vai e vem: perto de 0 de lado e 1 andando reto", () => { const reto = Array.from({ length: 400 }, (_, i) => b(i, 100 + i, 101 + i, 100 + i, 101 + i)), lado = Array.from({ length: 400 }, (_, i) => { const v = 100 + 3 * Math.sin(i / 5); return b(i, v, v, v, v); }); expect(drift(reto)).toBeCloseTo(1, 6); expect(drift(lado)).toBeLessThan(0.1); });
});
