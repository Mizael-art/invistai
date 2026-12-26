import { describe, expect, it } from "vitest";
import { ACCOUNT, entryStop, extCheck, FRESH_MS, monthStop, parseSignals, planFor, track } from "@/lib/ai24/engine";
import { AI24_SETUP } from "@/lib/ai24/labels";
import type { Candle } from "@/lib/futures/market";
const H = 14400e3, bar = 100 * H, now = bar + H + 5 * 60e3, row = (x: object = {}) => ({ symbol: "SOLUSDT", side: "long", stop: "95", score: 4, bar_ms: bar, ...x }), k = (i: number, h: number, l: number): Candle => ({ t: bar + i * H, o: 100, h, l, c: 100, v: 1 });
describe("IA 24h: movimento forte", () => {
  it("só aceita sinal inteiro, recente e com 4 condições ou mais", () => {
    expect(parseSignals([row()], now)).toEqual([{ symbol: "SOLUSDT", side: "long", stop: 95, score: 4, barT: bar }]);
    for (const x of [{ symbol: "sol" }, { side: "x" }, { stop: 0 }, { stop: "abc" }, { score: 3 }, { bar_ms: bar + 1 }, { bar_ms: null }]) expect(parseSignals([row(x)], now)).toEqual([]);
    expect(parseSignals([row()], bar + H + FRESH_MS + 1)).toEqual([]); expect(parseSignals([row()], bar + H - 1)).toEqual([]); expect(parseSignals(null, now)).toEqual([]); expect(parseSignals([null], now)).toEqual([]);
  });
  it("stop vai para a entrada só depois de uma vela fechada com 1x o risco", () => {
    const o = { side: "long" as const, entry: 100, stop: 95, barT: bar }; expect(entryStop({ ...o, c: [k(0, 120, 99), k(1, 104, 99), k(2, 110, 99)] })).toBe(95); expect(entryStop({ ...o, c: [k(1, 105, 99), k(2, 101, 99)] })).toBe(100); expect(entryStop({ side: "short", entry: 100, stop: 105, barT: bar, c: [k(1, 101, 95), k(2, 101, 99)] })).toBe(100);
    const x = track({ side: "long", entry: 100, stop: 100, risk: 5, target: null, openedAt: 0, lastCheck: 0, maxUntil: 9e15 }, [{ t: 300e3, o: 101, h: 101, l: 99, c: 99, v: 1 }], 1e6); expect(x.status).toBe("stop"); expect(x.r!).toBeLessThan(0); expect(x.r!).toBeGreaterThan(-0.1);
  });
  it("respeita os limites da conta", () => {
    const s = parseSignals([row()], now)[0], plan = planFor(ACCOUNT.start, 0), op = (symbol: string, side: "long" | "short" = "long") => ({ symbol, side, approved: true }); expect(extCheck(s, { open: [], todayR: 0, plan })).toEqual([]); expect(extCheck(s, { open: [op("SOLUSDT", "short")], todayR: 0, plan }).join()).toMatch(/nesta moeda/); expect(extCheck(s, { open: [op("A"), op("B"), op("C")], todayR: 0, plan }).join()).toMatch(/mesmo lado/); expect(extCheck(s, { open: [], todayR: -3, plan }).join()).toMatch(/perda do dia/); expect(extCheck(s, { open: [], todayR: 0, plan: planFor(890, -110) }).join()).toMatch(/pausada/); expect(AI24_SETUP.forte).toBeTruthy();
  });
  it("stop do mês: conta o aberto, fica parado até virar o mês e aceita moeda sem preço", () => {
    const at = Date.UTC(2026, 11, 28, 12), op = (price: number | null) => [{ side: "long" as const, entry: 100, stop: 90, riskUsd: 40, price }], f = (month: number, price: number | null, saved?: string, now = at) => monthStop({ equity: 1000 + month, month, open: op(price), saved, now });
    expect(f(0, 95).stopped).toBe(false); expect(f(-20, 95).stopped).toBe(false); expect(f(-32, 95)).toMatchObject({ stopped: true, id: "2026-12" }); expect(f(-20, null).pct).toBeCloseTo(-2); expect(f(-10, 100, "2026-12").stopped).toBe(true); expect(f(-10, 100, "2026-12", Date.UTC(2027, 0, 1, 2)).stopped).toBe(true); expect(f(-10, 100, "2026-12", Date.UTC(2027, 0, 1, 4)).stopped).toBe(false);
  });
});
