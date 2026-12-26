import { describe, expect, it } from "vitest";
import { cancel, FEE, liqPrice, metrics, newState, place, setLeverage, setStops, setTrail, SLIP, step } from "@/lib/demo/engine";
import { alertFires, diffPositions } from "@/lib/notify/logic";

describe("conta demo (simulador)", () => {
  it("ordem a mercado: slippage, taxa, margem e posição", () => {
    const st = newState(1000); const r = place(st, { clientId: "a", symbol: "BTCUSDT", side: "buy", type: "market", qty: 0.01, lev: 10, sl: 58000, tp: 66000 }, { BTCUSDT: 60000 });
    expect(r.order.status).toBe("filled"); expect(r.order.avg).toBeCloseTo(60000 * (1 + SLIP));
    const p = st.positions[0]; expect(p).toMatchObject({ side: "long", size: 0.01, sl: 58000, tp: 66000, lev: 10 });
    expect(st.balance).toBeCloseTo(1000 - 0.01 * 60000 * (1 + SLIP) * FEE.taker, 6);
    const m = metrics(st, { BTCUSDT: 61000 }); expect(m.upnl).toBeCloseTo(0.01 * (61000 - p.avg)); expect(m.used).toBeCloseTo((0.01 * p.avg) / 10);
  });
  it("recusa sem margem e reduce-only sem posição", () => {
    const st = newState(100);
    expect(place(st, { clientId: "a", symbol: "BTCUSDT", side: "buy", type: "market", qty: 1, lev: 10 }, { BTCUSDT: 60000 }).order.status).toBe("rejected");
    expect(place(st, { clientId: "b", symbol: "BTCUSDT", side: "sell", type: "market", qty: 0.001, reduceOnly: true }, { BTCUSDT: 60000 }).order.error).toMatch(/reduzir/);
    expect(() => place(st, { clientId: "a", symbol: "BTCUSDT", side: "buy", type: "market", qty: 0.001 }, { BTCUSDT: 60000 })).toThrow();
  });
  it("limite fica no livro, executa quando o preço cruza (taxa maker) e pode ser cancelada", () => {
    const st = newState(1000); place(st, { clientId: "l", symbol: "ETHUSDT", side: "buy", type: "limit", qty: 0.1, price: 3000, lev: 5 }, { ETHUSDT: 3100 });
    expect(st.orders[0].status).toBe("new"); expect(metrics(st, { ETHUSDT: 3100 }).inOrders).toBeCloseTo(60);
    expect(step(st, { ETHUSDT: 3050 })).toHaveLength(0);
    const ev = step(st, { ETHUSDT: 2995 }); expect(ev[0]).toMatchObject({ kind: "filled", price: 3000 }); expect(st.positions[0].avg).toBe(3000);
    place(st, { clientId: "l2", symbol: "ETHUSDT", side: "buy", type: "limit", qty: 0.1, price: 2900, lev: 5 }, { ETHUSDT: 2995 }); expect(cancel(st, { clientId: "l2" })).toBe(true); expect(cancel(st, { clientId: "l2" })).toBe(false);
  });
  it("alvo e stop fecham a posição com o resultado; fechar manual também", () => {
    const st = newState(1000); place(st, { clientId: "a", symbol: "SOLUSDT", side: "sell", type: "market", qty: 1, lev: 5, sl: 160, tp: 140 }, { SOLUSDT: 150 });
    const ev = step(st, { SOLUSDT: 139 }); expect(ev[0]).toMatchObject({ kind: "tp", price: 140 }); expect(ev[0].pnl!).toBeGreaterThan(9); expect(st.positions).toHaveLength(0);
    expect(st.closed[0]).toMatchObject({ symbol: "SOLUSDT", side: "short", reason: "alvo" });
    place(st, { clientId: "b", symbol: "SOLUSDT", side: "buy", type: "market", qty: 1, lev: 5, sl: 140 }, { SOLUSDT: 150 });
    expect(step(st, { SOLUSDT: 139.5 })[0].kind).toBe("sl");
    place(st, { clientId: "c", symbol: "SOLUSDT", side: "buy", type: "market", qty: 2, lev: 5 }, { SOLUSDT: 150 }); setStops(st, "SOLUSDT", 100);
    const r = place(st, { clientId: "d", symbol: "SOLUSDT", side: "sell", type: "market", qty: 5, reduceOnly: true }, { SOLUSDT: 151 });
    expect(r.order.qty).toBe(2); expect(r.events[0].kind).toBe("closed"); expect(st.positions).toHaveLength(0);
  });
  it("trailing stop acompanha a máxima e fecha ao voltar a distância", () => {
    const st = newState(1000); place(st, { clientId: "t", symbol: "ETHUSDT", side: "buy", type: "market", qty: 0.1, lev: 5 }, { ETHUSDT: 3000 });
    setTrail(st, "ETHUSDT", 50, null); expect(step(st, { ETHUSDT: 3100 })).toHaveLength(0); expect(step(st, { ETHUSDT: 3060 })).toHaveLength(0);
    const ev = step(st, { ETHUSDT: 3049 }); expect(ev[0].kind).toBe("sl"); expect(ev[0].price).toBeCloseTo(3050 * (1 - SLIP)); expect(st.positions).toHaveLength(0);
  });
  it("ordem condicional dispara a mercado no gatilho; reduce-only parcial fecha só a parte", () => {
    const st = newState(1000); place(st, { clientId: "c", symbol: "BTCUSDT", side: "buy", type: "market", qty: 0.01, trigger: 61000, lev: 5 }, { BTCUSDT: 60000 });
    expect(st.orders[0].status).toBe("new"); expect(step(st, { BTCUSDT: 60500 })).toHaveLength(0);
    const ev = step(st, { BTCUSDT: 61050 }); expect(ev[0].kind).toBe("filled"); expect(st.positions[0].size).toBe(0.01);
    place(st, { clientId: "r", symbol: "BTCUSDT", side: "sell", type: "market", qty: 0.005, trigger: 62000, reduceOnly: true }, { BTCUSDT: 61050 });
    step(st, { BTCUSDT: 62100 }); expect(st.positions[0].size).toBeCloseTo(0.005);
  });
  it("muda a alavancagem da posição e recusa se faltar margem", () => {
    const st = newState(100); place(st, { clientId: "a", symbol: "BTCUSDT", side: "buy", type: "market", qty: 0.01, lev: 10 }, { BTCUSDT: 60000 });
    expect(setLeverage(st, "BTCUSDT", 20, { BTCUSDT: 60000 })).toBeNull(); expect(st.positions[0].lev).toBe(20);
    expect(setLeverage(st, "BTCUSDT", 1, { BTCUSDT: 60000 })).toMatch(/Margem/); expect(st.positions[0].lev).toBe(20);
  });
  it("liquidação a ~1/alavancagem", () => {
    const st = newState(1000); place(st, { clientId: "a", symbol: "BTCUSDT", side: "buy", type: "market", qty: 0.1, lev: 20 }, { BTCUSDT: 60000 });
    const lq = liqPrice(st.positions[0]); expect(lq).toBeGreaterThan(57000); expect(lq).toBeLessThan(58000);
    expect(step(st, { BTCUSDT: lq - 1 })[0].kind).toBe("liq"); expect(st.positions).toHaveLength(0);
  });
});

describe("alertas e vigia da conta real", () => {
  it("alerta dispara ao cruzar o nível; repetido só depois de voltar", () => {
    expect(alertFires("below", 60000, 59990, null)).toBe(true);
    expect(alertFires("below", 60000, 60100, 60500)).toBe(false);
    expect(alertFires("below", 60000, 59900, 60100)).toBe(true);
    expect(alertFires("below", 60000, 59800, 59900)).toBe(false);
    expect(alertFires("above", 70000, 70010, 69990)).toBe(true);
  });
  it("posição nova = ordem executada; sumiu perto do alvo = alvo", () => {
    const prev = { BTCUSDT: { side: "long" as const, size: 0.01, entry: 60000, sl: 58000, tp: 66000 } };
    expect(diffPositions({}, prev, [])[0]).toMatchObject({ kind: "filled", symbol: "BTCUSDT" });
    const ev = diffPositions(prev, {}, [{ symbol: "BTCUSDT", exit: 66010, pnl: 60, time: "" }]); expect(ev[0]).toMatchObject({ kind: "tp", pnl: 60 });
    expect(diffPositions(prev, {}, [{ symbol: "BTCUSDT", exit: 57990, pnl: -20, time: "" }])[0].kind).toBe("sl");
  });
});
