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
  it("só futuros: hold e pedido de spot viram futuros (spot → 1x); conservador limita alavancagem e sobe o R:R", () => {
    const h = parseRequest("analise o mercado e encontre uma posição para hold"); expect(h.mode).toBe("hold"); expect(h.market).toBe("futures");
    const s = parseRequest("quero comprar no spot"); expect(s.market).toBe("futures"); expect(s.maxLeverage).toBe(1);
    const c = parseRequest("quero uma operação conservadora"); expect(c.maxLeverage).toBeLessThanOrEqual(3); expect(c.minRR).toBeGreaterThanOrEqual(2.5);
  });
  it("o que não foi dito fica no padrão", () => { const r = parseRequest("oi"); expect(r.riskUsd).toBe(DEFAULT_REQ.riskUsd); expect(r.symbols).toBeNull(); expect(r.understood).toEqual([]); });
});

import { fallbackSetup } from "@/lib/trading/opportunities";
describe("melhor trade disponível (quando nada passa nos critérios)", () => {
  const H = 3600_000; const now = Date.UTC(2026, 11, 20, 12);
  const mk = (n: number, tf: number, f: (i: number) => number) => Array.from({ length: n }, (_, i) => { const c = f(i); return { t: now - (n - i + 1) * tf, o: c, h: c * 1.003, l: c * 0.997, c, v: 1 }; });
  it("tendência de alta → long com stop abaixo, alvos acima e stop dentro da faixa do estilo", () => {
    const s = fallbackSetup(mk(200, 4 * H, (i) => 100 + i * 0.5), mk(200, H, (i) => 180 + Math.sin(i) * 0.3), ["4h", "1h", "15m"], "day", "futures", now)!;
    expect(s.side).toBe("long"); expect(s.stop).toBeLessThan(s.entry); expect(s.targets.every((t) => t > s.entry)).toBe(true);
    expect(s.riskPct).toBeGreaterThanOrEqual(0.25); expect(s.riskPct).toBeLessThanOrEqual(6); expect(s.quality).toBeLessThanOrEqual(50);
  });
  it("tendência de baixa em futuros → short; no spot continua long e avisa que é contra a tendência", () => {
    const hi = mk(200, 4 * H, (i) => 200 - i * 0.5), mid = mk(200, H, (i) => 100 + Math.sin(i) * 0.3);
    expect(fallbackSetup(hi, mid, ["4h", "1h", "15m"], "swing", "futures", now)!.side).toBe("short");
    const sp = fallbackSetup(hi, mid, ["1w", "1d", "4h"], "hold", "futures", now)!; expect(sp.side).toBe("long"); expect(sp.counterTrend).toBe(true); expect(sp.riskPct).toBeGreaterThanOrEqual(8);
  });
  it("histórico curto → não inventa trade", () => { expect(fallbackSetup(mk(20, H, () => 1), mk(20, H, () => 1), ["4h", "1h", "15m"], "day", "futures", now)).toBeNull(); });
});
