import { describe, expect, it } from "vitest";
import { addTrade, decide, effective, empty, eta, summary, RULE } from "@/lib/bot/validate";
import { ACCOUNTS, BOT_SYMBOLS } from "@/lib/bot/config";
import { step } from "@/lib/bot/engine";
const many = (status: "lab" | "principal", rs: number[]) => rs.reduce((s, r, i) => addTrade(s, r, new Date(Date.UTC(2026, 0, 1) + i * 864e5).toISOString()), empty(status));
describe("validação à frente", () => {
  it("30 moedas, sem repetidas", () => { expect(BOT_SYMBOLS).toHaveLength(30); expect(new Set(BOT_SYMBOLS).size).toBe(30); });
  it("estatística: média, fator de lucro e intervalo", () => {
    const s = summary(many("lab", [2, -1, 2, -1])); expect(s.expR).toBe(0.5); expect(s.pf).toBe(2); expect(s.lo90).toBeLessThan(s.expR); expect(s.hi90).toBeGreaterThan(s.expR);
  });
  it("não decide antes do mínimo de trades", () => expect(decide(many("lab", Array(RULE.minTrades - 1).fill(1)))).toBeNull());
  it("promove candidata boa com margem estatística", () => expect(decide(many("lab", Array.from({ length: 40 }, (_, i) => (i % 3 === 0 ? -1 : 1.2))))).toBe("promoted"));
  it("não promove resultado bom só por sorte (intervalo inclui zero)", () => expect(decide(many("lab", Array.from({ length: 40 }, (_, i) => (i % 2 ? -1 : 1.25))))).toBeNull());
  it("rebaixa validada claramente negativa", () => expect(decide(many("principal", Array.from({ length: 40 }, (_, i) => (i % 4 === 0 ? 1 : -1))))).toBe("demoted"));
  it("contas efetivas movem as estratégias", () => {
    const e = effective(ACCOUNTS, { swing_ema_4h: { ...empty("lab"), status: "promoted" }, swing_donchian_4h: { ...empty("principal"), status: "demoted" } });
    const ids = (a: string) => e.find((x) => x.id === a)!.strategies.map((s) => s.id);
    expect(ids("principal")).toEqual(["swing_ema_4h"]); expect(ids("lab_swing")).toContain("swing_donchian_4h"); expect(ids("lab_swing")).not.toContain("swing_ema_4h");
  });
  it("estimativa de tempo pelo ritmo", () => { const s = many("lab", Array(10).fill(0.1)); expect(eta(s, Date.parse(s.first!) + 10 * 864e5)).toBe(30); });
  it("o ciclo grava a validação e anuncia a promoção", () => {
    const V = { swing_ema_4h: many("lab", Array.from({ length: 40 }, (_, i) => (i % 3 === 0 ? -1 : 1.2))) };
    const ops = step(Date.UTC(2026, 5, 1), { accounts: [], open: [], state: { "meta:validation": V } }, { h1: null, m5: {}, price: {} }, () => "x");
    const v = ops.state.find((s) => s.key === "meta:validation")!.value as Record<string, { status: string }>;
    expect(v.swing_ema_4h.status).toBe("promoted"); expect(ops.events.some((e) => e.kind === "promote")).toBe(true);
  });
});
