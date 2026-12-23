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
  it("40 trades no mesmo movimento não decidem nada; o mesmo resultado espalhado em dias decide", () => {
    const same = (r: number, st: "lab" | "principal") => Array.from({ length: 40 }).reduce<ReturnType<typeof empty>>((s) => addTrade(s, r, "2026-12-22T21:00:00.000Z"), empty(st)); expect(decide(same(-1, "principal"))).toBeNull(); expect(decide(same(2, "lab"))).toBeNull(); expect(summary(same(-1, "principal")).hi90).toBe(Infinity);
  });
  it("trades do mesmo dia andando juntos alargam o intervalo", () => {
    const mk = (per: number) => Array.from({ length: 120 }).reduce<ReturnType<typeof empty>>((s, _, i) => addTrade(s, Math.floor(i / per) % 3 ? 0.9 : -1, new Date(Date.UTC(2026, 0, 1) + Math.floor(i / per) * 864e5).toISOString()), empty("lab")); const a = summary(mk(1)), b = summary(mk(5)); expect(b.expR).toBeCloseTo(a.expR); expect(b.hi90 - b.lo90).toBeGreaterThan(1.8 * (a.hi90 - a.lo90)); expect(b.days).toBe(24);
  });
  it("registro antigo (sem dias) conta como um dia e segue somando", () => {
    const old = { n: 18, sumR: -19.6, sumR2: 21.7, gw: 0, gl: 19.6, wins: 0, first: "2026-12-22T09:25:00.000Z", status: "lab" as const }; expect(summary(old).days).toBe(1); const n = addTrade(old, 1, "2026-12-23T10:00:00.000Z"); expect(summary(n)).toMatchObject({ n: 19, days: 2 }); expect(Number.isFinite(summary(n).lo90)).toBe(true); expect(JSON.parse(JSON.stringify(n))).toEqual(n);
  });
});
