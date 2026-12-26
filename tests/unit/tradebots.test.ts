import { describe, expect, it } from "vitest";
import type { BotEx, BotOpenOrder } from "@/lib/broker/bots";
import { tick, gridLevels, validateGrid, validateDca, validateCombo, dcaPlan, type BotRow, type GridParams, type DcaParams } from "@/lib/tradebots/engine";

/** Corretora em memória: ordens limite executam quando o preço cruza; posição líquida com preço médio. */
function fakeEx(start: Record<string, number>) {
  const mark = { ...start }; const orders = new Map<string, { symbol: string; side: "buy" | "sell"; type: string; qty: number; price: number | null; reduceOnly: boolean; status: string; filled: number; avg: number | null }>();
  const pos = new Map<string, { q: number; avg: number }>(); const stops: Record<string, string | null> = {}; const log: string[] = [];
  const fill = (id: string, px: number) => { const o = orders.get(id)!; o.status = "filled"; o.filled = o.qty; o.avg = px; const q = o.side === "buy" ? o.qty : -o.qty; const c = pos.get(o.symbol) ?? { q: 0, avg: 0 };
    if (c.q === 0 || Math.sign(c.q) === Math.sign(q)) { c.avg = (c.avg * Math.abs(c.q) + px * Math.abs(q)) / (Math.abs(c.q) + Math.abs(q)); c.q += q; } else { c.q += q; if (Math.abs(c.q) < 1e-9) { c.q = 0; c.avg = 0; } } pos.set(o.symbol, c); };
  const ex: BotEx = {
    async setLeverage() {}, async rules() { return { qtyStep: 0.001, minQty: 0.001, minNotional: 5, tickSize: 0.01, maxLeverage: 50 }; }, async mark(s) { return mark[s] ?? null; },
    async order(o) { if (orders.has(o.clientId)) throw new Error("duplicate"); log.push(`${o.type}:${o.side}:${o.qty}@${o.price ?? "mkt"}${o.reduceOnly ? ":ro" : ""}`);
      orders.set(o.clientId, { symbol: o.symbol, side: o.side, type: o.type, qty: +o.qty, price: o.price ? +o.price : null, reduceOnly: o.reduceOnly, status: "new", filled: 0, avg: null }); if (o.type === "market") fill(o.clientId, mark[o.symbol]); return o.clientId; },
    async cancel(_s, id) { const o = orders.get(id); if (o && o.status === "new") o.status = "cancelled"; },
    async open(s) { return [...orders.entries()].filter(([, o]) => o.symbol === s && o.status === "new").map(([id, o]): BotOpenOrder => ({ clientId: id, side: o.side, price: o.price, qty: o.qty, filled: 0, reduceOnly: o.reduceOnly })); },
    async status(_s, id) { const o = orders.get(id); return o ? { status: o.status, filled: o.filled, avg: o.avg } : null; },
    async position(s) { const c = pos.get(s); return c && c.q !== 0 ? { side: c.q > 0 ? "long" : "short", size: Math.abs(c.q), avg: c.avg, upnl: (mark[s] - c.avg) * c.q, liq: null } : null; },
    async setStop(s, _side, p) { stops[s] = p; },
  };
  const move = (s: string, px: number) => { mark[s] = px; for (const [id, o] of orders) if (o.symbol === s && o.status === "new" && o.price != null && ((o.side === "buy" && o.price >= px) || (o.side === "sell" && o.price <= px))) fill(id, o.price); };
  return { ex, move, orders, pos, stops, log };
}
const run = async (b: BotRow, ex: BotEx) => { const o = await tick(b, ex); b.status = o.status; b.state = o.state; b.realized += o.realizedDelta; return o; };
const R = { qtyStep: 0.001, minQty: 0.001, minNotional: 5, tickSize: 0.01, maxLeverage: 50 };

describe("grid", () => {
  const p: GridParams = { lower: 90, upper: 110, grids: 10, mode: "arith", direction: "long", stopLoss: 85 };
  it("níveis e validação (stop obrigatório, preço dentro da faixa)", () => {
    expect(gridLevels(p).map((x) => +x.toFixed(2))).toEqual([90, 92, 94, 96, 98, 100, 102, 104, 106, 108, 110]);
    expect(validateGrid(p, 200, 2, 100, R)).toBeNull();
    expect(validateGrid({ ...p, stopLoss: 95 }, 200, 2, 100, R)).toMatch(/Stop/);
    expect(validateGrid(p, 200, 2, 120, R)).toMatch(/dentro da faixa/);
    expect(validateGrid({ ...p, grids: 80 }, 200, 2, 100, R)).toMatch(/Grades/);
    expect(validateGrid({ ...p, direction: "neutral" }, 200, 2, 100, R)).toMatch(/neutro/);
  });
  it("long: compra estoque, ordens dos dois lados, completa pares com lucro e para no stop", async () => {
    const f = fakeEx({ XUSDT: 101 }); const b: BotRow = { id: "11111111-2222-3333-4444-555555555555", type: "grid", symbol: "XUSDT", params: p, investment: 200, leverage: 2, status: "starting", state: {}, realized: 0 };
    await run(b, f.ex);
    expect(b.status).toBe("running"); expect(f.stops.XUSDT).toBe("85.00");
    const open = await f.ex.open("XUSDT"); expect(open.filter((o) => o.side === "buy")).toHaveLength(6); expect(open.filter((o) => o.side === "sell" && o.reduceOnly)).toHaveLength(5);
    expect((await f.ex.position("XUSDT"))!.size).toBeCloseTo(5 * (b.state.qty as number));
    f.move("XUSDT", 99.5); await run(b, f.ex);   // compra em 100 executa → venda em 102 colocada
    expect((await f.ex.open("XUSDT")).some((o) => o.side === "sell" && o.price === 102)).toBe(true);
    f.move("XUSDT", 102.5); await run(b, f.ex);  // venda 102 fecha o par 100→102
    expect(b.realized).toBeGreaterThan(0); expect(b.state.pairs).toBeGreaterThanOrEqual(1);
    f.move("XUSDT", 84); const o = await run(b, f.ex); expect(o.status).toBe("stopping");
    await run(b, f.ex); expect(b.status).toBe("stopped"); expect(await f.ex.position("XUSDT")).toBeNull(); expect(await f.ex.open("XUSDT")).toHaveLength(0); expect(f.stops.XUSDT).toBeNull();
  });
});

describe("dca", () => {
  const p: DcaParams = { side: "long", baseUsd: 20, safetyCount: 3, stepPct: 2, stepScale: 1, volScale: 2, tpPct: 1.5, slPct: 10, cycles: 1 };
  it("plano e validação (stop além do último reforço, capital)", () => {
    const pl = dcaPlan(p, 100); expect(pl.so.map((x) => +x.price.toFixed(2))).toEqual([98, 96, 94]); expect(pl.totalUsd).toBe(20 + 20 + 40 + 80);
    expect(validateDca(p, 80, 2, 100, R)).toBeNull();
    expect(validateDca({ ...p, slPct: 5 }, 80, 2, 100, R)).toMatch(/Stop/);
    expect(validateDca(p, 50, 2, 100, R)).toMatch(/Capital/);
  });
  it("entra, reforça, move o alvo para o preço médio, fecha no alvo e encerra após 1 ciclo", async () => {
    const f = fakeEx({ YUSDT: 100 }); const b: BotRow = { id: "aaaaaaaa-2222-3333-4444-555555555555", type: "dca", symbol: "YUSDT", params: p, investment: 80, leverage: 2, status: "starting", state: {}, realized: 0 };
    await run(b, f.ex); expect(b.status).toBe("running"); expect(f.stops.YUSDT).toBe("90.00");
    await run(b, f.ex); const tp1 = (await f.ex.open("YUSDT")).find((o) => o.reduceOnly)!; expect(tp1.price).toBeCloseTo(101.5);
    f.move("YUSDT", 97.9); await run(b, f.ex);
    const pos = (await f.ex.position("YUSDT"))!; const tp2 = (await f.ex.open("YUSDT")).find((o) => o.reduceOnly)!; expect(tp2.price).toBeCloseTo(+(pos.avg * 1.015).toFixed(2), 2); expect(tp2.qty).toBeCloseTo(pos.size);
    f.move("YUSDT", tp2.price! + 0.1); await run(b, f.ex);
    expect(await f.ex.position("YUSDT")).toBeNull(); expect(b.realized).toBeGreaterThan(0); expect(await f.ex.open("YUSDT")).toHaveLength(0);
    const o = await run(b, f.ex); expect(o.status).toBe("stopping");
  });
  it("não assume posição que já existia e nunca a fecha", async () => {
    const f = fakeEx({ ZUSDT: 100 }); await f.ex.order({ symbol: "ZUSDT", side: "buy", type: "market", qty: "1", reduceOnly: false, clientId: "manual1" });
    const b: BotRow = { id: "bbbbbbbb-2222-3333-4444-555555555555", type: "dca", symbol: "ZUSDT", params: p, investment: 80, leverage: 2, status: "starting", state: {}, realized: 0 };
    const o = await run(b, f.ex); expect(o.status).toBe("error");
    b.status = "stopping"; await run(b, f.ex); expect((await f.ex.position("ZUSDT"))!.size).toBe(1);
  });
});

describe("combo", () => {
  it("validação, abertura das pernas e perda máxima", async () => {
    const legs = [{ symbol: "AUSDT", side: "long" as const, weight: 60 }, { symbol: "BUSDT", side: "short" as const, weight: 40 }];
    expect(validateCombo({ legs, slPct: 20, rebalancePct: 10 }, 100, 2)).toBeNull();
    expect(validateCombo({ legs: [{ ...legs[0], weight: 50 }, legs[1]], slPct: 20, rebalancePct: 10 }, 100, 2)).toMatch(/100%/);
    const f = fakeEx({ AUSDT: 10, BUSDT: 20 }); const b: BotRow = { id: "cccccccc-2222-3333-4444-555555555555", type: "combo", symbol: "AUSDT", params: { legs, slPct: 10, rebalancePct: 10 }, investment: 100, leverage: 2, status: "starting", state: {}, realized: 0 };
    await run(b, f.ex); expect(b.status).toBe("running");
    expect((await f.ex.position("AUSDT"))!.size).toBeCloseTo(12); expect((await f.ex.position("BUSDT"))!.side).toBe("short");
    f.move("AUSDT", 9); const o = await run(b, f.ex); expect(o.status).toBe("stopping");
    const z = await run(b, f.ex); expect(z.error ?? null).toBeNull(); expect(b.status).toBe("stopped"); expect(await f.ex.position("AUSDT")).toBeNull(); expect(await f.ex.position("BUSDT")).toBeNull();
  });
});
