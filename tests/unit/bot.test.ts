import { describe, expect, it } from "vitest";
import { step, type Loaded } from "@/lib/bot/engine";
import { simulate } from "@/lib/bot/backtest";
import { strategyById } from "@/lib/bot/strategies";
import { resample, type C } from "@/lib/bot/ind";
import type { AccountCfg } from "@/lib/bot/config";

const H = 3600e3, D = 864e5; const T0 = Date.UTC(2026, 0, 1);
/** 80 dias de lateralidade e, no último dia, alta forte que rompe a máxima de 55 dias. */
function series(): C[] { const c: C[] = []; for (let i = 0; i < 80 * 24; i++) { const day = Math.floor(i / 24); const base = day < 79 ? 100 + Math.sin(i / 9) * 2 : 100 + (i - 79 * 24) * 0.6; c.push({ t: T0 + i * H, o: base, h: base + 0.5, l: base - 0.5, c: base + 0.2, v: 1 }); } return c; }
const CFG: AccountCfg[] = [{ id: "t", name: "teste", description: "", validated: true, startEquity: 1000, strategies: [{ id: "swing_turtle_1d", params: { n: 55, m: 20 } }] }];
const empty: Loaded = { accounts: [], open: [], state: {} };
let n = 0; const id = () => `00000000-0000-4000-8000-${String(++n).padStart(12, "0")}`;

describe("bot simulado", () => {
  const h1 = series(); const end = h1.at(-1)!.t + H; const price = h1.at(-1)!.c;
  it("sinal no fechamento da vela diária abre posição com stop de 2 ATR e risco de 1%", () => {
    const ops = step(end + 60e3, empty, { h1: { X: h1 }, m5: {}, price: { X: price } }, id, CFG);
    expect(ops.open).toHaveLength(1); const p = ops.open[0] as { side: string; entry: number; stop: number; risk_usd: number; qty: number };
    expect(p.side).toBe("long"); expect(p.entry).toBeCloseTo(price * 1.0003, 6); expect(p.stop).toBeLessThan(p.entry); expect(p.risk_usd).toBeLessThanOrEqual(10.01);
    // margem = 10% do capital (Tartaruga) com 5x → posição de no máximo 500 USDT, nunca o capital inteiro
    expect((p.qty * p.entry) / 5).toBeLessThanOrEqual(100.01);
    expect(ops.accounts[0]).toMatchObject({ id: "t", equity: 1000 }); expect(ops.equity).toHaveLength(1);
  });
  it("a mesma vela não é avaliada duas vezes (sem posição duplicada)", () => {
    const a = step(end + 60e3, empty, { h1: { X: h1 }, m5: {}, price: { X: price } }, id, CFG);
    const st = Object.fromEntries(a.state.map((s) => [s.key, s.value]));
    const b = step(end + 5 * 60e3, { accounts: [], open: [], state: st }, { h1: { X: h1 }, m5: {}, price: { X: price } }, id, CFG); expect(b.open).toHaveLength(0);
  });
  it("sinal velho (mais de 90 min após o fechamento) não abre posição", () => {
    expect(step(end + 3 * H, empty, { h1: { X: h1 }, m5: {}, price: { X: price } }, id, CFG).open).toHaveLength(0);
  });
  it("stop atingido na vela de 5m fecha com prejuízo ≈ 1R mais custos", () => {
    const a = step(end + 60e3, empty, { h1: { X: h1 }, m5: {}, price: { X: price } }, id, CFG); const p = a.open[0] as Record<string, never>;
    const pos = { ...(p as object), target: null, trail_atr: null, max_until: null } as never as Loaded["open"][0];
    const acc = { id: "t", equity: 1000, peak: 1000, paused: false, pause_reason: null, start_equity: 1000 };
    const drop = { t: end + 5 * 60e3, o: pos.stop + 1, h: pos.stop + 1, l: pos.stop - 5, c: pos.stop - 4, v: 1 };
    const b = step(end + 12 * 60e3, { accounts: [acc], open: [pos], state: {} }, { h1: null, m5: { X: [drop] }, price: { X: drop.c } }, id, CFG);
    const u = b.update.find((x) => x.status === "closed") as { pnl: number; r: number; reason: string }; expect(u.reason).toBe("stop"); expect(u.r).toBeLessThan(-0.99); expect(u.r).toBeGreaterThan(-1.2);
    expect(b.accounts[0].equity).toBeCloseTo(1000 + u.pnl, 4); expect(b.events.some((e) => e.kind === "close")).toBe(true);
  });
  it("conta pausa sozinha após queda de 15% desde o pico", () => {
    const acc = { id: "t", equity: 840, peak: 1000, paused: false, pause_reason: null, start_equity: 1000 };
    const b = step(end + 60e3, { accounts: [acc], open: [], state: {} }, { h1: { X: h1 }, m5: {}, price: { X: price } }, id, CFG);
    expect(b.accounts[0].paused).toBe(true); expect(b.open).toHaveLength(0);
  });
  it("engine e backtest concordam no sinal e no stop", () => {
    const st = strategyById("swing_turtle_1d")!; const d = resample(h1, H, D); const ctx = st.prepare(d, { n: 55, m: 20 }); const s = ctx.signal(d.length - 1)!;
    const ops = step(end + 60e3, empty, { h1: { X: h1 }, m5: {}, price: { X: price } }, id, CFG); expect((ops.open[0] as { stop: number }).stop).toBeCloseTo(s.stop, 8);
    expect(simulate(d, st, { n: 55, m: 20 }).trades.length).toBe(0);   // o sinal é na última vela: o backtest ainda não teria entrado
  });
});
