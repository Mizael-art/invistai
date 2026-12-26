import { describe, expect, it } from "vitest";
import { contextOf, ctxBlock } from "@/lib/ai24/context";
import type { Candle } from "@/lib/futures/market";
const H = 14400e3, mk = (last: number, vol = 1000): Candle[] => Array.from({ length: 260 }, (_, i) => { const s = i % 2 ? 0.2 : -0.2, c = 100 + s + (i === 259 ? last : 0); return { t: i * H, o: 100 - s, h: Math.max(c, 100.3), l: Math.min(c, 99.7), c, v: i === 259 ? vol : 1000 }; });
const o = (x: object = {}) => ({ symbol: "ETHUSDT", side: "long" as const, entry: 102.2, barT: 259 * H, c: mk(2), btc: mk(2), ...x });
describe("contexto da IA 24h", () => {
  it("tudo a favor não bloqueia", () => { const x = contextOf(o())!; expect(x.score).toBeGreaterThanOrEqual(4); expect(x.ok).toContain("rompeu"); expect(ctxBlock(x)).toBeNull(); });
  it("BTC contra e volume exagerado bloqueiam, com o motivo", () => { const x = contextOf(o({ btc: mk(-2), c: mk(2, 9000) }))!; expect(x.no).toEqual(expect.arrayContaining(["btc", "volume"])); expect(ctxBlock(x)).toMatch(/^contexto fraco, 3 de 5 condições: .*BTC não acompanha/); });
  it("não usa vela depois da confirmação", () => { const c = [...mk(2), { t: 260 * H, o: 1, h: 999, l: 0.1, c: 1, v: 1e9 }]; expect(contextOf(o({ c, btc: c }))).toEqual(contextOf(o())); });
  it("sem dados suficientes ou sem BTC não inventa nem bloqueia; BTC não precisa de si mesmo", () => { expect(contextOf(o({ c: mk(2).slice(-100) }))).toBeNull(); expect(contextOf(o({ btc: undefined }))).toBeNull(); expect(ctxBlock(null)).toBeNull(); expect(contextOf(o({ symbol: "BTCUSDT", btc: undefined }))!.ok).toContain("btc"); });
});
