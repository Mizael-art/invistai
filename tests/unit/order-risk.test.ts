/** Regra da plataforma: toda abertura é em margem ISOLADA, nunca cruzada. Usa o simulador de corretora dos testes e2e (nada sai para a internet). */
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { createServer, type Server } from "node:http";
import { partialProtect, preflight, send } from "@/lib/broker/execute";
import { bybitBot } from "@/lib/broker/bybit";
import { binanceBot } from "@/lib/broker/binance";
import { alwaysIsolated } from "@/lib/broker/bots";
import type { Creds, Exchange, OrderReq } from "@/lib/broker/types";
// @ts-expect-error módulo JS sem tipos (só testes)
import { exchange } from "../mock-exchange.mjs";

type Call = { ex: string; p: string; method?: string; b: Record<string, string> };
type St = { calls: Call[]; orders: Map<string, Record<string, unknown>>; mode: Record<string, string>; marginMode?: string };
const st = () => (globalThis as unknown as { __ex: St }).__ex;
let srv: Server; let n = 0;
const by: Creds = { apiKey: "TRADEKEYBYBIT001", apiSecret: "TRADESECRETBYBIT1" }, bn: Creds = { apiKey: "TESTKEYBNTRADE01", apiSecret: "TESTSECRETBNTRAD1" };
const lim = (maxRiskUsd: number) => ({ maxRiskUsd, maxLeverage: 20 });
// BTC a 64.000 no simulador: 0,01 BTC = 640 USDT; a 10x a margem é 64 USDT.
const o = (x: Partial<OrderReq> = {}): OrderReq => ({ symbol: "BTCUSDT", side: "long", type: "market", qty: 0.01, price: null, stopLoss: null, takeProfit: null, leverage: 10, clientId: (++n).toString(16).padStart(32, "a"), ...x });
const paths = () => st().calls.map((c) => c.p); const opened = () => [...st().orders.values()].length;
const go = async (ex: Exchange, c: Creds, req: OrderReq) => { const r = await preflight(ex, c, req, lim(80)); return r.ok ? send(ex, c, r.plan) : r.reason; };
const open = (symbol = "SIGUSDT") => st().orders.set("velha", { ex: "bybit", env: "live", orderLinkId: "velha", orderId: "v1", symbol, side: "Buy", orderType: "Market", qty: "1", orderStatus: "Filled", avgPrice: "145", cumExecQty: "1" });

beforeAll(async () => {
  srv = createServer(async (req, res) => {
    const u = new URL(req.url!, "http://x");
    const reply = (s: number, j: unknown) => { res.writeHead(s, { "content-type": "application/json" }); res.end(JSON.stringify(j)); };
    if (!(await exchange(req, res, u, reply))) reply(404, {});
  });
  await new Promise<void>((r) => srv.listen(0, "127.0.0.1", r)); const base = `http://127.0.0.1:${(srv.address() as { port: number }).port}`;
  process.env.BYBIT_BASE_URL = `${base}/bybitx`; process.env.BINANCE_FAPI_BASE_URL = `${base}/bnf`; process.env.BINANCE_BASE_URL = `${base}/bnf`;
});
beforeEach(() => { const s = st(); s.calls.length = 0; s.orders.clear(); s.mode = {}; s.marginMode = "REGULAR_MARGIN"; });
afterAll(() => { srv.close(); for (const k of ["BYBIT_BASE_URL", "BINANCE_FAPI_BASE_URL", "BINANCE_BASE_URL"]) delete process.env[k]; });

describe("sempre isolada: Bybit", () => {
  it("conta em cruzada e sem nada aberto: muda para isolada ANTES de enviar", async () => {
    expect(await go("bybit", by, o())).toMatchObject({ status: "filled" });
    expect(st().marginMode).toBe("ISOLATED_MARGIN"); const p = paths(); expect(p.indexOf("/v5/account/set-margin-mode")).toBeGreaterThan(-1); expect(p.indexOf("/v5/account/set-margin-mode")).toBeLessThan(p.indexOf("/v5/order/create"));
  });
  it("já isolada: envia sem mexer na conta", async () => { st().marginMode = "ISOLATED_MARGIN"; expect(await go("bybit", by, o())).toMatchObject({ status: "filled" }); expect(paths()).not.toContain("/v5/account/set-margin-mode"); });
  it("cruzada com posição aberta, mesmo em outro contrato: não muda e não envia", async () => { open(); expect(await go("bybit", by, o({ stopLoss: 63500 }))).toBe("isolated_blocked"); expect(st().marginMode).toBe("REGULAR_MARGIN"); expect(opened()).toBe(1); });
  it("a corretora recusa a mudança: nada é enviado", async () => { st().mode.bySwitch = "deny"; const r = await go("bybit", by, o()); expect(r).toMatchObject({ status: "rejected" }); expect((r as { error: string }).error).toContain("isolada"); expect(opened()).toBe(0); });
  it("a corretora não informa o modo: nada é enviado", async () => { st().mode.info = "fail"; await expect(go("bybit", by, o())).rejects.toThrow(); expect(opened()).toBe(0); });
  it("condicional e limite seguem a mesma regra", async () => { open(); expect(await go("bybit", by, o({ type: "conditional", price: 65000 }))).toBe("isolated_blocked"); expect(await go("bybit", by, o({ type: "limit", price: 63000 }))).toBe("isolated_blocked"); });
  it("reduzir posição antiga em cruzada continua liberado", async () => { open(); const r = await partialProtect("bybit", by, { symbol: "SIGUSDT", side: "long", size: 1, leverage: 5 }, "sl", 140, 1, "c".repeat(32)); expect(r.status).toBe("accepted"); expect(st().marginMode).toBe("REGULAR_MARGIN"); });
});
describe("sempre isolada: Binance", () => {
  it("contrato em cruzada: muda antes de enviar", async () => { expect(await go("binance", bn, o())).toMatchObject({ status: "filled" }); expect(st().mode.bnMargin).toBe("isolated"); const p = paths(); expect(p.indexOf("/fapi/v1/marginType")).toBeLessThan(p.lastIndexOf("/fapi/v1/order")); });
  it("com posição em cruzada: não envia", async () => { st().mode.bnPos = "0.5"; expect(await go("binance", bn, o())).toBe("isolated_blocked"); expect(opened()).toBe(0); });
  it("conta multiativos recusa isolada: nada é enviado", async () => { st().mode.bnSwitch = "deny"; expect(await go("binance", bn, o())).toMatchObject({ status: "rejected" }); expect(opened()).toBe(0); });
});
describe("perda máxima sem stop", () => {
  it("é a margem mais custos, e respeita o limite por ordem", async () => {
    const r = await preflight("bybit", by, o(), lim(80)); expect(r.ok && r.plan.estLoss).toBeCloseTo(64 + 640 * 0.0011 + 0.64, 2);
    expect(await preflight("bybit", by, o({ qty: 0.02 }), lim(80))).toEqual({ ok: false, reason: "risk_limit" });
  });
});
describe("robôs", () => {
  const ord = (x = {}) => ({ symbol: "BTCUSDT", side: "buy" as const, type: "market" as const, qty: "0.01", reduceOnly: false, clientId: (++n).toString(16).padStart(32, "b"), ...x });
  it("passam para isolada antes de abrir, nas duas corretoras", async () => {
    await alwaysIsolated(bybitBot(by)).setLeverage("BTCUSDT", 3); expect(st().marginMode).toBe("ISOLATED_MARGIN");
    await alwaysIsolated(binanceBot(bn)).order(ord()); expect(st().mode.bnMargin).toBe("isolated");
  });
  it("em cruzada com posição aberta: não abre, mas fecha", async () => { open("BTCUSDT"); const ex = alwaysIsolated(bybitBot(by)); await expect(ex.order(ord())).rejects.toThrow("isolada"); expect(opened()).toBe(1); await ex.order(ord({ side: "sell", reduceOnly: true })); expect(opened()).toBe(2); });
});

describe("quantidade escrita para a corretora", () => {
  it("número inteiro não perde os zeros do fim (73.700 moedas não viram 737)", async () => {
    const { fmtNum } = await import("@/lib/broker/execute");
    for (const [v, step, out] of [[73700, 100, "73700"], [120, 1, "120"], [1000, 1, "1000"], [90000, 10, "90000"], [120, 0.1, "120"], [12.5, 0.1, "12.5"], [0.0120, 0.0001, "0.012"], [0.003292, 0.000001, "0.003292"], [0, 1, "0"]] as const) expect(fmtNum(v, step)).toBe(out);
  });
});
