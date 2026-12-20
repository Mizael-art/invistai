/** Configuração do bot SIMULADO. Parâmetros vêm da pesquisa walk-forward (scripts/research.ts, docs/BOT_PESQUISA.md).
 *  Conta "principal": só estratégias que passaram na validação fora da amostra. Conta "lab_day": day trade REPROVADO no backtest,
 *  rodando só para coletar dados reais à frente — não é para conta real. */
export const BOT_SYMBOLS = ["BTCUSDT", "ETHUSDT", "SOLUSDT", "XRPUSDT", "BNBUSDT", "DOGEUSDT", "LINKUSDT", "AVAXUSDT", "SUIUSDT", "NEARUSDT", "VIRTUALUSDT", "ASTERUSDT"];
export interface AccountCfg { id: string; name: string; description: string; validated: boolean; startEquity: number; strategies: { id: string; params: Record<string, number> }[] }
export const ACCOUNTS: AccountCfg[] = [
  { id: "principal", name: "Bot swing (validado)", validated: true, startEquity: 1000,
    description: "Rompimento de canal 4h (Donchian 30 + ADX, stop móvel 3 ATR) e Tartaruga diária (55/20). Aprovadas fora da amostra em 12 criptos.",
    strategies: [{ id: "swing_donchian_4h", params: { n: 30, k: 3, f: 200 } }, { id: "swing_turtle_1d", params: { n: 55, m: 20 } }] },
  { id: "lab_day", name: "Laboratório day trade (não validado)", validated: false, startEquity: 1000,
    description: "Day trade 1h REPROVADO no backtest (perde depois dos custos). Roda só em simulação para medir o desempenho real à frente.",
    strategies: [{ id: "day_donchian", params: { n: 96, k: 3, f: 200 } }, { id: "day_supertrend_mtf", params: { n: 10, m: 3 } }] },
];
/** Regras de risco (iguais no backtest e no bot). */
export const RISK = { riskPct: 0.01, maxLev: 5, maxOpen: 6, maxDrawdownPct: 15, dailyLossPct: 3 };
