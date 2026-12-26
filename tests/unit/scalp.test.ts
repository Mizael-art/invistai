import { describe, expect, it } from "vitest";
import { scalpStats, type ScalpRow } from "@/lib/scalp";
import { autoSize } from "@/lib/vipAuto";
const r = (id: string, low: number | null, day: string, status: "active" | "closed" = "closed"): ScalpRow => ({ id, robot: "nasdaq", symbol: "QQQUSDT", side: "long", entry: 1, stop: null, status, opened_at: `${day}T15:00:00Z`, closed_at: status === "closed" ? `${day}T16:00:00Z` : null, exit_price: 1, reason: "stop", pnl_low: low, pnl_fee: low === null ? null : low - 1 });
describe("aba Scalp", () => {
  it("soma as contas, separa meses e conta o que falta", () => { const s = scalpStats([{ robot: "nasdaq", since: "", low: 101, fee: 99 }, { robot: "ouro", since: "", low: 100, fee: 100 }], [r("b", -1, "2027-01-05"), r("a", 2, "2026-12-29"), r("c", null, "2027-01-06", "active")]); expect(s).toMatchObject({ trades: 2, won: 1, rate: 50, low: 201, fee: 199, base: 200, missing: 98, curve: [200, 202, 201] }); expect(s.months[0][0]).toBe("2027-01"); });
  it("sem dados não inventa resultado", () => { expect(scalpStats([], [])).toMatchObject({ trades: 0, rate: null, lowPct: 0, missing: 100 }); });
  it("sem alvo e com stop curto: tamanho pela perda máxima e liquidação depois do stop", () => { const s = autoSize({ call: { id: "x", symbol: "QQQUSDT", direction: "long", entry: 600, stop: 598.8, tp1: null, tp2: null, tp3: null, tp4: null, leverage: 50, status: "active" }, mark: 600.4, available: 10_000, maxRisk: 10, maxLeverage: 50, maxDrift: 0.5 }); if (!s.ok) throw new Error(s.reason); expect(s.tp).toBeNull(); expect(s.leverage).toBe(50); expect(s.qty * (1.6 + 600.4 * 0.0021)).toBeLessThanOrEqual(10); });
});
