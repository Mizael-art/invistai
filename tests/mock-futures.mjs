// Mercado público de futuros (formato Bybit v5) para os testes do terminal. Velas determinísticas.
import http from "node:http";
let T0 = Date.UTC(2026, 11, 20, 12, 0, 0); let hits = { kline: 0, book: 0, tickers: 0, inst: 0 };
const BASE = { BTCUSDT: 64000, ETHUSDT: 3200, SOLUSDT: 150, PEPEUSDT: 0.0000123 };
const ms = { 1: 60e3, 5: 300e3, 15: 900e3, 60: 3600e3, 240: 14400e3, D: 864e5 };
const OVR = {}; const WALK = {}; const SPIKE = {}; const wc = {};
const price = (s, i) => { if (WALK[s]) return BASE[s]; if (OVR[s] && i === 1000) return OVR[s]; const b = BASE[s] ?? 1; return b * (1 + 0.02 * Math.sin(i / 17) + 0.01 * Math.sin(i / 5.3)); };
// mercado realista e determinístico (só quando ligado por /__walk?s=…&seed=…): tendências, recuos, pavios e desequilíbrios
const walk = (s, iv) => { const k = `${s}:${iv}:${WALK[s]}`; if (wc[k]) return wc[k]; let x = (WALK[s] * 7919 + String(iv).length * 104729 + Number(ms[iv] / 60e3)) >>> 0; const rnd = () => ((x = (Math.imul(x, 1664525) + 1013904223) >>> 0) / 2 ** 32); const g = () => (rnd() + rnd() + rnd() - 1.5) * 1.2;
  const b = BASE[s], out = []; let p = b, dr = 0; for (let i = 0; i < 1000; i++) { if (i % 24 === 0) dr = g() * .35; const o = p, big = rnd() < .07 ? 2.6 : 1, c = o * (1 + (g() + dr) * .0022 * big); out.push([o, Math.max(o, c) * (1 + rnd() * .0012), Math.min(o, c) * (1 - rnd() * .0012), c]); p = c; } const f = b / p; return (wc[k] = out.map((v) => v.map((y) => y * f))); };
const send = (res, j) => { res.writeHead(200, { "content-type": "application/json" }); res.end(JSON.stringify({ retCode: 0, retMsg: "OK", result: j })); };
http.createServer((req, res) => {
  const u = new URL(req.url, "http://x"); const p = u.pathname.replace(/^\/fut/, "");
  if (p === "/__hits") { res.end(JSON.stringify(hits)); return; }
  if (p === "/__walk") { const s = u.searchParams.get("s"); if (u.searchParams.get("seed")) WALK[s] = +u.searchParams.get("seed"); else delete WALK[s]; res.end("{}"); return; }
  if (p === "/__now") { T0 = +u.searchParams.get("t"); res.end("{}"); return; }
  if (p === "/__spike") { const q = u.searchParams; if (q.get("h")) SPIKE[q.get("s")] = [+q.get("h"), +q.get("l")]; else delete SPIKE[q.get("s")]; res.end("{}"); return; }
  if (p === "/__price") { const s = u.searchParams.get("s"); if (u.searchParams.get("p")) OVR[s] = +u.searchParams.get("p"); else delete OVR[s]; res.end("{}"); return; }
  if (p === "/v5/market/instruments-info") { hits.inst++; return send(res, { category: "linear", nextPageCursor: "", list: [
    ...Object.keys(BASE).map((s, k) => ({ symbol: s, contractType: "LinearPerpetual", status: "Trading", baseCoin: s.replace("USDT", ""), quoteCoin: "USDT", settleCoin: "USDT", launchTime: String(k === 3 ? Date.now() - 5 * 864e5 : T0 - 400 * 864e5), priceScale: "2",
      lotSizeFilter: { qtyStep: s === "PEPEUSDT" ? "100" : "0.001", minOrderQty: s === "PEPEUSDT" ? "100" : "0.001", maxOrderQty: "1000", minNotionalValue: "5" }, priceFilter: { tickSize: s === "PEPEUSDT" ? "0.0000001" : s === "BTCUSDT" ? "0.1" : "0.01" }, leverageFilter: { minLeverage: "1", maxLeverage: s === "BTCUSDT" ? "100" : "50" } })),
    { symbol: "OLDUSDT", contractType: "LinearPerpetual", status: "Closed", baseCoin: "OLD", quoteCoin: "USDT", settleCoin: "USDT", lotSizeFilter: {}, priceFilter: {}, leverageFilter: {} },
    { symbol: "BTCUSDC", contractType: "LinearPerpetual", status: "Trading", baseCoin: "BTC", quoteCoin: "USDC", settleCoin: "USDC", lotSizeFilter: {}, priceFilter: {}, leverageFilter: {} }] }); }
  if (p === "/v5/market/tickers") { hits.tickers++; return send(res, { category: "linear", list: Object.keys(BASE).map((s, k) => { const pr = price(s, 1000); return { symbol: s, lastPrice: String(pr), markPrice: String(pr * 1.0001), indexPrice: String(pr * 0.9999),
    price24hPcnt: String([0.0123, -0.034, 0.081, 0.5][k]), highPrice24h: String(pr * 1.03), lowPrice24h: String(pr * 0.97), turnover24h: String([9e9, 4e9, 1e9, 2e8][k]), volume24h: "1000", fundingRate: "0.0001", nextFundingTime: String(Date.now() + 3 * 3600e3), openInterestValue: "5e9", bid1Price: String(pr * 0.9999), ask1Price: String(pr * 1.0001) }; }) }); }
  if (p === "/v5/market/kline") { hits.kline++; const s = u.searchParams.get("symbol"), iv = u.searchParams.get("interval"), lim = +u.searchParams.get("limit"), end = +(u.searchParams.get("end") ?? 0) || T0;
    if (!BASE[s]) return send(res, { list: [] }); const step = ms[iv]; const last = Math.floor(end / step) * step; const list = [];
    if (WALK[s]) { const w = walk(s, iv), off = Math.round((Math.floor(T0 / step) * step - last) / step); for (let k = 0; k < lim; k++) { const c = w[w.length - 1 - k - off]; if (!c) break; if (k === 0 && iv === "5" && SPIKE[s]) { list.push([String(last), String(c[0]), String(SPIKE[s][0]), String(SPIKE[s][1]), String(c[3]), "100", "0"]); continue; } list.push([String(last - k * step), ...c.map((v) => v.toFixed(4)), String(100 + ((k * 31) % 80)), "0"]); } return send(res, { symbol: s, category: "linear", list }); }
    for (let k = 0; k < lim; k++) { const t = last - k * step; const i = Math.floor(t / step) % 100000; if (t < T0 - 3000 * step) break; const o = price(s, i - 1), c = price(s, i); list.push([String(t), String(o), String(Math.max(o, c) * 1.002), String(Math.min(o, c) * 0.998), String(c), String(100 + (i % 37)), "0"]); }
    return send(res, { symbol: s, category: "linear", list }); }
  if (p === "/v5/market/orderbook") { hits.book++; const s = u.searchParams.get("symbol"); const pr = price(s, 1000); const tk = s === "BTCUSDT" ? 0.1 : 0.01;
    return send(res, { s, ts: Date.now(), u: 1, b: Array.from({ length: 50 }, (_, k) => [String((Math.floor(pr / tk) - k) * tk), String(1 + k * 0.1)]), a: Array.from({ length: 50 }, (_, k) => [String((Math.floor(pr / tk) + 1 + k) * tk), String(1 + k * 0.05)]) }); }
  res.writeHead(404); res.end("{}");
}).listen(4031);
