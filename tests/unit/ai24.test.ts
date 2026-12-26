import { describe, expect, it } from "vitest";
import { ACCOUNT, confirmedEntry, movingStop, netR, overview, planFor, riskCheck, simulate, sizeFor, track, universe } from "@/lib/ai24/engine";
import type { Candle, Ticker } from "@/lib/futures/market";
const M = 300e3, T = 1.75e12 - (1.75e12 % M), k = (i: number, o: number, h: number, l: number, c: number): Candle => ({ t: T + i * M, o, h, l, c, v: 1 });
const L = { side: "long" as const, entry: 100, stop: 97, target: 106, openedAt: T + 1000, lastCheck: T + 1000, maxUntil: T + 1e9 };
describe("IA 24h", () => {
  it("acompanha: alvo, stop primeiro na mesma vela, gap no stop, prazo; custos entram no resultado", () => {
    const a = track(L, [k(1, 100, 101, 99, 101), k(2, 101, 107, 100, 106)], T + 3 * M); expect(a.status).toBe("target"); expect(a.r!).toBeLessThan(2); expect(a.r!).toBeGreaterThan(1.9); expect(a.best).toBeGreaterThan(2);
    expect(track(L, [k(1, 100, 107, 96, 100)], T + 2 * M).status).toBe("stop"); expect(track(L, [k(1, 95, 96, 94, 95)], T + 2 * M).exit).toBe(95); expect(track({ ...L, maxUntil: T }, [k(1, 100, 101, 99, 100.5)], T + 2 * M)).toMatchObject({ status: "expired", exit: 100.5 }); expect(track(L, [k(1, 100, 101, 99, 100)], T + 2 * M).status).toBe("open");
  });
  it("o que aconteceu antes da entrada, na vela em andamento, não conta", () => { expect(track({ ...L, openedAt: T + 200e3, lastCheck: T + 200e3 }, [k(0, 100, 110, 90, 100)], T + M).status).toBe("open"); expect(track({ ...L, lastCheck: T + 5 * M }, [k(1, 100, 101, 90, 100)], T + 6 * M).status).toBe("open"); });
  it("venda é o espelho", () => { const S = { ...L, side: "short" as const, stop: 103, target: 94 }; expect(track(S, [k(1, 100, 101, 93, 95)], T + 2 * M).status).toBe("target"); expect(netR(S, 103)).toBeLessThan(-1); });
  it("simulação: repetível, soma 100%, mercado subindo favorece a compra", () => { const c = Array.from({ length: 400 }, (_, i) => { const p = 100 * 1.001 ** i; return { t: i, o: p, h: p * 1.004, l: p * 0.997, c: p * (i % 2 ? 1.0015 : 1.0005), v: 1 }; }), o = { side: "long" as const, entry: 100, stop: 97, target: 106 }; const a = simulate(c, o), b = simulate(c, o); expect(a).toEqual(b); expect(a.replays).toBe(10_000); expect(a.target + a.stop + a.neither).toBeCloseTo(1); expect(a.target).toBeGreaterThan(0.6); expect(simulate(c, { side: "short", entry: 100, stop: 103, target: 94 }).edge).toBeLessThan(-0.05); });
  it("conta: 0,4% de risco, margem até 10%, e atrás da meta o risco NÃO sobe", () => {
    const p = planFor(1000, 0), s = sizeFor(p, 100, 97); expect(p.riskPct).toBe(0.4); expect(s.risk).toBeCloseTo(4); expect(s.margin).toBeLessThanOrEqual(100); expect(sizeFor(p, 100, 99.9).margin).toBeCloseTo(100); expect(planFor(980, -20).riskPct).toBe(ACCOUNT.riskPct);
    expect(planFor(960, -40)).toMatchObject({ riskPct: 0.4 }); expect(planFor(940, -60)).toMatchObject({ mode: "pausada", riskPct: 0 }); expect(planFor(990, -10, true)).toMatchObject({ mode: "pausada", riskPct: 0 }); expect(planFor(890, -110)).toMatchObject({ mode: "pausada", riskPct: 0 }); expect(planFor(1055, 55)).toMatchObject({ mode: "meta batida", riskPct: 0.2 }); expect(planFor(1035, 35).note).toContain("Dentro da meta");
  });
  it("risco: cada limite bloqueia com motivo; tudo certo aprova", () => {
    const r = { interval: "240", confidence: "alta", idea: { side: "long", counter: false } } as never, sameSide = Array.from({ length: 3 }, (_, i) => ({ symbol: `A${i}`, side: "long" as const, approved: true })); expect(riskCheck(r, { open: [], todayR: 0, plan: planFor(1000, 0) })).toEqual([]);
    expect(riskCheck({ ...(r as object), interval: "60" } as never, { open: [], todayR: 0 })[0]).toContain("1h"); expect(riskCheck(r, { open: sameSide, todayR: 0 })[0]).toContain("mesmo lado"); expect(riskCheck(r, { open: sameSide.map((x) => ({ ...x, approved: false })), todayR: 0 })).toEqual([]); expect(riskCheck(r, { open: [], todayR: -3 })[0]).toContain("perda do dia"); expect(riskCheck(r, { open: [], todayR: 0, plan: planFor(890, -110) })[0]).toContain("pausada");
  });
  it("stop móvel: sem teto de alvo, sobe com o preço, nunca recua e conta o lucro sobre o risco inicial", () => {
    const H = 14400e3, c = Array.from({ length: 60 }, (_, i) => { const p = 100 + Math.max(0, i - 30); return { t: i * H, o: p, h: p + 1, l: p - 1, c: p, v: 1 }; }), f = (n: number) => movingStop({ side: "long", stop: 97, barT: 30 * H, c: c.slice(0, n) });
    expect(f(32)).toBeGreaterThanOrEqual(97); const v = Array.from({ length: 28 }, (_, i) => f(32 + i)); expect(v).toEqual([...v].sort((a, b) => a - b)); expect(v.at(-1)!).toBeGreaterThan(110); expect(movingStop({ side: "long", stop: 97, barT: 5, c })).toBe(97);
    const T1 = { ...L, target: null, stop: 104, risk: 3 }; expect(track(T1, [k(1, 110, 130, 109, 125)], T + 2 * M).status).toBe("open"); const x = track(T1, [k(1, 110, 111, 103, 104)], T + 2 * M); expect(x.status).toBe("stop"); expect(x.r!).toBeGreaterThan(1.2);
  });
  it("moedas: as mais negociadas, sem stablecoin nem contrato fino; retrato do mercado", () => { const t = (symbol: string, turnover24h: number, change24hPct: number) => ({ symbol, turnover24h, change24hPct, last: 1, fundingRate: 0.0001 }) as Ticker; const u = universe([t("BTCUSDT", 9e9, 2), t("USDCUSDT", 9e9, 0), t("FINAUSDT", 1e6, 5), t("ETHUSDT", 1e10, -1), t("BTCUSDC", 9e9, 1)]); expect(u.map((x) => x.symbol)).toEqual(["ETHUSDT", "BTCUSDT"]); expect(overview(u, "up")).toMatchObject({ up: 1, down: 1, btc: "alta", btc24: 2, mood: "misto" }); });
  it("poucas velas: não inventa entrada", () => expect(confirmedEntry({ symbol: "XUSDT", tf: "240", tick: 0.1, c: [], htf: [], now: T })).toEqual({ read: null, why: "sem dados" }));
});
