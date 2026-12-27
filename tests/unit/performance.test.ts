import { afterEach, describe, expect, it, vi } from "vitest";
import { performance } from "@/lib/performance";
import { bybitClosed } from "@/lib/broker/bybit";
import { binanceClosed } from "@/lib/broker/binance";
const t = (h: number) => new Date(Date.UTC(2026, 11, 20) + h * 36e5).toISOString();
describe("desempenho da conta", () => {
  it("soma, acerto, médias, melhor, pior, curva e moedas", () => {
    const p = performance([{ symbol: "ETHUSDT", pnl: -20, time: t(3) }, { symbol: "BTCUSDT", pnl: 30, time: t(1) }, { symbol: "BTCUSDT", pnl: 10, time: t(2) }, { symbol: "SOLUSDT", pnl: 0, time: t(4) }], 1020);
    expect(p).toMatchObject({ n: 4, wins: 2, losses: 1, total: 20, pct: 2, avgWin: 20, avgLoss: -20, curve: [0, 30, 40, 20, 20] }); expect(p.rate).toBeCloseTo(66.67, 1); expect(p.best?.pnl).toBe(30); expect(p.worst?.symbol).toBe("ETHUSDT");
    expect(p.coins.map((c) => [c.symbol, c.pnl])).toEqual([["BTCUSDT", 40], ["SOLUSDT", 0], ["ETHUSDT", -20]]);
  });
  it("sem trades, sem saldo ou base negativa não inventa porcentagem; só perdas não tem melhor trade", () => {
    expect(performance([], 1000)).toMatchObject({ n: 0, total: 0, pct: null, rate: null, best: null, worst: null, curve: [] }); expect(performance([{ symbol: "A", pnl: 5, time: t(1) }], null).pct).toBeNull(); expect(performance([{ symbol: "A", pnl: 500, time: t(1) }], 100).pct).toBeNull();
    expect(performance([{ symbol: "A", pnl: -5, time: t(1) }], 95)).toMatchObject({ best: null, pct: -5 }); expect(performance([{ symbol: "A", pnl: NaN, time: t(1) }, { symbol: "A", pnl: 1, time: "x" }], 100).n).toBe(0);
  });
});
describe("histórico longo nas corretoras (rede simulada)", () => {
  afterEach(() => { vi.unstubAllGlobals(); });
  const c = { apiKey: "k", apiSecret: "s", env: "live" as const };
  it("Bybit: janelas de até 7 dias que cobrem o período sem repetir, com páginas", async () => {
    const w: { a: number; b: number; cur: string | null }[] = []; let first = true;
    vi.stubGlobal("fetch", vi.fn(async (u: string) => { const q = new URL(String(u)).searchParams, cur = q.get("cursor"), cheia = first && !cur; first = false; w.push({ a: Number(q.get("startTime")), b: Number(q.get("endTime")), cur });
      return new Response(JSON.stringify({ retCode: 0, result: { list: Array.from({ length: cheia ? 100 : 1 }, () => ({ symbol: "BTCUSDT", side: "Sell", closedPnl: "1", updatedTime: q.get("endTime"), avgEntryPrice: "1", avgExitPrice: "2", closedSize: "1" })), nextPageCursor: cheia ? "p2" : "" } })); }));
    const r = await bybitClosed(c, 30), base = w.filter((x) => !x.cur).sort((x, y) => x.a - y.a); expect(base).toHaveLength(5); for (const x of base) expect(x.b - x.a).toBeLessThan(7 * 864e5);
    for (let i = 1; i < base.length; i++) expect(base[i].a - base[i - 1].b).toBe(1); expect(base[4].b - base[0].a).toBe(30 * 864e5); expect(r.partial).toBe(false); expect(r.rows).toHaveLength(105); expect(r.rows[0]).toMatchObject({ side: "long", pnl: 1 });
  });
  it("Binance: segue depois do último item quando a página vem cheia", async () => {
    const from: number[] = [];
    vi.stubGlobal("fetch", vi.fn(async (u: string) => { const s = Number(new URL(String(u)).searchParams.get("startTime")); from.push(s); return new Response(JSON.stringify(Array.from({ length: from.length === 1 ? 1000 : 3 }, (_, i) => ({ symbol: "ETHUSDT", income: "-0.5", time: s + i })))); }));
    const r = await binanceClosed(c, 90); expect(r.rows).toHaveLength(1003); expect(r.partial).toBe(false); expect(from[1]).toBe(from[0] + 1000); expect(r.rows[0]).toMatchObject({ pnl: -0.5, entry: null });
  });
});
