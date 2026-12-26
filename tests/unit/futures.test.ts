import { describe, expect, it } from "vitest";
import { aggregate, applyBook, decimals, ema, parseInstrument, parseTicker } from "@/lib/futures/market";

describe("futuros: dados de mercado", () => {
  it("livro: delta com quantidade 0 remove o nível e atualiza os demais", () => {
    const m = new Map<number, number>(); applyBook(m, [["100", "1"], ["99.5", "2"]]); applyBook(m, [["100", "0"], ["99.5", "3"], ["99", "1"]]);
    expect([...m.entries()].sort()).toEqual([[99, 1], [99.5, 3]]);
  });
  it("agrupamento: compra arredonda para baixo, venda para cima, somando quantidades", () => {
    expect(aggregate([{ p: 100.7, q: 1 }, { p: 100.2, q: 2 }, { p: 99.9, q: 1 }], 1, "bid")).toEqual([{ p: 100, q: 3 }, { p: 99, q: 1 }]);
    expect(aggregate([{ p: 100.2, q: 1 }, { p: 100.7, q: 2 }, { p: 101.1, q: 1 }], 1, "ask")).toEqual([{ p: 101, q: 3 }, { p: 102, q: 1 }]);
  });
  it("EMA começa na média simples e não inventa valores antes do período", () => {
    const e = ema([1, 2, 3, 4, 5], 3); expect(e.slice(0, 2)).toEqual([null, null]); expect(e[2]).toBe(2); expect(e[3]).toBe(3); expect(e[4]).toBe(4);
  });
  it("casas decimais a partir do tick (inclui notação científica)", () => { expect(decimals(0.1)).toBe(1); expect(decimals(0.0001)).toBe(4); expect(decimals(1e-7)).toBe(7); expect(decimals(1)).toBe(0); });
  it("ticker: campos ausentes viram null e a variação vira %", () => {
    const t = parseTicker({ symbol: "BTCUSDT", lastPrice: "64000.5", price24hPcnt: "0.0123", fundingRate: "", markPrice: "x" });
    expect(t.last).toBe(64000.5); expect(t.change24hPct).toBeCloseTo(1.23); expect(t.fundingRate).toBeNull(); expect(t.mark).toBeNull(); expect(t.turnover24h).toBeNull();
  });
  it("contrato: regras lidas dos filtros da corretora", () => {
    const i = parseInstrument({ symbol: "SOLUSDT", baseCoin: "SOL", quoteCoin: "USDT", settleCoin: "USDT", contractType: "LinearPerpetual", status: "Trading", lotSizeFilter: { qtyStep: "0.1", minOrderQty: "0.1", minNotionalValue: "5" }, priceFilter: { tickSize: "0.001" }, leverageFilter: { maxLeverage: "75" } }, "linear");
    expect(i).toMatchObject({ tickSize: 0.001, qtyStep: 0.1, minQty: 0.1, minNotional: 5, maxLeverage: 75, base: "SOL" });
  });
});
