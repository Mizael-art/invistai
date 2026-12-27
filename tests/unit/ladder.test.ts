/** Escada do robô de preço médio e martingale: igual ao que o motor faz. */
import { describe, expect, it } from "vitest";
import { ladder } from "@/lib/tradebots/ladder";
import { dcaPlan } from "@/lib/tradebots/engine";

describe("escada do robô de preço médio", () => {
  const p = { side: "long" as const, baseUsd: 100, safetyCount: 4, stepPct: 1.5, stepScale: 1.15, volScale: 1.5, tpPct: 1, slPct: 12 };
  it("bate com o plano do motor e o alvo sai do preço médio", () => { const l = ladder(p, 50000, 5)!, m = dcaPlan({ ...p, cycles: 0 }, 50000); expect(l.steps).toHaveLength(5); m.so.forEach((s, i) => { expect(l.steps[i + 1].price).toBeCloseTo(s.price, 6); expect(l.steps[i + 1].usd).toBeCloseTo(s.usd, 6); }); expect(l.stop).toBeCloseTo(m.stop, 6); expect(l.totalUsd).toBeCloseTo(m.totalUsd, 6); expect(l.margin).toBeCloseTo(m.totalUsd / 5, 6); for (const s of l.steps) { expect(s.target).toBeCloseTo(s.avg * 1.01, 6); expect(s.profit).toBeGreaterThan(0); } });
  it("perda no stop: conta à mão, sinal certo no short e ciclos para recuperar", () => { const l = ladder({ ...p, safetyCount: 0 }, 100, 5)!; expect(l.loss).toBeCloseTo(-(12 + 100 * 0.00055 + 88 * 0.00055), 6); expect(l.cyclesToRecover).toBe(Math.ceil(-l.loss / l.steps[0].profit)); const s = ladder({ ...p, side: "short", safetyCount: 0 }, 100, 5)!; expect(s.stop).toBeCloseTo(112, 6); expect(s.loss).toBeLessThan(-12); expect(s.steps[0].target).toBeLessThan(100); });
  it("martingale perde mais que preço médio; stop antes do último reforço avisa; valor ruim não quebra", () => { expect(ladder(p, 100, 5)!.loss).toBeLessThan(ladder({ ...p, volScale: 1 }, 100, 5)!.loss); expect(ladder({ ...p, slPct: 3 }, 100, 5)!.stopEarly).toBe(true); expect(ladder(p, 100, 5)!.stopEarly).toBe(false); expect(ladder({ ...p, stepPct: NaN }, 100, 5)).toBeNull(); expect(ladder({ ...p, tpPct: 0.05 }, 100, 5)!.cyclesToRecover).toBeNull(); });
});
