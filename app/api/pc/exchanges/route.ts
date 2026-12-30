import { NextResponse } from "next/server";
import { tickers } from "@/lib/futures/server";
export const runtime = "nodejs";
interface Px { last: number; bid: number | null; ask: number | null; vol: number | null; fund: number | null }
const n = (x: unknown) => { const v = Number(x); return x !== null && x !== undefined && x !== "" && Number.isFinite(v) ? v : null; }, j = async (u: string) => { const r = await fetch(u, { cache: "no-store", signal: AbortSignal.timeout(8000) }); if (!r.ok) throw new Error(String(r.status)); return r.json() as Promise<unknown>; };
let kept: { at: number; v: object } | null = null;
/** Preço do mesmo perpétuo em três corretoras, com dados públicos de cada uma. Quem não responder aparece como fora do ar, nunca com valor inventado. */
export async function GET() {
  if (kept && Date.now() - kept.at < 8000) return NextResponse.json(kept.v);
  const by = await Promise.allSettled([tickers("linear"), Promise.all([j("https://fapi.binance.com/fapi/v1/ticker/bookTicker"), j("https://fapi.binance.com/fapi/v1/ticker/24hr"), j("https://fapi.binance.com/fapi/v1/premiumIndex")]), j("https://www.okx.com/api/v5/market/tickers?instType=SWAP")]);
  const ex: Record<string, Record<string, Px>> = {}, down: string[] = [];
  if (by[0].status === "fulfilled") ex.Bybit = Object.fromEntries(by[0].value.filter((t) => t.last && t.symbol.endsWith("USDT")).map((t) => [t.symbol, { last: t.last!, bid: t.bid1, ask: t.ask1, vol: t.turnover24h, fund: t.fundingRate }])); else down.push("Bybit");
  if (by[1].status === "fulfilled") { const [bk, dy, pm] = by[1].value as Record<string, string>[][], B = new Map(bk.map((x) => [x.symbol, x])), P = new Map(pm.map((x) => [x.symbol, x])); ex.Binance = Object.fromEntries(dy.flatMap((x) => { const l = n(x.lastPrice); return l && x.symbol.endsWith("USDT") && Date.now() - Number(x.closeTime) < 36e5 ? [[x.symbol, { last: l, bid: n(B.get(x.symbol)?.bidPrice), ask: n(B.get(x.symbol)?.askPrice), vol: n(x.quoteVolume), fund: n(P.get(x.symbol)?.lastFundingRate) }]] : []; })); } else down.push("Binance");
  if (by[2].status === "fulfilled") ex.OKX = Object.fromEntries(((by[2].value as { data?: Record<string, string>[] }).data ?? []).flatMap((x) => { const l = n(x.last), m = /^([A-Z0-9]+)-USDT-SWAP$/.exec(x.instId ?? ""); return l && m ? [[`${m[1]}USDT`, { last: l, bid: n(x.bidPx), ask: n(x.askPx), vol: (n(x.volCcy24h) ?? 0) * l || null, fund: null }]] : []; })); else down.push("OKX");
  const rows = Object.keys(ex.Bybit ?? ex.Binance ?? {}).flatMap((s) => { const px = Object.fromEntries(Object.entries(ex).flatMap(([k, v]) => (v[s] ? [[k, v[s]]] : []))); return Object.keys(px).length > 1 ? [{ s, px }] : []; }).sort((a, b) => Math.max(...Object.values(b.px).map((x) => x.vol ?? 0)) - Math.max(...Object.values(a.px).map((x) => x.vol ?? 0))).slice(0, 250);
  const v = { rows, down, at: Date.now() }; if (rows.length) kept = { at: Date.now(), v }; return NextResponse.json(v, { headers: { "cache-control": "no-store" } });
}
