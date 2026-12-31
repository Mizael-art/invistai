import type { MarketId } from "../markets";
import type { Broker, Num, NumKey } from "../types";
const COM = "https://ninjatrader.com/pricing/commissions/", MAR = "https://ninjatrader.com/pricing/margins/", FEE = "https://ninjatrader.com/pricing/account-fees/", PLAN = "https://vendor-support.ninjatrader.com/s/article/Tradovate-Account-Plans?language=en_US", CME = "https://www.cmegroup.com/markets/equities/nasdaq/e-nano-nasdaq-100/specs", API = "https://support.ninjatrader.com/s/article/Tradovate-API-Access?language=en_US";
/** Tradovate, contrato NNQ (E-nano Nasdaq-100): um décimo do MNQ e um centésimo do NQ. */
const NAS: Broker = {
  id: "tradovate", market: "NAS100", name: "Tradovate", symbol: "NNQ", kind: "future", account: "Plano Free", unit: "contrato", units: "contratos", currency: "USD", checkedAt: "2026-12-31",
  n: {
    pointValue: { v: 0.2, trust: "confirmed", src: CME, note: "US$ 0,20 × índice" },
    tick: { v: 0.5, trust: "confirmed", src: CME, note: "0,50 ponto = US$ 0,10" },
    minQty: { v: 1, trust: "confirmed", src: CME }, stepQty: { v: 1, trust: "confirmed", src: CME }, maxQty: { v: null, trust: "pending", note: "Limite de contratos não encontrado" },
    commission: { v: 0.09, trust: "confirmed", src: COM, note: "Contas abertas desde 07/12/2026. Contas antigas pagam outro valor" },
    exchangeFee: { v: 0.16, trust: "confirmed", src: COM, note: "Bolsa e NFA, tabela de 24/12/2026. Outras corretoras citam US$ 0,35 só de bolsa: confira no primeiro extrato" },
    clearingFee: { v: 0.19, trust: "confirmed", src: COM },
    spread: { v: 1, trust: "estimated", note: "2 ticks, estimativa nossa. O menor possível é 0,5 ponto. Não há média publicada" },
    marginDay: { v: 20, trust: "confirmed", src: MAR, note: "Tabela de 31/08/2026. Pode subir sem aviso" },
    marginNight: { v: 467, trust: "confirmed", src: MAR, note: "Para passar das 17h de Nova York com a posição aberta" },
    marginPct: { v: null, trust: "confirmed", note: "Não se aplica: a margem é fixa por contrato" },
    stopOutPct: { v: 100, trust: "confirmed", src: "https://www.tradovate.com/liquidation-policy/", note: "Sem a margem inteira, a posição pode ser liquidada" },
    liquidationFee: { v: 10, trust: "confirmed", src: FEE, note: "Taxa de liquidação para os E-nano" },
    swapLong: { v: 0, trust: "confirmed", note: "Futuro não paga financiamento diário" }, swapShort: { v: 0, trust: "confirmed" },
  },
  facts: [
    { t: "Mínimo de atividade: US$ 35 se passar 30 dias sem nenhuma operação real.", trust: "confirmed", src: PLAN },
    { t: "Saque por transferência internacional: 30 unidades da moeda (US$ 30). Conversão de moeda: 1%, mínimo de 10 unidades.", trust: "confirmed", src: FEE },
    { t: "Cotação básica da CME é grátis para quem não é profissional, com a conta com saldo.", trust: "confirmed", src: FEE },
    { t: "Operar manualmente não pede API. A API exige conta real com US$ 1.000 e custa US$ 25 por mês.", trust: "confirmed", src: API },
    { t: "Depósito mínimo: não encontramos valor exigido, só o suficiente para a margem.", trust: "pending" },
    { t: "Morador do Brasil: não encontramos a lista oficial de países. Confira no cadastro ou com o suporte.", trust: "pending" },
  ],
};
/** Os outros contratos: muda só o que é do contrato; o resto (regras, taxas de conta) é igual. */
const mk = (market: MarketId, symbol: string, n: Partial<Record<NumKey, Num>>): Broker => ({ ...NAS, market, symbol, n: { ...NAS.n, ...n } }), M = (v: number, note = "Tabela de 31/08/2026. Pode subir sem aviso"): Num => ({ v, trust: "confirmed", src: MAR, note }), F = (v: number, note?: string): Num => ({ v, trust: "confirmed", src: COM, note }), GOLD = "https://www.cmegroup.com/education/lessons/1-ounce-gold-futures-product-overview", EURO = "https://info.tradovate.com/hubfs/Micro_FX_Futures%20Toolkit.pdf";
const LIQ: Num = { v: 25, trust: "confirmed", src: FEE, note: "Primeira violação; da segunda em diante, US$ 50" };
export const tradovate: Record<MarketId, Broker> = { NAS100: NAS,
  XAUUSD: mk("XAUUSD", "1OZ", { pointValue: { v: 1, trust: "confirmed", src: GOLD, note: "1 onça: US$ 1 a cada US$ 1 do ouro" }, tick: { v: 0.25, trust: "confirmed", src: GOLD }, commission: F(0.39), exchangeFee: F(0.51, "Bolsa e NFA, tabela de 24/12/2026"), clearingFee: F(0.19), spread: { v: 0.5, trust: "estimated", note: "2 ticks, estimativa nossa" }, marginDay: M(50), marginNight: M(247.5), liquidationFee: LIQ }),
  EURUSD: mk("EURUSD", "M6E", { pointValue: { v: 12500, trust: "confirmed", src: EURO, note: "12.500 euros: US$ 1,25 por pip" }, tick: { v: 0.0001, trust: "confirmed", src: EURO }, commission: F(0.39), exchangeFee: F(0.25, "Bolsa e NFA, tabela de 24/12/2026"), clearingFee: F(0.19), spread: { v: 0.0001, trust: "estimated", note: "1 tick, estimativa nossa" }, marginDay: M(50), marginNight: M(231), liquidationFee: LIQ }),
  US500: mk("US500", "NES", { pointValue: { v: 0.5, trust: "confirmed", src: "https://lpfutures.com/cme-nano-futures/", note: "US$ 0,50 × índice" }, tick: { v: 0.5, trust: "confirmed", src: "https://lpfutures.com/cme-nano-futures/", note: "US$ 0,25 por tick" }, spread: { v: 0.5, trust: "estimated", note: "1 tick, estimativa nossa" }, marginDay: M(10), marginNight: M(285) }),
};
