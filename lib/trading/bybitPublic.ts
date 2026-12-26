import type { InstrumentRules } from "./risk";

/** Dados públicos da Bybit para contratos perpétuos USDT: regras do instrumento (passo de quantidade, mínimo, tick, alavancagem máxima)
 *  e funding atual. Sem credenciais. Se a Bybit não responder (ou bloquear a região do servidor), devolve null e a tela informa. */
const base = () => (process.env.BYBIT_PUBLIC_URL || "https://api.bybit.com").replace(/\/$/, "");
let inst: { at: number; v: Map<string, InstrumentRules> } | null = null;
let tick: { at: number; v: Map<string, { fundingRate: number | null; nextFundingTime: string | null; mark: number | null }> } | null = null;

async function j(path: string): Promise<Record<string, unknown> | null> {
  try {
    const r = await fetch(`${base()}${path}`, { cache: "no-store", signal: AbortSignal.timeout(6000) });
    if (!r.ok) return null; const x = (await r.json()) as { retCode?: number; result?: Record<string, unknown> };
    return x.retCode === 0 && x.result ? x.result : null;
  } catch { return null; }
}
export async function linearInstruments(): Promise<Map<string, InstrumentRules> | null> {
  if (inst && Date.now() - inst.at < 6 * 3600_000) return inst.v;
  const m = new Map<string, InstrumentRules>(); let cursor = "";
  for (let page = 0; page < 4; page++) {
    const r = await j(`/v5/market/instruments-info?category=linear&limit=1000${cursor ? `&cursor=${encodeURIComponent(cursor)}` : ""}`); if (!r) return inst?.v ?? null;
    for (const x of (r.list as Record<string, unknown>[]) ?? []) {
      const lot = (x.lotSizeFilter ?? {}) as Record<string, string>, pf = (x.priceFilter ?? {}) as Record<string, string>, lev = (x.leverageFilter ?? {}) as Record<string, string>;
      if (x.status !== "Trading" || x.quoteCoin !== "USDT") continue;
      m.set(String(x.symbol), { qtyStep: +lot.qtyStep || 0, minQty: +lot.minOrderQty || 0, minNotional: +lot.minNotionalValue || 0, tickSize: +pf.tickSize || 0, maxLeverage: +lev.maxLeverage || null, verified: true });
    }
    cursor = String(r.nextPageCursor ?? ""); if (!cursor) break;
  }
  inst = { at: Date.now(), v: m }; return m;
}
export async function linearTickers() {
  if (tick && Date.now() - tick.at < 60_000) return tick.v;
  const r = await j("/v5/market/tickers?category=linear"); if (!r) return tick?.v ?? null;
  const m = new Map<string, { fundingRate: number | null; nextFundingTime: string | null; mark: number | null }>();
  for (const x of (r.list as Record<string, string>[]) ?? []) m.set(x.symbol, { fundingRate: x.fundingRate ? +x.fundingRate : null, nextFundingTime: +x.nextFundingTime ? new Date(+x.nextFundingTime).toISOString() : null, mark: +x.markPrice || null });
  tick = { at: Date.now(), v: m }; return m;
}
