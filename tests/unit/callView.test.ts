import { describe, expect, it } from "vitest";
import { callContract, callNow, readTradePrefill, tradeHref } from "@/lib/callView";
const c = { direction: "long" as const, entry: 100, stop: 90, tps: [110, 130], leverage: 5 };
describe("visão da call", () => {
  it("régua do stop ao último alvo", () => { expect(callNow(c, 100)).toMatchObject({ entryAt: 25, tpsAt: [50, 100], nowAt: 25, state: "entry" }); });
  it("short inverte a régua", () => { expect(callNow({ direction: "short", entry: 100, stop: 110, tps: [70], leverage: null }, 90)).toMatchObject({ entryAt: 25, nowAt: 50, state: "for" }); });
  it("contra, além do stop e sem preço", () => { expect(callNow(c, 95).state).toBe("against"); expect(callNow(c, 89)).toMatchObject({ state: "stop", nowAt: 0 }); expect(callNow(c, null)).toMatchObject({ state: null, nowAt: null }); });
  it("link do Operar vai e volta com os mesmos níveis; nível inválido é ignorado", () => {
    const v = { symbol: "ETH/USDT", market: "crypto_futures" as const, direction: "short" as const, entry: 3000, stop: 3100, tp1: 2800, leverage: 10 };
    const q = new URL("http://x" + tradeHref(v)!).searchParams; expect(q.get("s")).toBe("ETHUSDT"); expect(readTradePrefill((k) => q.get(k))).toMatchObject({ side: "short", price: 3000, stop: 3100, target: 2800, leverage: 10 });
    q.set("sl", "2900"); expect(readTradePrefill((k) => q.get(k))).toBeNull(); expect(tradeHref({ ...v, market: "forex" })).toBeNull(); expect(callContract({ symbol: "PETR4", market: "stocks_br" })).toBeNull();
  });
});
