import { describe, expect, it } from "vitest";
import { resolveCall, type Call } from "@/lib/aiperf/resolve";
import { applyFills, emptyLedger, maxDrawdownPct, pushCurve } from "@/lib/tradebots/ledger";
const T0 = Date.parse("2026-12-01T00:00:00Z"), D = 5 * 60e3;
const call = (p: Partial<Call>): Call => ({ id: "x", side: "long", mode: "scalp", entry: 100, entry_type: "mercado", stop: 98, target: 104, created_at: new Date(T0).toISOString(), expires_at: new Date(T0 + 3600e3).toISOString(), status: "open", filled_at: null, ...p });
const bar = (i: number, h: number, l: number, c = (h + l) / 2) => ({ t: T0 + i * D, h, l, c, dur: D });
const NOW = T0 + 2 * 86400e3;
describe("resolveCall", () => {
  it("alvo antes do stop", () => expect(resolveCall(call({}), [bar(0, 101, 99), bar(1, 104.5, 100)], NOW)).toMatchObject({ status: "target", r: 2 }));
  it("stop e alvo no mesmo candle = stop", () => expect(resolveCall(call({}), [bar(0, 105, 97)], NOW)).toMatchObject({ status: "stop", r: -1 }));
  it("short", () => expect(resolveCall(call({ side: "short", stop: 102, target: 96 }), [bar(0, 101, 95.5)], NOW)).toMatchObject({ status: "target", r: 2 }));
  it("limite não tocada vira not_filled após vencer", () => expect(resolveCall(call({ entry_type: "limite", entry: 95, stop: 93, target: 99 }), [bar(0, 101, 99)], NOW)).toMatchObject({ status: "not_filled" }));
  it("limite: no candle da execução só stop conta", () => {
    expect(resolveCall(call({ entry_type: "limite", entry: 99 }), [bar(0, 105, 99)], NOW)).toMatchObject({ status: "expired" });
    expect(resolveCall(call({ entry_type: "limite", entry: 99 }), [bar(0, 100, 99), bar(1, 104, 99.5)], NOW)).toMatchObject({ status: "target", filled_at: new Date(T0).toISOString() });
  });
  it("sem desfecho no prazo fecha no preço", () => expect(resolveCall(call({}), [bar(0, 101, 99, 101)], NOW)).toMatchObject({ status: "expired", exit: 101, r: 0.5 }));
  it("ainda em aberto", () => expect(resolveCall(call({}), [bar(0, 101, 99)], T0 + 3600e3)).toBeNull());
  it("ignora candle em andamento", () => expect(resolveCall(call({}), [bar(0, 110, 99)], T0 + 60e3)).toBeNull());
});
describe("ledger", () => {
  it("P&L real com taxas, só fills do robô, sem duplicar", () => {
    const L = emptyLedger(0); const f = [
      { id: "1", clientId: "tbabc0", side: "buy" as const, price: 100, qty: 1, fee: 0.05, time: 1 },
      { id: "2", clientId: "other", side: "buy" as const, price: 90, qty: 5, fee: 1, time: 2 },
      { id: "3", clientId: "tbabc1", side: "sell" as const, price: 110, qty: 1, fee: 0.06, time: 3 }];
    expect(applyFills(L, "BTCUSDT", f, "tbabc")).toEqual({ realized: 10, fees: expect.closeTo(0.11, 6) });
    expect(applyFills(L, "BTCUSDT", f, "tbabc")).toEqual({ realized: 0, fees: 0 });
  });
  it("curva e pior queda", () => {
    let c = pushCurve(undefined, 0, 0); c = pushCurve(c, 20, 3600e3); c = pushCurve(c, -10, 7200e3); c = pushCurve(c, -5, 7300e3);
    expect(c.length).toBe(3); expect(maxDrawdownPct(c, 100)).toBe(20.83);
  });
});
