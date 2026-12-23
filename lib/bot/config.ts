/** Configuração do bot SIMULADO. Parâmetros vêm da pesquisa walk-forward (scripts/research.ts e scripts/research-swing.ts, docs/BOT_PESQUISA.md).
 *  Conta "principal": só estratégias que passaram fora da amostra. Laboratórios: candidatas rodando em paralelo para juntar trades reais à frente
 *  e ser PROMOVIDAS automaticamente quando os números confirmarem (ver lib/bot/validate.ts). Nada vai para conta real. */
/** 30 perpétuos líquidos da Bybit: mais moedas = mais sinais por semana = validação mais rápida. */
export const BOT_SYMBOLS = ["BTCUSDT", "ETHUSDT", "SOLUSDT", "XRPUSDT", "BNBUSDT", "DOGEUSDT", "LINKUSDT", "AVAXUSDT", "SUIUSDT", "NEARUSDT", "VIRTUALUSDT", "ASTERUSDT",
  "ADAUSDT", "LTCUSDT", "DOTUSDT", "TRXUSDT", "BCHUSDT", "ATOMUSDT", "APTUSDT", "ARBUSDT", "OPUSDT", "INJUSDT", "TIAUSDT", "SEIUSDT", "WLDUSDT", "FILUSDT", "AAVEUSDT", "UNIUSDT", "ETCUSDT", "HBARUSDT"];
export interface Limits { riskPct: number; maxOpen: number; pause: boolean }
export interface StratCfg { id: string; params: Record<string, number> }
export interface AccountCfg { id: string; name: string; description: string; validated: boolean; startEquity: number; strategies: StratCfg[]; limits?: Limits }
/** Laboratórios: risco menor, sem limite apertado de posições e sem pausa — o objetivo é medir TODOS os sinais. */
const LAB: Limits = { riskPct: 0.005, maxOpen: 120, pause: false };
export const ACCOUNTS: AccountCfg[] = [
  { id: "principal", name: "Bot swing (validado)", validated: true, startEquity: 1000,
    description: "Só o que passou fora da amostra. Hoje: rompimento de canal 4h (Donchian 30 + ADX, stop móvel 3 ATR), aprovado em 12 e de novo em 30 criptos. Estratégias do laboratório entram aqui sozinhas quando provam resultado à frente.",
    strategies: [{ id: "swing_donchian_4h", params: { n: 30, k: 3, f: 200 } }] },
  { id: "lab_swing", name: "Laboratório swing (em validação)", validated: false, startEquity: 1000, limits: LAB,
    description: "Candidatas que ficaram perto da aprovação no backtest de 30 criptos, rodando em paralelo para juntar trades reais. Com 40 trades em pelo menos 20 dias e resultado bom (fator de lucro ≥ 1,2, expectativa ≥ 0,08R e margem estatística positiva) a estratégia é promovida para a conta principal.",
    strategies: [{ id: "swing_ema_4h", params: { f: 9, s: 21, k: 3 } }, { id: "swing_supertrend_4h", params: { n: 14, m: 2.5 } }, { id: "swing_pullback_4h", params: { rr: 3 } }, { id: "swing_turtle_1d", params: { n: 55, m: 20 } }] },
  { id: "lab_day", name: "Laboratório day trade (não validado)", validated: false, startEquity: 1000, limits: LAB,
    description: "Day trade 1h REPROVADO no backtest (perde depois dos custos). Roda só em simulação para medir o desempenho real à frente; também pode ser promovido se provar resultado.",
    strategies: [{ id: "day_donchian", params: { n: 96, k: 3, f: 200 } }, { id: "day_supertrend_mtf", params: { n: 10, m: 3 } }] },
];
/** Regras de risco da conta principal (iguais no backtest e no bot).
 *  Margem por trade = 5–10% do capital, conforme a força da estratégia; posição = margem × alavancagem (5x), nunca arriscando mais de 1% no stop. */
export const RISK = { riskPct: 0.01, maxLev: 5, maxOpen: 8, maxDrawdownPct: 15, dailyLossPct: 3, marginPct: { min: 0.05, max: 0.1 } };
export const limitsOf = (a: AccountCfg): Limits => a.limits ?? { riskPct: RISK.riskPct, maxOpen: RISK.maxOpen, pause: true };
/** Margem (fração do capital) por estratégia: a mais forte fora da amostra usa 10%, as validadas 7,5%, as demais 5%. */
export const MARGIN_BY_STRATEGY: Record<string, number> = { swing_donchian_4h: 0.1 };
export const marginPctFor = (id: string) => Math.min(RISK.marginPct.max, Math.max(RISK.marginPct.min, MARGIN_BY_STRATEGY[id] ?? (id.startsWith("swing_") ? 0.075 : RISK.marginPct.min)));
