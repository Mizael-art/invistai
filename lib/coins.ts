/** Logos de moedas. Os desta lista vêm com o app (public/coins/*.svg: @web3icons MIT, cryptocurrency-icons CC0, simple-icons CC0);
 *  as demais moedas são resolvidas em /api/coins/icons (CoinGecko, conferidas pelo preço). Sem logo conhecido, aparece a inicial. */
export const LOCAL_COINS: ReadonlySet<string> = new Set(("1INCH AAL AAPL AAVE ACH ADA AKT ALGO ALICE AMDSTOCK ANKR APE APEX APT AR ARB ARK ARM ARPA ATOM AUCTION AVA AVAX AVGO AXL AXP AXS BA BABA BAND BAT BCH BEL BILI BLUR BNB BNT BOBA BSV BTC BTT C98 CAKE CELO CETUS CFG CFX CGPT CHR CHZ CKB COIN COMP CORE COTI COW CRO CRV CSCO CVC CYBER DAI DASH DDOG DELL DEXE DIA DOGE DOT DUOL DUSK DYDX EBAY EDU EGLD ENJ ENS ETC ETH ETN EUL F FET FIDA FIL FLOW FLR FLUX FTM GALA GAS GLM GMSTOCK GMX GOOGL GRT HBAR HNT HOOD HYUNDAI ICP ID ILV IMX INTC IOST IOTA IOTX JASMY JST KAS KAVA KNC KO KSM LDO LENOVO LINK LPT LQTY LRC LSK LTC LUNA LUNC MA MANA MASK MATIC MCD MDB MEME META METIS MINA MNT MOG MOVR MSTR MTL NAVER NEAR NEO NET NFLX NKE NMR NOKIA NVDA OGN OKTA ONG ONT OP ORDI PAXG PENDLE PEOPLE PEPE PHA PIXEL PLTR POL POLYX POPCAT PORTAL POWR PUNDIX PYPL PYTH QCOM QNT QTUM RARE RAY RBLX RDDT RLC ROSE RPL RSR RUNE RVN SAMSUNG SAND SEI SHIB SHOP SKL SLP SNOW SNX SOL SONY SPOT SPX SSV STEEM STRK STX SUI SUSHI TAO TEAM THE THETA TIA TLM TOSHI TRB TRX TSLA TWT UBER UMA UNI USDC USDE USDT USTC V VET WAVES WAXP WBTC XAUT XDC XEC XIAOMI XLM XMR XRP XTZ XVG XVS YFI YGG ZEC ZEN ZIL ZM ZRX").split(" "));
const ALIAS: Record<string, string> = { LUNA2: "LUNA", RONIN: "RON", RAYDIUM: "RAY", PUMPFUN: "PUMP", NEIROCTO: "NEIRO", SOLAYER: "LAYER", SKYAI1: "SKYAI", SHIB1000: "SHIB" };

/** "1000PEPEUSDT" → "PEPE", "BTC/USDT" → "BTC", "SHIB1000" → "SHIB". */
export function coinKey(raw: string): string {
  let s = raw.toUpperCase().replace(/[^A-Z0-9]/g, "");
  if (s.length > 5) s = s.replace(/(USDT|USDC|PERP)$/, "") || s;
  s = s.replace(/^10{3,}(?=[A-Z])/, "");
  return ALIAS[s] ?? s;
}
/** Quantas moedas vale um contrato: 1000 em "1000PEPE" e em "SHIB1000". */
export const coinMultiplier = (base: string): number => Number(base.toUpperCase().match(/^(10{3,})(?=[A-Z])/)?.[1] ?? base.match(/[A-Z](10{3,})$/)?.[1] ?? 1);

export interface IconRow { symbol: string; image: string; price: number | null }
/** Casa cada contrato com a moeda de mesmo símbolo E preço compatível (±45%, folga para a lista diária). Símbolos repetidos e ações
 *  com o mesmo código de uma moeda ficam de fora: melhor a inicial do que o logo errado. */
export function matchIcons(contracts: { base: string; price: number | null }[], rows: IconRow[]): Record<string, string> {
  const by = new Map<string, IconRow[]>(); for (const r of rows) { const k = r.symbol.toUpperCase(); by.set(k, [...(by.get(k) ?? []), r]); }
  const out: Record<string, string> = {};
  for (const c of contracts) {
    const k = coinKey(c.base); if (LOCAL_COINS.has(k) || !c.price) continue; const p = c.price / coinMultiplier(c.base);
    const best = (by.get(k) ?? []).filter((r) => r.price && /^https:\/\/[a-z0-9.-]+\.coingecko\.com\//.test(r.image)).map((r) => ({ r, d: Math.abs(Math.log(p / r.price!)) })).sort((a, b) => a.d - b.d)[0];
    if (best && best.d < Math.log(1.45)) out[k] = best.r.image;
  }
  return out;
}
