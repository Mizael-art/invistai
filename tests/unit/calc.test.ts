import { describe, expect, it } from "vitest";
import { compound, LIMITS, parseMoney } from "@/lib/calc/compound";
const base = { capital: 1000, monthly: 0, months: 12, ratePct: 3, badEvery: 0 };
describe("calculadora", () => {
  it("juros compostos sem aporte", () => { const r = compound(base); expect(r.rows).toHaveLength(12); expect(r.final).toBeCloseTo(1000 * 1.03 ** 12, 6); expect(r.invested).toBe(1000); });
  it("aporte entra no fim do mês e conta como dinheiro colocado, não como ganho", () => {
    const r = compound({ ...base, monthly: 100, months: 3, ratePct: 5 }); expect(r.rows.map((x) => +x.end.toFixed(2))).toEqual([1150, 1307.5, 1472.88]);
    expect(r.invested).toBe(1300); expect(r.result).toBeCloseTo(172.875, 6);
  });
  it("mês ruim a cada 3: perde o mesmo tamanho e termina bem abaixo", () => {
    const r = compound({ ...base, badEvery: 3 }); expect(r.rows.filter((x) => x.ratePct < 0).map((x) => x.month)).toEqual([3, 6, 9, 12]); expect(r.final).toBeCloseTo(1000 * 1.03 ** 8 * 0.97 ** 4, 6); expect(r.final).toBeLessThan(compound(base).final);
  });
  it("cada linha fecha e a soma bate com o total", () => { const r = compound({ ...base, monthly: 250, months: 24, ratePct: 4, badEvery: 6 }); let b = 1000; for (const x of r.rows) { expect(x.start).toBeCloseTo(b, 6); expect(x.end).toBeCloseTo(x.start + x.result + x.deposit, 6); b = x.end; } expect(r.rows.reduce((s, x) => s + x.result, 0)).toBeCloseTo(r.result, 6); });
  it("valores absurdos ficam nos limites", () => { const r = compound({ capital: -5, monthly: NaN, months: 9999, ratePct: 80, badEvery: 0 }); expect(r.rows).toHaveLength(LIMITS.months); expect(r.final).toBe(0); expect(r.rows[0].ratePct).toBe(LIMITS.maxRate); });
  it("lê valores em português", () => { expect([parseMoney("1.500,50"), parseMoney("R$ 1500"), parseMoney("1.500"), parseMoney("1500.5"), parseMoney(""), parseMoney("abc")]).toEqual([1500.5, 1500, 1500, 1500.5, 0, 0]); });
});
