import { describe, expect, it } from "vitest";
import { sizePosition } from "@/lib/trading/risk";
import { parseRequest, DEFAULT_REQ } from "@/lib/trading/opportunities";

const base = { side: "long" as const, entry: 100, stop: 99, riskUsd: 10, capitalUsd: null, maxLeverage: 10, feeRate: 0, slipPct: 0, rules: null, market: "futures" as const };
describe("calculadora de risco", () => {
  it("tamanho = risco ÷ perda por unidade até o stop", () => { const s = sizePosition(base); expect(s.ok).toBe(true); expect(s.qty).toBeCloseTo(10, 6); expect(s.lossAtStop).toBeCloseTo(10, 6); });
  it("taxas e slippage reduzem o tamanho para a perda total caber no risco", () => {
    const s = sizePosition({ ...base, feeRate: 0.00055, slipPct: 0.05 }); expect(s.qty).toBeLessThan(10); expect(s.lossAtStop).toBeLessThanOrEqual(10.0001);
  });
  it("respeita passo e mínimo da corretora", () => {
    const r = { qtyStep: 0.1, minQty: 0.1, minNotional: 5, tickSize: 0.01, maxLeverage: 25, verified: true };
    expect(sizePosition({ ...base, rules: r }).qty).toBeCloseTo(10, 6);
    expect(sizePosition({ ...base, riskUsd: 0.05, rules: r }).ok).toBe(false);
  });
  it("recusa stop do lado errado, short no spot e risco zero", () => {
    expect(sizePosition({ ...base, stop: 101 }).ok).toBe(false);
    expect(sizePosition({ ...base, side: "short", stop: 101, market: "spot" }).ok).toBe(false);
    expect(sizePosition({ ...base, riskUsd: 0 }).ok).toBe(false);
  });
  it("alavancagem nunca passa do limite do usuário e mantém a liquidação longe do stop", () => {
    const s = sizePosition({ ...base, capitalUsd: 50, maxLeverage: 3 }); expect(s.leverage).toBeLessThanOrEqual(3); expect(s.marginExceeds).toBe(true);
    const t = sizePosition({ ...base, capitalUsd: 1000, maxLeverage: 100 }); expect(t.leverage).toBeLessThanOrEqual(50);
  });
  it("margem não é risco: perda no stop não muda com a alavancagem", () => {
    const a = sizePosition({ ...base, capitalUsd: 1000, maxLeverage: 1 }), b = sizePosition({ ...base, capitalUsd: 100, maxLeverage: 20 });
    expect(a.lossAtStop).toBeCloseTo(b.lossAtStop, 6); expect(b.margin).toBeLessThan(a.margin);
  });
});
describe("pedido em linguagem natural", () => {
  it("entende modo, ativos, risco, R:R e alavancagem", () => {
    const r = parseRequest("Quero um setup de scalp em BTC e ETH com risco de 10 USDT, R:R 2:1 e alavancagem 5x");
    expect(r.mode).toBe("scalp"); expect(r.symbols).toEqual(["BTC", "ETH"]); expect(r.riskUsd).toBe(10); expect(r.minRR).toBe(2); expect(r.maxLeverage).toBe(5);
  });
  it("hold vai para o spot; conservador limita alavancagem e sobe o R:R", () => {
    expect(parseRequest("analise o mercado e encontre uma posição para hold").market).toBe("spot");
    const c = parseRequest("quero uma operação conservadora"); expect(c.maxLeverage).toBeLessThanOrEqual(3); expect(c.minRR).toBeGreaterThanOrEqual(2.5);
  });
  it("o que não foi dito fica no padrão", () => { const r = parseRequest("oi"); expect(r.riskUsd).toBe(DEFAULT_REQ.riskUsd); expect(r.symbols).toBeNull(); expect(r.understood).toEqual([]); });
});
