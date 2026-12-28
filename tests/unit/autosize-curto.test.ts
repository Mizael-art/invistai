import { describe, expect, it } from "vitest";
import { autoSize } from "@/lib/vipAuto";
describe("tamanho automático com stop curto", () => {
  it("sem alvo e com stop curto: tamanho pela perda máxima e liquidação depois do stop", () => { const s = autoSize({ call: { id: "x", symbol: "QQQUSDT", direction: "long", entry: 600, stop: 598.8, tp1: null, tp2: null, tp3: null, tp4: null, leverage: 50, status: "active" }, mark: 600.4, available: 10_000, maxRisk: 10, maxLeverage: 50, maxDrift: 0.5 }); if (!s.ok) throw new Error(s.reason); expect(s.tp).toBeNull(); expect(s.leverage).toBe(50); expect(s.qty * (1.6 + 600.4 * 0.0021)).toBeLessThanOrEqual(10); });
});
