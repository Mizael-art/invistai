/** Dados públicos de FUTUROS da Bybit (v5). Usado no servidor (proxy) e no navegador (fallback direto).
 *  Nada aqui inventa valores: campos ausentes viram null e a interface mostra "—". */
export type Category = "linear" | "inverse";
export interface Instrument {
  symbol: string; base: string; quote: string; settle: string; category: Category; contractType: string; status: string;
  tickSize: number; qtyStep: number; minQty: number; maxQty: number | null; minNotional: number | null;
  minLeverage: number; maxLeverage: number; priceScale: number; launchTime: number | null;
  /** Contrato de ação, índice, metal ou energia (TradFi), e não de cripto. */
  tradfi: boolean;
}
export interface Ticker {
  symbol: string; last: number | null; mark: number | null; index: number | null; change24hPct: number | null;
  high24h: number | null; low24h: number | null; volume24h: number | null; turnover24h: number | null;
  fundingRate: number | null; nextFundingTime: number | null; openInterestValue: number | null; bid1: number | null; ask1: number | null;
}
export interface Candle { t: number; o: number; h: number; l: number; c: number; v: number }
export interface BookLevel { p: number; q: number }
export interface Book { symbol: string; bids: BookLevel[]; asks: BookLevel[]; ts: number; u: number }
export const INTERVALS = [
  { key: "1", label: "1m", ms: 60e3 }, { key: "5", label: "5m", ms: 300e3 }, { key: "15", label: "15m", ms: 900e3 },
  { key: "60", label: "1h", ms: 3600e3 }, { key: "240", label: "4h", ms: 14400e3 }, { key: "D", label: "1D", ms: 864e5 },
] as const;
export type IntervalKey = (typeof INTERVALS)[number]["key"];
export const isInterval = (x: string): x is IntervalKey => INTERVALS.some((i) => i.key === x);
export const SYMBOL_RE = /^[A-Z0-9]{2,30}$/;

const n = (x: unknown): number | null => { const v = typeof x === "number" ? x : typeof x === "string" && x !== "" ? Number(x) : NaN; return Number.isFinite(v) ? v : null; };
type Res = { retCode?: number; retMsg?: string; result?: { list?: unknown[]; nextPageCursor?: string; [k: string]: unknown } };
async function get(base: string, path: string, params: Record<string, string>, init?: RequestInit): Promise<Res["result"]> {
  const r = await fetch(`${base.replace(/\/$/, "")}${path}?${new URLSearchParams(params)}`, { ...init, signal: AbortSignal.timeout(10_000) });
  if (!r.ok) throw new Error(`http_${r.status}`);
  const j = (await r.json()) as Res; if (j.retCode !== 0) throw new Error(`bybit_${j.retCode}`); return j.result ?? {};
}
/** A corretora marca a região do ativo nos contratos TradFi (`marketRegion`). Metais e energia podem vir sem a marca, por isso a lista de nomes também vale. */
const TRADFI = new Set("XAU XAG XPT XPD XCU CL BZ NG WTI BRENT SPX SPY QQQ NDX NAS100 US500 US30 DIA IWM SOXL SOXS SOXX TQQQ SQQQ EWY KORU MSTR MU NVDA SKHYNIX SKHY SAMSUNG HYUNDAI SNDK SNXX SPCX TSLA AAPL AMZN GOOGL GOOG META MSFT COIN HOOD CRCL INTC AMD PLTR TSM AVGO ORCL ASML ARM SMCI NFLX BABA RKLB CRWV IREN MARA RIOT GME AMC DELL WDC STX LITE COHR".split(" "));
export const isTradfi = (x: Record<string, unknown>) => !!x.marketRegion || /stock|equit|index|etf|commod|metal|energy|forex|tradfi/i.test(String(x.symbolType ?? "")) || TRADFI.has(String(x.baseCoin ?? "").toUpperCase());
export function parseInstrument(x: Record<string, unknown>, category: Category): Instrument {
  const lot = (x.lotSizeFilter ?? {}) as Record<string, unknown>, pf = (x.priceFilter ?? {}) as Record<string, unknown>, lf = (x.leverageFilter ?? {}) as Record<string, unknown>;
  return { symbol: String(x.symbol), base: String(x.baseCoin ?? ""), quote: String(x.quoteCoin ?? ""), settle: String(x.settleCoin ?? ""), category, contractType: String(x.contractType ?? ""),
    status: String(x.status ?? ""), tickSize: n(pf.tickSize) ?? 0, qtyStep: n(lot.qtyStep) ?? 0, minQty: n(lot.minOrderQty) ?? 0, maxQty: n(lot.maxOrderQty),
    minNotional: n(lot.minNotionalValue), minLeverage: n(lf.minLeverage) ?? 1, maxLeverage: n(lf.maxLeverage) ?? 1, priceScale: n(x.priceScale) ?? 2, launchTime: n(x.launchTime), tradfi: isTradfi(x) };
}
/** Todos os contratos perpétuos/futuros da categoria (paginado). Só status Trading entra como negociável; os demais vêm marcados. */
export async function fetchInstruments(base: string, category: Category, init?: RequestInit): Promise<Instrument[]> {
  const out: Instrument[] = []; let cursor = "";
  for (let page = 0; page < 10; page++) {
    const r = await get(base, "/v5/market/instruments-info", { category, limit: "1000", ...(cursor ? { cursor } : {}) }, init);
    for (const x of (r?.list ?? []) as Record<string, unknown>[]) out.push(parseInstrument(x, category));
    cursor = String(r?.nextPageCursor ?? ""); if (!cursor) break;
  }
  return out;
}
export function parseTicker(x: Record<string, unknown>): Ticker {
  const pct = n(x.price24hPcnt);
  return { symbol: String(x.symbol), last: n(x.lastPrice), mark: n(x.markPrice), index: n(x.indexPrice), change24hPct: pct === null ? null : pct * 100, high24h: n(x.highPrice24h), low24h: n(x.lowPrice24h),
    volume24h: n(x.volume24h), turnover24h: n(x.turnover24h), fundingRate: n(x.fundingRate), nextFundingTime: n(x.nextFundingTime), openInterestValue: n(x.openInterestValue), bid1: n(x.bid1Price), ask1: n(x.ask1Price) };
}
export async function fetchTickers(base: string, category: Category, init?: RequestInit): Promise<Ticker[]> {
  const r = await get(base, "/v5/market/tickers", { category }, init); return ((r?.list ?? []) as Record<string, unknown>[]).map(parseTicker);
}
/** Velas do mais antigo para o mais novo. `end` (ms) busca o histórico anterior. */
export async function fetchKlines(base: string, category: Category, symbol: string, interval: IntervalKey, limit = 500, end?: number, init?: RequestInit): Promise<Candle[]> {
  const r = await get(base, "/v5/market/kline", { category, symbol, interval, limit: String(Math.min(1000, Math.max(10, limit))), ...(end ? { end: String(end) } : {}) }, init);
  return ((r?.list ?? []) as string[][]).map((k) => ({ t: Number(k[0]), o: Number(k[1]), h: Number(k[2]), l: Number(k[3]), c: Number(k[4]), v: Number(k[5]) }))
    .filter((c) => [c.t, c.o, c.h, c.l, c.c].every(Number.isFinite)).sort((a, b) => a.t - b.t);
}
export async function fetchBook(base: string, category: Category, symbol: string, limit = 50, init?: RequestInit): Promise<Book> {
  const r = (await get(base, "/v5/market/orderbook", { category, symbol, limit: String(limit) }, init)) as Record<string, unknown>;
  const lv = (a: unknown) => ((a ?? []) as string[][]).map(([p, q]) => ({ p: Number(p), q: Number(q) }));
  return { symbol, bids: lv(r.b), asks: lv(r.a), ts: Number(r.ts ?? Date.now()), u: Number(r.u ?? 0) };
}

/** Livro local a partir do stream (snapshot + deltas). Quantidade 0 remove o nível. */
export function applyBook(book: Map<number, number>, levels: [string, string][]) {
  for (const [p, q] of levels) { const pp = Number(p), qq = Number(q); if (!Number.isFinite(pp)) continue; if (qq === 0) book.delete(pp); else book.set(pp, qq); }
}
/** Agrega níveis numa precisão maior (ex.: 0,1 → 1). Venda arredonda para cima, compra para baixo, como nas corretoras. */
export function aggregate(levels: BookLevel[], step: number, side: "bid" | "ask"): BookLevel[] {
  if (!(step > 0)) return levels; const m = new Map<number, number>();
  for (const l of levels) { const k = Number(((side === "bid" ? Math.floor(l.p / step + 1e-6) : Math.ceil(l.p / step - 1e-6)) * step).toFixed(10)); m.set(k, (m.get(k) ?? 0) + l.q); }
  return [...m.entries()].map(([p, q]) => ({ p, q })).sort((a, b) => (side === "bid" ? b.p - a.p : a.p - b.p));
}
export function ema(values: number[], len: number): (number | null)[] {
  const k = 2 / (len + 1); let e: number | null = null; let sum = 0;
  return values.map((v, i) => { if (i < len - 1) { sum += v; return null; } if (e === null) { e = (sum + v) / len; return e; } e = v * k + e * (1 - k); return e; });
}
export const decimals = (step: number) => { if (!(step > 0)) return 2; const s = step.toString(); const m = s.match(/e-(\d+)$/); return m ? +m[1] : (s.split(".")[1] ?? "").length; };
export const fmtPrice = (v: number | null | undefined, tick: number) => (v === null || v === undefined || !Number.isFinite(v) ? "—" : v.toLocaleString("pt-BR", { minimumFractionDigits: decimals(tick), maximumFractionDigits: decimals(tick) }));
export const fmtCompact = (v: number | null | undefined) => (v === null || v === undefined || !Number.isFinite(v) ? "—" : Intl.NumberFormat("pt-BR", { notation: "compact", maximumFractionDigits: 2 }).format(v));
