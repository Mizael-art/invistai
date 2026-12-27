import { afterEach, describe, expect, it, vi } from "vitest";
import { daily, months, performance, ticks } from "@/lib/performance";
import { allTime, bybitClosed, freeUsdt } from "@/lib/broker/bybit";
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
it("total da conta na Bybit: soma USDT e USDC, ignora outras moedas e não inventa zero", () => { expect(allTime([{ coin: "USDT", cumRealisedPnl: "-12.5" }, { coin: "USDC", cumRealisedPnl: "2" }, { coin: "BTC", cumRealisedPnl: "9" }])).toBe(-10.5); expect(allTime([{ coin: "BTC", cumRealisedPnl: "9" }])).toBeNull(); expect(allTime([{ coin: "USDT" }])).toBeNull(); expect(allTime(undefined)).toBeNull(); });
describe("saldo livre na Bybit", () => {
  const usdt = { coin: "USDT", walletBalance: "97.02", totalPositionIM: "20.5", totalOrderIM: "4.02", locked: "0", bonus: "0" };
  it("isolada: saldo menos margem de posições e ordens, mesmo se o campo geral vier vazio ou com outro número", () => { expect(freeUsdt({ totalAvailableBalance: "", coin: [usdt] }, "isolated")).toBeCloseTo(72.5, 6); expect(freeUsdt({ totalAvailableBalance: "999", coin: [usdt] }, "isolated")).toBeCloseTo(72.5, 6); expect(freeUsdt({ coin: [{ ...usdt, locked: "10", bonus: "2.5" }] }, "isolated")).toBeCloseTo(60, 6); });
  it("cruzada usa o campo da Bybit; sem ele, calcula; nunca negativo; sem conta não inventa", () => { expect(freeUsdt({ totalAvailableBalance: "50.5", coin: [usdt] }, "cross")).toBe(50.5); expect(freeUsdt({ totalAvailableBalance: "", coin: [usdt] }, null)).toBeCloseTo(72.5, 6); expect(freeUsdt({ coin: [{ ...usdt, totalPositionIM: "200" }] }, "isolated")).toBe(0); expect(freeUsdt({ coin: [{ coin: "BTC", walletBalance: "1" }] }, "isolated")).toBe(0); expect(freeUsdt({ coin: [{ ...usdt, totalPositionIM: "" }] }, "isolated")).toBeNull(); expect(freeUsdt(undefined, "isolated")).toBeNull(); });
});
describe("gráfico do desempenho", () => {
  const now = Date.parse("2026-12-20T15:00:00Z"), r = (time: string, pnl: number) => ({ symbol: "A", pnl, time });
  it("junta por dia de Brasília, mantém dias sem trade e a soma bate com o total", () => {
    const l = [r("2026-12-20T02:59:00Z", 5), r("2026-12-20T03:00:00Z", -2), r("2026-12-15T12:00:00Z", 10), r("2026-12-13T15:00:01Z", 1)], d = daily(l, 7, now);
    expect(d.map((x) => x.day)).toEqual(["2026-12-13", "2026-12-14", "2026-12-15", "2026-12-16", "2026-12-17", "2026-12-18", "2026-12-19", "2026-12-20"]);
    expect(d.map((x) => x.pnl)).toEqual([1, 0, 10, 0, 0, 0, 5, -2]); expect(d.map((x) => x.sum)).toEqual([1, 1, 11, 11, 11, 11, 16, 14]); expect(d[7].sum).toBe(performance(l, 100).total);
    expect(daily([r("2026-12-13T14:59:59Z", 3), r("2026-12-21T09:00:00Z", 4), r("x", 9)], 7, now).map((x) => x.pnl)).toEqual([3, 0, 0, 0, 0, 0, 0, 4]);
  });
  it("calendário: meses inteiros, dia de Brasília, moedas do dia e % sobre o saldo do começo do mês", () => {
    const l = [{ symbol: "B", pnl: 10, time: "2026-12-01T02:59:00Z" }, { symbol: "A", pnl: 5, time: "2026-12-01T03:00:00Z" }, { symbol: "B", pnl: -7, time: "2026-12-01T20:00:00Z" }, { symbol: "A", pnl: 1, time: "2026-12-01T21:00:00Z" }, { symbol: "A", pnl: 20, time: "2026-12-20T14:00:00Z" }, { symbol: "A", pnl: 9, time: "2026-09-25T14:00:00Z" }], m = months(l, 129, 90, now);
    expect(m.map((x) => [x.key, x.first, x.size, x.today, x.total, x.n])).toEqual([["2026-12", 2, 31, 20, 19, 4], ["2026-11", 0, 30, null, 10, 1], ["2026-10", 4, 31, null, 0, 0]]);
    expect(m[0].days).toEqual([{ d: 1, pnl: -1, n: 3, coins: [{ symbol: "A", pnl: 6, n: 2 }, { symbol: "B", pnl: -7, n: 1 }] }, { d: 20, pnl: 20, n: 1, coins: [{ symbol: "A", pnl: 20, n: 1 }] }]);
    expect(m[0].pct).toBeCloseTo((19 / 110) * 100); expect(m[1].pct).toBeCloseTo(10); expect(m[1].days[0].d).toBe(30); expect(m[2].pct).toBeNull(); expect(months(l, null, 90, now)[0].pct).toBeNull();
    expect(months([], 1, 90, Date.parse("2026-03-01T02:00:00Z")).map((x) => [x.key, x.size])).toEqual([["2026-02", 28], ["2026-01", 31], ["2025-12", 31]]);
  });
  it("eixo cobre os valores, tem o zero e poucas linhas", () => { for (const [a, b] of [[-200.7, 18.25], [0, 0], [0.01, 0.4], [-3, -1], [12, 9400], [-0.0004, 0.0001]]) { const t = ticks(a, b); expect(t[0]).toBeLessThanOrEqual(Math.min(a, 0) + 1e-9); expect(t[t.length - 1]).toBeGreaterThanOrEqual(Math.max(b, 0) - 1e-9); expect(t.some((x) => Math.abs(x) < 1e-9)).toBe(true); expect(t.length).toBeGreaterThan(1); expect(t.length).toBeLessThan(7); } });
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
