import { cryptoProvider } from "@/lib/engine/providers";
import { EngineError, type Timeframe } from "@/lib/engine/types";

/** Períodos do gráfico principal → vela e quantidade (dados públicos da Binance, BTC/USDT etc.). */
export const PERIODS = { "1D": ["15m", 96], "1S": ["1h", 168], "1M": ["4h", 180], "3M": ["1d", 90], "1A": ["1d", 365] } as const satisfies Record<string, readonly [Timeframe, number]>;
export type Period = keyof typeof PERIODS;
export const isPeriod = (p: string): p is Period => p in PERIODS;
/** `noTime`: série sem horário confiável por ponto (ex.: sparkline de 7 dias do CoinGecko) — a dica não mostra horário. */
export interface History { symbol: string; display: string; period: Period; points: [number, number][]; source: string; fetchedAt: string; noTime?: boolean }

/** Série de fechamentos reais (tempo de abertura da vela, preço de fechamento). Nunca completa buracos nem inventa pontos. */
export async function priceHistory(symbol: string, period: Period): Promise<History> {
  const sym = cryptoProvider.resolve(symbol); if (!sym) throw new EngineError("unknown_symbol");
  const [tf, n] = PERIODS[period];
  const s = await cryptoProvider.candles(sym, tf, n);
  return { symbol: sym.symbol, display: sym.display, period, points: s.candles.map((c) => [c.t, c.c]), source: s.source, fetchedAt: s.fetchedAt };
}
