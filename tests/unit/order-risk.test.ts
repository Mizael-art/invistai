/** Ordem sem stop: a perda máxima depende do modo de margem da conta. Usa o simulador de corretora dos testes e2e. */
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { createServer, type Server } from "node:http";
import { preflight } from "@/lib/broker/execute";
import type { Creds, OrderReq } from "@/lib/broker/types";
// @ts-expect-error módulo JS sem tipos (só testes)
import { exchange } from "../mock-exchange.mjs";

let srv: Server, base = "";
const by: Creds = { apiKey: "TRADEKEYBYBIT001", apiSecret: "TRADESECRETBYBIT1" }, bn: Creds = { apiKey: "TESTKEYBNTRADE01", apiSecret: "TESTSECRETBNTRAD1" };
const lim = (maxRiskUsd: number) => ({ maxRiskUsd, maxLeverage: 20 });
// BTC a 64.000 no simulador: 0,01 BTC = 640 USDT; a 10x a margem é 64 USDT. Patrimônio simulado: 1.000 USDT.
const o = (x: Partial<OrderReq> = {}): OrderReq => ({ symbol: "BTCUSDT", side: "long", type: "market", qty: 0.01, price: null, stopLoss: null, takeProfit: null, leverage: 10, clientId: "a".repeat(32), ...x });
const mode = (q: string) => fetch(`${base}/bybitx/__exmode?${q}`);
beforeAll(async () => {
  srv = createServer(async (req, res) => {
    const u = new URL(req.url!, "http://x");
    const send = (s: number, j: unknown) => { res.writeHead(s, { "content-type": "application/json" }); res.end(JSON.stringify(j)); };
    if (!(await exchange(req, res, u, send))) send(404, {});
  });
  await new Promise<void>((r) => srv.listen(0, "127.0.0.1", r)); base = `http://127.0.0.1:${(srv.address() as { port: number }).port}`;
  process.env.BYBIT_BASE_URL = `${base}/bybitx`; process.env.BINANCE_FAPI_BASE_URL = `${base}/bnf`; process.env.BINANCE_BASE_URL = `${base}/bnf`;
});
afterAll(() => { srv.close(); for (const k of ["BYBIT_BASE_URL", "BINANCE_FAPI_BASE_URL", "BINANCE_BASE_URL"]) delete process.env[k]; });

const NO = { ok: false, reason: "cross_no_stop" };
describe("perda máxima sem stop", () => {
  it("isolada: é a margem, e passa quando cabe no limite", async () => {
    await mode("marginMode=ISOLATED_MARGIN"); const r = await preflight("bybit", by, o(), lim(80));
    expect(r.ok).toBe(true); if (r.ok) expect(r.plan.estLoss).toBeCloseTo(64 + 640 * 0.0011 + 0.64, 2);
  });
  it("cruzada: a mesma ordem é recusada, porque a perda não para na margem", async () => {
    await mode("marginMode=REGULAR_MARGIN");
    expect(await preflight("bybit", by, o(), lim(80))).toEqual(NO); expect(await preflight("bybit", by, o({ side: "short" }), lim(80))).toEqual(NO);
  });
  it("cruzada: compra perde no máximo o valor da posição; venda, o patrimônio", async () => {
    await mode("marginMode=REGULAR_MARGIN"); const a = await preflight("bybit", by, o(), lim(5000)), b = await preflight("bybit", by, o({ side: "short" }), lim(5000));
    expect(a.ok && Math.round(a.plan.estLoss)).toBe(641); expect(b.ok && Math.round(b.plan.estLoss)).toBe(1001);
  });
  it("cruzada com stop: vale a perda no stop, como antes", async () => {
    await mode("marginMode=REGULAR_MARGIN"); const r = await preflight("bybit", by, o({ stopLoss: 63000 }), lim(80)); expect(r.ok && Math.round(r.plan.estLoss)).toBe(11);
  });
  it("condicional (sempre sem stop) segue a mesma regra", async () => {
    await mode("marginMode=REGULAR_MARGIN"); expect(await preflight("bybit", by, o({ type: "conditional", price: 65000 }), lim(80))).toEqual(NO);
  });
  it("se a corretora não informar o modo, trata como cruzada", async () => {
    await mode("marginMode=ISOLATED_MARGIN&info=fail"); expect(await preflight("bybit", by, o(), lim(80))).toEqual(NO); await mode("info=ok");
  });
  it("Binance: o modo é por contrato", async () => {
    await mode("bnMargin=isolated"); expect((await preflight("binance", bn, o(), lim(80))).ok).toBe(true);
    await mode("bnMargin=cross"); expect(await preflight("binance", bn, o(), lim(80))).toEqual(NO);
  });
});
