/** Especialistas da IA do app de PC. Cada um tem um foco e só enxerga os dados que recebe; o coordenador escolhe quem responde. */
export const AGENTS = {
  auto: { n: "Coordenador", d: "Escolhe o especialista certo para cada pedido.", f: "" },
  market: { n: "Mercado", d: "Tendência, volatilidade e contexto.", f: "Foque em regime, tendência dos tempos, volatilidade e o que mudaria o cenário." },
  smc: { n: "SMC e liquidez", d: "Estrutura, OB, FVG, BOS, CHoCH e liquidez.", f: "Foque em estrutura, order blocks, FVG, liquidez e pontos de invalidação." },
  tech: { n: "Técnico", d: "Indicadores, divergências e padrões.", f: "Foque em indicadores, divergências, padrões gráficos e de velas." },
  dev: { n: "Criador de estratégias", d: "Transforma ideias em regras.", f: "Foque em transformar a ideia em regras objetivas do catálogo e apontar o que ficou ambíguo." },
  quant: { n: "Pesquisador", d: "Hipóteses e testes.", f: "Foque em formular a hipótese, dizer como testar com grupo de comparação e lembrar do risco de testar muitas ideias." },
  test: { n: "Analista de backtest", d: "Lê resultados e limites.", f: "Foque em interpretar as métricas, fora da amostra, constância, custos, ajuste excessivo e sugerir no máximo três mudanças para testar." },
  risk: { n: "Risco", d: "Tamanho, exposição e perda.", f: "Foque em perda possível, tamanho, alavancagem, concentração e correlação. Nunca sugira aumentar risco." },
  coach: { n: "Treinador", d: "Seu diário e sua evolução.", f: "Foque em padrões do diário da pessoa: horários, erros repetidos, trades fora do plano. Só conclua com pelo menos 10 registros; diga quando faltar dado." },
} as const;
export type Agent = keyof typeof AGENTS;
export const isAgent = (x: unknown): x is Agent => typeof x === "string" && Object.hasOwn(AGENTS, x);
export function route(t: string): Agent { const s = t.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase(); if (/diario|meus trades|meus erros|evolu/.test(s)) return "coach"; if (/backtest|drawdown|resultado|overfit|muitos stops|otimiz/.test(s)) return "test"; if (/hipotese|pesquis|compare|funciona melhor/.test(s)) return "quant"; if (/crie|monte|estrategia|setup|regra|script/.test(s)) return "dev"; if (/risco|tamanho|alavanc|exposi|margem/.test(s)) return "risk"; if (/fvg|order block|choch|bos|liquid|smc|estrutura/.test(s)) return "smc"; if (/rsi|macd|media|indicador|diverg|padrao/.test(s)) return "tech"; return "market"; }
