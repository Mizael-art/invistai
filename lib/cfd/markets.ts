/** Mercados da aba CFD/Forex. O preço vem da Bybit; índices usam o fundo que os acompanha, levado para a escala do índice. */
export const MARKET_IDS = ["NAS100", "XAUUSD", "EURUSD", "US500"] as const;
export type MarketId = (typeof MARKET_IDS)[number];
export interface Market { id: MarketId; name: string; full: string; badge: string; color: string; /** símbolo na Bybit e fator até o preço mostrado */ src: string; mul: number; dp: number; /** tamanho de um ponto (ou pip) no preço e como se chama */ u: number; un: [string, string]; /** slippage estimado por lado, no preço */ slip: number; /** stop e alvo iniciais, em pontos */ sl: number; tp: number; ref: string }
export const MARKETS: Record<MarketId, Market> = {
  NAS100: { id: "NAS100", name: "Nasdaq", full: "NASDAQ 100", badge: "100", color: "#0891B2", src: "QQQUSDT", mul: 41.1, dp: 2, u: 1, un: ["ponto", "pontos"], slip: 0.25, sl: 20, tp: 40, ref: "QQQ da Bybit levado para a escala do índice" },
  XAUUSD: { id: "XAUUSD", name: "Ouro", full: "XAUUSD", badge: "Au", color: "#B7791F", src: "XAUUSDT", mul: 1, dp: 2, u: 1, un: ["dólar", "dólares"], slip: 0.05, sl: 5, tp: 10, ref: "contrato de ouro da Bybit" },
  EURUSD: { id: "EURUSD", name: "Euro", full: "EURUSD", badge: "€", color: "#3B5BDB", src: "EURUSDUSDT", mul: 1, dp: 5, u: 0.0001, un: ["pip", "pips"], slip: 0.00002, sl: 10, tp: 20, ref: "contrato de EURUSD da Bybit" },
  US500: { id: "US500", name: "S&P 500", full: "S&P 500", badge: "500", color: "#C92A2A", src: "SPYUSDT", mul: 10.02, dp: 2, u: 1, un: ["ponto", "pontos"], slip: 0.1, sl: 8, tp: 16, ref: "SPY da Bybit levado para a escala do índice" },
};
export const isMarket = (x: unknown): x is MarketId => typeof x === "string" && (MARKET_IDS as readonly string[]).includes(x);
const ALIAS: Record<string, MarketId> = Object.fromEntries((Object.entries({ NAS100: "NASDAQ NASDAQ100 NAS100 US100 USTEC NDX NDX100 NQ NQ1 MNQ NNQ QQQ QQQUSDT USTECH100", XAUUSD: "XAUUSD XAU XAUUSDT GOLD OURO GC 1OZ", EURUSD: "EURUSD EURUSDUSDT M6E", US500: "US500 SPX500 SP500 SANDP500 SP ES ES1 MES NES SPY SPYUSDT" }) as [MarketId, string][]).flatMap(([m, l]) => l.split(" ").map((a) => [a, m])));
/** Reconhece o mercado pelo jeito que a pessoa escreve: "nasdaq", "ouro", "EUR/USD", "S&P 500". SPX fica de fora: também é uma moeda. */
export const marketOf = (input: string): MarketId | null => ALIAS[input.toUpperCase().normalize("NFD").replace(/&/g, "AND").replace(/[^A-Z0-9]/g, "").replace(/^SANDP$/, "SP500")] ?? null;
