import { describe, expect, it } from "vitest";
import { autoLeverage, quickCall, toTick, tpAtRR } from "@/lib/quickCall";
const base = { entry: 100, stop: null, tps: [null], tick: 0.1, maxLeverage: 100, leverage: null };
describe("call rápida", () => {
  it("stop abaixo = LONG; acima = SHORT", () => { expect(quickCall({ ...base, stop: 98, tps: [104] }).direction).toBe("long"); expect(quickCall({ ...base, stop: 102, tps: [96] }).direction).toBe("short"); });
  it("ordena os alvos e calcula distância e risco/retorno", () => { const q = quickCall({ ...base, stop: 98, tps: [106, 104, null] }); expect(q.tps).toEqual([104, 106]); expect(q.rr).toEqual([2, 3]); expect(q.stopPct).toBeCloseTo(2); expect(q.issue).toBeNull(); });
  it("SHORT ordena do mais perto ao mais longe", () => { expect(quickCall({ ...base, stop: 102, tps: [90, 96] }).tps).toEqual([96, 90]); });
  it("recusa alvo do lado errado, falta de stop e falta de alvo", () => { expect(quickCall({ ...base, stop: 98, tps: [97] }).issue).toContain("acima da entrada"); expect(quickCall({ ...base, tps: [104] }).issue).toContain("stop"); expect(quickCall({ ...base, stop: 98 }).issue).toContain("alvo"); });
  it("alavancagem automática limita a perda no stop e respeita os tetos", () => { expect([autoLeverage(2, 100), autoLeverage(0.3, 100), autoLeverage(0.3, 12), autoLeverage(40, 100)]).toEqual([10, 20, 12, 1]); });
  it("alavancagem escolhida vale sobre a automática", () => { expect(quickCall({ ...base, stop: 98, tps: [104], leverage: 5 }).leverage).toBe(5); });
  it("arredonda ao passo do contrato e calcula o alvo por R:R", () => { expect(toTick(0.000012347, 0.00000001)).toBe(0.00001235); expect(tpAtRR(100, 98, 2, 0.1)).toBe(104); expect(tpAtRR(100, 102, 3, 0.1)).toBe(94); });
});
