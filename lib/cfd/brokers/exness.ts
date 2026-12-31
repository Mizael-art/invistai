import type { MarketId } from "../markets";
import type { Broker, Num, NumKey } from "../types";
const TEC = "https://www.exness.com/indices/us-tech-100/", HELP = "https://get.exness.help/hc/en-us/articles/17854383867548-Indices", STD = "https://get.exness.help/hc/en-us/articles/17537782738460-Standard-account";
/** Exness, CFD USTEC na conta Standard. Não é o USTEC_x100, que vale 100 vezes mais por lote. */
const NAS: Broker = {
  id: "exness", market: "NAS100", name: "Exness", symbol: "USTEC", kind: "cfd", account: "Standard", unit: "lote", units: "lotes", currency: "USD", checkedAt: "2026-12-31",
  n: {
    pointValue: { v: 1, trust: "confirmed", src: TEC, note: "Calculadora oficial: 1 lote = US$ 0,10 por pip de 0,1 ponto" },
    tick: { v: 0.01, trust: "estimated", note: "Preço mostrado com 2 casas na página oficial" },
    minQty: { v: 0.05, trust: "confirmed", src: HELP, note: "Também é o valor inicial da calculadora oficial" }, stepQty: { v: 0.01, trust: "pending", note: "Incremento não informado. Confirme na plataforma" }, maxQty: { v: 200, trust: "confirmed", src: HELP, note: "Menor limite citado (noite, MT5)" },
    commission: { v: 0, trust: "confirmed", src: TEC }, exchangeFee: { v: 0, trust: "confirmed", note: "CFD não paga taxa de bolsa" }, clearingFee: { v: 0, trust: "confirmed" },
    spread: { v: 0.9, trust: "variable", src: TEC, note: "9 pips, média do pregão anterior a 31/12/2026" },
    marginDay: { v: null, trust: "confirmed", note: "Não se aplica: a margem é em %" }, marginNight: { v: null, trust: "confirmed", note: "Não se aplica" },
    marginPct: { v: 0.5, trust: "confirmed", src: TEC, note: "Calculadora oficial em 1:200. A página também cita 1:400, e a exigência sobe em notícias e perto do fechamento" },
    stopOutPct: { v: 0, trust: "confirmed", src: STD, note: "Conta Standard: fecha só com o patrimônio zerado" },
    liquidationFee: { v: 0, trust: "estimated", note: "Nenhuma taxa encontrada" },
    swapLong: { v: 6.283, trust: "variable", src: TEC, note: "62,83 pips por noite por lote. A página diz que há opção sem swap; aqui contamos o pior caso" }, swapShort: { v: 0, trust: "variable", src: TEC },
  },
  facts: [
    { t: "A Exness não lista o Brasil entre os países recusados no rodapé do site, mas a lista termina em “e outros”. Falta saber qual empresa assina o contrato.", trust: "pending", src: TEC },
    { t: "Sites especializados citam o Ato Declaratório CVM 19.485, de 2022, contra empresas do grupo. Confira no site da CVM.", trust: "pending", src: "https://www.corretoraforex.com/radar-cvm/" },
    { t: "Depósito mínimo: não confirmado.", trust: "pending" },
  ],
};
const mk = (market: MarketId, symbol: string, n: Partial<Record<NumKey, Num>>): Broker => ({ ...NAS, market, symbol, n: { ...NAS.n, ...n } }), XAU = "https://www.exness.com/commodities/xauusd/", EUR = "https://www.exness.com/forex/eurusd/", V = (v: number, src: string, note?: string): Num => ({ v, trust: "variable", src, note }), C = (v: number, src: string, note?: string): Num => ({ v, trust: "confirmed", src, note }), P = (v: number | null, note: string): Num => ({ v, trust: "pending", note }), Z = (src: string): Partial<Record<NumKey, Num>> => ({ minQty: C(0.01, src, "Valor inicial da calculadora oficial"), maxQty: P(null, "Não confirmado"), commission: C(0, src), marginPct: C(0.5, src, "Calculadora oficial em 1:200. A exigência sobe em notícias") });
export const exness: Record<MarketId, Broker> = { NAS100: NAS,
  XAUUSD: mk("XAUUSD", "XAUUSD", { ...Z(XAU), pointValue: C(100, XAU, "1 lote = 100 onças"), spread: V(0.2, XAU, "Calculadora oficial em 31/12/2026"), swapLong: V(20, XAU, "Há opção sem swap; aqui contamos o pior caso"), swapShort: V(0, XAU) }),
  EURUSD: mk("EURUSD", "EURUSD", { ...Z(EUR), pointValue: C(100000, EUR, "1 lote = 100.000 euros: US$ 10 por pip"), tick: { v: 0.00001, trust: "estimated" }, spread: V(0.00006, EUR, "0,6 pip em 31/12/2026"), swapLong: V(1.8, EUR, "0,18 pip por noite. Há opção sem swap"), swapShort: V(0, EUR) }),
  US500: mk("US500", "US500", { pointValue: { v: 1, trust: "estimated", note: "Supomos igual ao USTEC. Confirme na plataforma" }, minQty: P(0.05, "Supomos igual ao USTEC"), maxQty: P(null, "Não confirmado"), commission: { v: 0, trust: "estimated", note: "Conta Standard não cobra nos outros índices" }, spread: P(null, "Spread do S&P não confirmado"), marginPct: { v: 0.5, trust: "estimated", note: "Supomos igual ao USTEC" }, swapLong: P(null, "Não confirmado"), swapShort: P(null, "Não confirmado") }),
};
