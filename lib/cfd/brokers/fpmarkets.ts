import type { MarketId } from "../markets";
import type { Broker, Num, NumKey } from "../types";
const SWAP = "https://www.fpmarkets.com/en-br/swap-rates/", FXS = "https://www.fpmarkets.com/en-br/forex-spreads/", MET = "https://www.fpmarkets.com/en-br/metals/", IDX = "https://www.fpmarkets.com/en-br/indices/";
/** FP Markets, CFD US100 na conta Standard. */
const NAS: Broker = {
  id: "fpmarkets", market: "NAS100", name: "FP Markets", symbol: "US100", kind: "cfd", account: "Standard", unit: "lote", units: "lotes", currency: "USD", checkedAt: "2026-12-31",
  n: {
    pointValue: { v: 1, trust: "confirmed", src: IDX, note: "US$ 1 por ponto nos índices à vista" },
    tick: { v: 0.01, trust: "estimated", note: "Casas decimais do preço não confirmadas" },
    minQty: { v: 0.01, trust: "pending", note: "Valor citado por análise de terceiros. Confirme no MetaTrader" }, stepQty: { v: 0.01, trust: "pending", note: "Provisório. Confirme no MetaTrader" }, maxQty: { v: null, trust: "pending" },
    commission: { v: 0, trust: "confirmed", src: IDX, note: "Índices à vista sem comissão; o custo está no spread" },
    exchangeFee: { v: 0, trust: "confirmed", note: "CFD não paga taxa de bolsa" }, clearingFee: { v: 0, trust: "confirmed" },
    spread: { v: 0.66, trust: "variable", src: IDX, note: "Média publicada da conta Standard. Não é garantido" },
    marginDay: { v: null, trust: "confirmed", note: "Não se aplica: a margem é em %" }, marginNight: { v: null, trust: "confirmed", note: "Não se aplica" },
    marginPct: { v: 1, trust: "estimated", src: IDX, note: "A página diz “a partir de 1%”. O valor do US100 para o Brasil precisa ser confirmado" },
    stopOutPct: { v: 20, trust: "confirmed", src: IDX, note: "Fecha quando o patrimônio cai a 20% da margem" },
    liquidationFee: { v: 0, trust: "estimated", note: "Nenhuma taxa encontrada" },
    swapLong: { v: 4.4, trust: "variable", src: SWAP, note: "Tabela para o Brasil. Na noite do swap triplo cobra três" }, swapShort: { v: -2.04, trust: "variable", src: SWAP, note: "Negativo = você recebe" },
  },
  facts: [
    { t: "Tem página para o Brasil, mas ela não diz qual empresa assina o contrato. Pergunte ao suporte antes de depositar.", trust: "pending", src: IDX },
    { t: "Depósito mínimo para a conta Standard: não confirmado.", trust: "pending" },
  ],
};
const mk = (market: MarketId, symbol: string, n: Partial<Record<NumKey, Num>>): Broker => ({ ...NAS, market, symbol, n: { ...NAS.n, ...n } }), V = (v: number, src: string, note?: string): Num => ({ v, trust: "variable", src, note }), C = (v: number, src: string, note?: string): Num => ({ v, trust: "confirmed", src, note });
export const fpmarkets: Record<MarketId, Broker> = { NAS100: NAS,
  XAUUSD: mk("XAUUSD", "XAUUSD", { pointValue: C(100, MET, "1 lote = 100 onças"), commission: C(0, FXS, "Conta Standard sem comissão"), spread: V(0.22, MET, "Média publicada da conta Standard"), marginPct: { v: 0.2, trust: "estimated", src: MET, note: "Exemplo da página, com alavancagem 1:500. A sua conta pode exigir mais" }, swapLong: V(54.02, SWAP, "Por lote e por noite"), swapShort: V(-32.3, SWAP, "Negativo = você recebe") }),
  EURUSD: mk("EURUSD", "EURUSD", { pointValue: C(100000, FXS, "1 lote = 100.000 euros: US$ 10 por pip"), tick: { v: 0.00001, trust: "estimated" }, commission: C(0, FXS, "Conta Standard sem comissão"), spread: V(0.000129, FXS, "1,29 pip, média publicada da conta Standard"), marginPct: { v: 0.2, trust: "estimated", src: FXS, note: "Alavancagem máxima de 1:500. A sua conta pode exigir mais" }, swapLong: V(6.21, SWAP, "Por lote e por noite"), swapShort: V(-1.15, SWAP, "Negativo = você recebe") }),
  US500: mk("US500", "US500", { spread: V(0.25, IDX, "Média publicada da conta Standard"), swapLong: V(1.17, SWAP), swapShort: V(-0.54, SWAP, "Negativo = você recebe") }),
};
