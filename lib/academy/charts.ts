/** Gráficos DIDÁTICOS da Academy (gerados, não são cotações). Preços das anotações em % sobre o preço inicial (start).
 *  Cada preset vira candles determinísticos + anotações (zonas, linhas, marcações numeradas, setas, posições). */
import { generate, type Candle, type GenSpec } from "./gen.ts";

export type Tone = "g" | "r" | "w" | "m" | "a";
export type Ann =
  | { t: "hline"; p: number; label?: string; tone?: Tone; i0?: number; i1?: number }
  | { t: "zone"; p0: number; p1: number; label?: string; tone?: Tone; i0?: number; i1?: number }
  | { t: "mark"; i: number; at: "h" | "l"; label: string; tone?: Tone }
  | { t: "seg"; i0: number; at: "h" | "l"; i1: number; label?: string; tone?: Tone }
  | { t: "tline"; pts: number[]; at: "h" | "l"; label?: string; tone?: Tone; extend?: number }
  | { t: "arrow"; i0: number; p0: number; i1: number; p1: number; label?: string; tone?: Tone }
  | { t: "fvg"; i0: number; i1: number; label?: string; dir?: "up" | "down" }
  | { t: "ob"; i: number; label?: string; tone?: Tone; extend?: number }
  | { t: "pd"; i0: number; i1: number }
  | { t: "fib"; i0: number; i1: number }
  | { t: "pos"; side: "long" | "short"; i0: number; entry: number; stop: number; tp: number | number[]; i1?: number }
  | { t: "label"; i: number; p: number; text: string; tone?: Tone };

export interface Preset {
  title: string; caption: string; spec?: GenSpec; candles?: Candle[]; ann: Ann[];
  ema?: number[]; pane?: "volume" | "rsi" | "macd"; bb?: boolean; vwap?: boolean; crosses?: [number, number]; divergence?: { i0: number; i1: number };
}

const S = (seed: number, n: number, path: [number, number][], extra: Partial<GenSpec> = {}): GenSpec => ({ seed, n, start: 100, path: path.map(([i, p]) => ({ i, p })), noise: 0.45, wick: 0.5, ...extra });

const mk = (o: number, h: number, l: number, c: number, v = 1000): Candle => ({ o, h, l, c, v });

export const PRESETS: Record<string, Preset> = {
  "trend-up": {
    title: "Tendência de alta", caption: "Topos (HH) e fundos (HL) cada vez mais altos. Gráfico demonstrativo.",
    spec: S(11, 60, [[0, 0], [8, 6], [13, 2.5], [22, 10], [28, 6.5], [38, 15], [44, 11], [57, 19]]),
    ann: [{ t: "mark", i: 8, at: "h", label: "H" }, { t: "mark", i: 13, at: "l", label: "L" }, { t: "mark", i: 22, at: "h", label: "HH", tone: "g" }, { t: "mark", i: 28, at: "l", label: "HL", tone: "g" }, { t: "mark", i: 38, at: "h", label: "HH", tone: "g" }, { t: "mark", i: 44, at: "l", label: "HL", tone: "g" }],
  },
  "trend-down": {
    title: "Tendência de baixa", caption: "Topos (LH) e fundos (LL) cada vez mais baixos. Gráfico demonstrativo.",
    spec: S(12, 60, [[0, 0], [8, -6], [13, -2.5], [22, -10], [28, -6.5], [38, -15], [44, -11], [57, -19]]),
    ann: [{ t: "mark", i: 8, at: "l", label: "L" }, { t: "mark", i: 13, at: "h", label: "H" }, { t: "mark", i: 22, at: "l", label: "LL", tone: "r" }, { t: "mark", i: 28, at: "h", label: "LH", tone: "r" }, { t: "mark", i: 38, at: "l", label: "LL", tone: "r" }, { t: "mark", i: 44, at: "h", label: "LH", tone: "r" }],
  },
  range: {
    title: "Consolidação (range)", caption: "Preço entre um teto (resistência) e um piso (suporte). O meio do range tem a pior relação risco/retorno.",
    spec: S(13, 58, [[0, 0], [6, 4.6], [12, -3.8], [19, 4.7], [26, -4.1], [33, 4.9], [40, -3.9], [47, 4.5], [56, 0.5]], { noise: 0.4 }),
    ann: [{ t: "zone", p0: 4.2, p1: 5.6, label: "Resistência", tone: "r" }, { t: "zone", p0: -4.6, p1: -3.3, label: "Suporte", tone: "g" }, { t: "hline", p: 0.4, label: "Meio do range — evitar", tone: "w" }],
  },
  "sr-zones": {
    title: "Zona de suporte com três toques", caption: "Marque o suporte como ZONA (pavios e corpos dos toques). Cada toque consome compradores.",
    spec: S(14, 58, [[0, 8], [10, 0.4], [16, 6], [26, 0.6], [32, 5.2], [42, 0.5], [56, 9]], { noise: 0.4 }),
    ann: [{ t: "zone", p0: -0.6, p1: 1.0, label: "Suporte", tone: "g" }, { t: "mark", i: 10, at: "l", label: "1" }, { t: "mark", i: 26, at: "l", label: "2" }, { t: "mark", i: 42, at: "l", label: "3" }, { t: "hline", p: 8.6, label: "Resistência (alvo)", tone: "r" }],
  },
  "sr-flip": {
    title: "Resistência que vira suporte", caption: "Rompida com força, a antiga resistência é retestada e passa a segurar o preço.",
    spec: S(15, 58, [[0, 0], [6, 4.4], [10, 1], [16, 4.5], [21, 1.5], [27, 4.5], [31, 8.5], [36, 5.3], [46, 12], [56, 13.5]], { events: [{ i: 30, open: 4.6, close: 7.6, vol: 2.4 }] }),
    ann: [{ t: "zone", p0: 4.0, p1: 5.2, label: "Resistência → Suporte", tone: "a" }, { t: "mark", i: 30, at: "h", label: "Rompimento", tone: "g" }, { t: "mark", i: 36, at: "l", label: "Reteste", tone: "g" }],
  },
  trendline: {
    title: "Linha de tendência de alta (LTA)", caption: "Dois fundos traçam, o terceiro valida. Gráfico demonstrativo.",
    spec: S(16, 60, [[0, -1], [6, -2.2], [12, 4], [20, 1.8], [27, 8], [34, 5.8], [41, 12], [48, 9.8], [57, 15]], { noise: 0.35 }),
    ann: [{ t: "tline", pts: [6, 20, 34, 48], at: "l", label: "LTA", tone: "g", extend: 10 }, { t: "mark", i: 6, at: "l", label: "1" }, { t: "mark", i: 20, at: "l", label: "2" }, { t: "mark", i: 34, at: "l", label: "3 valida" }],
  },
  "breakout-retest": {
    title: "Rompimento e reteste", caption: "1) fechamento acima da zona com volume; 2) volta à zona; 3) rejeição e continuação.",
    spec: S(17, 58, [[0, 0], [6, 4.4], [10, 1], [16, 4.5], [21, 1.5], [27, 4.5], [31, 8.5], [36, 5.3], [46, 12], [56, 13.5]], { events: [{ i: 30, open: 4.6, close: 7.6, vol: 2.6 }] }),
    pane: "volume",
    ann: [{ t: "zone", p0: 4.0, p1: 5.2, label: "Zona rompida", tone: "a" }, { t: "mark", i: 30, at: "h", label: "1", tone: "g" }, { t: "mark", i: 36, at: "l", label: "2", tone: "g" }, { t: "mark", i: 40, at: "h", label: "3", tone: "g" }],
  },
  "false-breakout": {
    title: "Falso rompimento", caption: "Pavio acima da resistência e fechamento de volta para dentro: o rompimento falhou.",
    spec: S(18, 56, [[0, 0], [6, 4.4], [12, 0.5], [18, 4.5], [24, 1.2], [30, 4.3], [33, 4.2], [40, 0], [54, -4]], { events: [{ i: 33, open: 4.4, close: 3.6, wickHigh: 7.4, vol: 2.2 }] }),
    ann: [{ t: "zone", p0: 4.0, p1: 5.2, label: "Resistência", tone: "r" }, { t: "mark", i: 33, at: "h", label: "Falso rompimento", tone: "r" }],
  },
  "volume-breakout": {
    title: "Rompimento com volume", caption: "O volume do candle de rompimento está bem acima da média: mais participação.",
    spec: S(19, 50, [[0, 0], [8, 4.3], [14, 1.4], [22, 4.4], [28, 2], [33, 4.5], [36, 8.5], [48, 11]], { events: [{ i: 35, open: 4.5, close: 7.8, vol: 2.8 }] }),
    pane: "volume", ann: [{ t: "zone", p0: 4.0, p1: 5.0, label: "Resistência", tone: "r" }, { t: "mark", i: 35, at: "h", label: "Volume 2,8×", tone: "g" }],
  },
  "equal-highs": {
    title: "Equal highs: liquidez acima", caption: "Topos no mesmo nível acumulam stops de vendidos e ordens de compra em rompimento (BSL).",
    spec: S(20, 56, [[0, 0], [8, 6], [14, 2], [22, 6.05], [28, 1.5], [36, 6], [42, 2.4], [52, 4]], { noise: 0.35, wick: 0.25 }),
    ann: [{ t: "hline", p: 6.6, label: "Equal Highs · BSL acima", tone: "a" }, { t: "mark", i: 8, at: "h", label: "1" }, { t: "mark", i: 22, at: "h", label: "2" }, { t: "mark", i: 36, at: "h", label: "3" }],
  },
  "structure-bos": {
    title: "BOS — rompimento de estrutura", caption: "Fechamento acima do último topo confirma a continuação da alta.",
    spec: S(21, 58, [[0, 0], [8, 6], [14, 2.5], [22, 9], [28, 5.5], [34, 12.5], [40, 9], [50, 15], [56, 14]]),
    ann: [{ t: "mark", i: 8, at: "h", label: "H" }, { t: "mark", i: 14, at: "l", label: "HL", tone: "g" }, { t: "seg", i0: 8, at: "h", i1: 20, label: "BOS", tone: "g" }, { t: "mark", i: 22, at: "h", label: "HH", tone: "g" }, { t: "mark", i: 28, at: "l", label: "HL", tone: "g" }, { t: "seg", i0: 22, at: "h", i1: 32, label: "BOS", tone: "g" }],
  },
  "structure-choch": {
    title: "CHoCH — mudança de caráter", caption: "Na alta, o preço fecha abaixo do último HL: primeira quebra contra a tendência.",
    spec: S(22, 60, [[0, 0], [8, 6], [14, 2.5], [24, 10], [30, 6.5], [38, 12], [46, 4.2], [52, 8], [58, 1.5]]),
    ann: [{ t: "mark", i: 24, at: "h", label: "HH" }, { t: "mark", i: 30, at: "l", label: "HL", tone: "g" }, { t: "mark", i: 38, at: "h", label: "HH" }, { t: "seg", i0: 30, at: "l", i1: 44, label: "CHoCH", tone: "r" }, { t: "mark", i: 52, at: "h", label: "LH", tone: "r" }],
  },
  "double-top": {
    title: "Topo duplo", caption: "Dois topos parecidos; a perda da linha de pescoço confirma o padrão.",
    spec: S(23, 56, [[0, 0], [12, 8], [18, 4], [26, 8.1], [34, 2], [40, 4], [54, -3]]),
    ann: [{ t: "mark", i: 12, at: "h", label: "Topo 1" }, { t: "mark", i: 26, at: "h", label: "Topo 2" }, { t: "seg", i0: 18, at: "l", i1: 36, label: "Linha de pescoço", tone: "r" }],
  },
  "ema-trend": {
    title: "EMAs alinhadas em tendência", caption: "EMA 9 > 21 > 50: tendência de alta; pullbacks costumam reagir perto da EMA 21/50.",
    spec: S(24, 80, [[0, 0], [10, 5], [15, 3], [27, 10], [33, 7.5], [46, 15], [52, 12.5], [66, 20], [72, 18], [79, 22]], { noise: 0.4 }),
    ema: [9, 21, 50], ann: [{ t: "mark", i: 33, at: "l", label: "Pullback", tone: "g" }, { t: "mark", i: 52, at: "l", label: "Pullback", tone: "g" }],
  },
  "ema-cross": {
    title: "Cruzamento EMA 9 × 21", caption: "Cruzamentos mostram mudança de momento — com atraso, e com sinais falsos em lateralização.",
    spec: S(25, 75, [[0, 4], [18, -3], [30, -4], [45, 3], [55, 2], [72, 9]], { noise: 0.5 }),
    ema: [9, 21], crosses: [9, 21], ann: [],
  },
  "rsi-divergence": {
    title: "Divergência de baixa no RSI", caption: "O preço faz topo mais alto, mas o RSI faz topo mais baixo: perda de força (alerta, não ordem).",
    spec: S(26, 60, [[0, 0], [12, 9], [18, 5], [36, 10.5], [44, 5], [58, 1]], { noise: 0.3, wick: 0.3 }),
    pane: "rsi", divergence: { i0: 12, i1: 36 }, ann: [{ t: "mark", i: 12, at: "h", label: "Topo 1" }, { t: "mark", i: 36, at: "h", label: "Topo 2 ↑", tone: "r" }],
  },
  macd: {
    title: "MACD", caption: "Linha MACD, linha de sinal e histograma. Acima de zero = momento de alta.",
    spec: S(27, 80, [[0, 6], [25, -4], [35, -5], [55, 4], [65, 3], [79, 9]], { noise: 0.4 }),
    pane: "macd", ann: [],
  },
  vwap: {
    title: "VWAP intradiária", caption: "Em dia de tendência de alta, retornos à VWAP costumam gerar reação.",
    spec: S(28, 72, [[0, 0], [10, 2.5], [16, 1.2], [28, 4], [34, 2.7], [48, 6], [55, 4.5], [70, 7.5]], { noise: 0.3 }),
    vwap: true, pane: "volume", ann: [{ t: "mark", i: 34, at: "l", label: "Toque na VWAP", tone: "g" }, { t: "mark", i: 55, at: "l", label: "Toque na VWAP", tone: "g" }],
  },
  bollinger: {
    title: "Bandas de Bollinger: squeeze e expansão", caption: "Bandas estreitas = volatilidade baixa; a direção do rompimento não é conhecida antes.",
    spec: S(29, 70, [[0, 0], [10, 1], [20, -0.5], [38, 0.3], [44, 5], [56, 9], [68, 8]], { noise: 0.25, wick: 0.25 }),
    bb: true, ann: [{ t: "label", i: 22, p: 3.4, text: "Squeeze" }, { t: "mark", i: 44, at: "h", label: "Expansão", tone: "g" }],
  },
  fibonacci: {
    title: "Retração de Fibonacci", caption: "Traçada do fundo ao topo do impulso. A correção parou na zona 50–61,8%.",
    spec: S(30, 50, [[0, 0], [18, 10], [25, 3.9], [40, 12.5], [48, 12]], { noise: 0.3, wick: 0.3 }),
    ann: [{ t: "fib", i0: 0, i1: 18 }],
  },
  "liquidity-sweep": {
    title: "Varredura de liquidez (sweep)", caption: "Pavio abaixo dos fundos iguais pega os stops (SSL) e o preço fecha de volta acima.",
    spec: S(31, 56, [[0, 2], [8, -3.6], [14, 1.5], [22, -3.5], [28, 0.8], [32, -3.2], [36, -0.5], [46, 5], [54, 6.5]], { events: [{ i: 32, open: -2.6, close: -2.2, wickLow: -6.4, vol: 2.4 }] }),
    ann: [{ t: "hline", p: -4.1, label: "Equal lows · SSL abaixo", tone: "a" }, { t: "mark", i: 32, at: "l", label: "Sweep", tone: "g" }],
  },
  "smc-setup": {
    title: "Setup SMC completo", caption: "Alta → correção em discount → sweep → MSS com FVG → retorno ao FVG → busca da liquidez acima.",
    spec: S(32, 64, [[0, 0], [10, 8], [16, 4], [26, 12], [34, 7], [38, 5.6], [42, 7.2], [45, 5.2], [49, 9.4], [53, 8.2], [62, 13]], {
      noise: 0.3, wick: 0.3, events: [{ i: 45, open: 5.6, close: 5.9, wickLow: 3.9, vol: 1.8 }, { i: 46, open: 5.9, close: 7.9, vol: 2.2 }, { i: 47, open: 7.9, close: 9.6, vol: 2.5 }] }),
    ann: [{ t: "mark", i: 26, at: "h", label: "HH · BSL", tone: "a" }, { t: "hline", p: 12.6, i0: 30, label: "Liquidez (alvo)", tone: "a" }, { t: "mark", i: 45, at: "l", label: "Sweep", tone: "g" }, { t: "seg", i0: 42, at: "h", i1: 48, label: "MSS", tone: "g" }, { t: "fvg", i0: 45, i1: 49, label: "FVG (entrada)" }],
  },
  fvg: {
    title: "Fair Value Gap (FVG)", caption: "Mínima do candle 3 acima da máxima do candle 1: a zona entre eles é o FVG de alta.",
    spec: S(33, 50, [[0, 0], [18, 0.4], [21, 5.4], [24, 5.8], [29, 2.6], [40, 9], [48, 10]], { noise: 0.25, wick: 0.25, events: [{ i: 20, open: 0.8, close: 4.6, vol: 2.6 }] }),
    ann: [{ t: "fvg", i0: 18, i1: 23, label: "FVG" }, { t: "label", i: 19, p: -1.4, text: "1  2  3" }],
  },
  "order-block": {
    title: "Bullish Order Block", caption: "Último candle de baixa antes do impulso que rompeu estrutura. O primeiro retorno à zona costuma reagir.",
    spec: S(34, 54, [[0, 3], [6, 4.5], [13, 0.5], [15, 0], [20, 8], [24, 7], [30, 1.3], [44, 11], [52, 12]], { noise: 0.3, wick: 0.3, events: [{ i: 15, open: 1.2, close: -0.4, vol: 1.3 }, { i: 16, open: -0.3, close: 3.4, vol: 2.4 }] }),
    ann: [{ t: "ob", i: 15, label: "Bullish OB", tone: "g", extend: 18 }, { t: "seg", i0: 6, at: "h", i1: 18, label: "BOS", tone: "g" }, { t: "mark", i: 30, at: "l", label: "Retorno", tone: "g" }],
  },
  breaker: {
    title: "Breaker Block", caption: "O Bearish OB foi rompido após a varredura do fundo e passou a funcionar como suporte.",
    spec: S(35, 52, [[0, 0], [8, 5], [10, 5.2], [16, -2.2], [24, 8], [30, 5.2], [42, 11], [50, 12]], { noise: 0.3, wick: 0.3, events: [{ i: 9, open: 4.2, close: 5.4 }] }),
    ann: [{ t: "ob", i: 9, label: "Breaker", tone: "a", extend: 24 }, { t: "mark", i: 16, at: "l", label: "Sweep" }, { t: "mark", i: 30, at: "l", label: "Reteste", tone: "g" }],
  },
  "premium-discount": {
    title: "Premium e Discount", caption: "Acima de 50% do range: premium (vendas). Abaixo: discount (compras).",
    spec: S(36, 56, [[0, 2], [5, 0], [30, 12], [38, 4], [42, 3.4], [54, 11]], { noise: 0.35 }),
    ann: [{ t: "pd", i0: 5, i1: 30 }, { t: "mark", i: 42, at: "l", label: "Compra em discount", tone: "g" }],
  },
  "rr-long": {
    title: "Operação LONG: risco e retorno", caption: "Entrada 100, stop 97 (risco 3) e alvo 106 (retorno 6): R:R 1:2. Ilustrativo.",
    spec: S(37, 54, [[0, -2], [12, 1], [20, -1], [28, 0], [32, 0.2], [44, 6.4], [52, 6]], { noise: 0.35 }),
    ann: [{ t: "pos", side: "long", i0: 30, entry: 0, stop: -3, tp: 6, i1: 50 }],
  },
  "rr-short": {
    title: "Operação SHORT: risco e retorno", caption: "Entrada 100, stop 103 (risco 3) e alvo 94 (retorno 6): R:R 1:2. Ilustrativo.",
    spec: S(38, 54, [[0, 2], [12, -1], [20, 1], [28, 0], [32, -0.2], [44, -6.4], [52, -6]], { noise: 0.35 }),
    ann: [{ t: "pos", side: "short", i0: 30, entry: 0, stop: 3, tp: -6, i1: 50 }],
  },
  "call-example": {
    title: "Anatomia de uma call LONG (ilustrativa)", caption: "Entrada, stop e TP1–TP4. R/R de cada alvo = distância até o alvo ÷ distância até o stop.",
    spec: { seed: 39, n: 54, start: 60000, path: [[0, -3], [14, -1], [22, -2], [30, 0], [40, 4.8], [46, 3.6], [53, 7]].map(([i, p]) => ({ i, p })), noise: 0.35, wick: 0.4, decimals: 0 },
    ann: [{ t: "pos", side: "long", i0: 30, entry: 0, stop: -2, tp: [2.5, 4.5, 6.667, 10], i1: 53 }],
  },
  "candle-patterns": {
    title: "Padrões de candle", caption: "Martelo, estrela cadente, doji, engolfo de alta e marubozu. Ilustrativo.",
    candles: [mk(104, 104.6, 101, 101.6), mk(101.6, 102, 99.4, 99.8), mk(99.6, 100.1, 96.2, 99.9), mk(100, 101.4, 99.6, 101.2), mk(101.2, 105.8, 101, 101.6), mk(101.6, 101.9, 99.8, 100.2), mk(100.2, 101.4, 99, 100.25), mk(100.3, 100.6, 98.6, 98.9), mk(98.8, 101.6, 98.6, 101.4), mk(101.4, 105, 101.3, 104.9), mk(104.9, 105.4, 104.3, 105.1)],
    ann: [{ t: "mark", i: 2, at: "l", label: "Martelo", tone: "g" }, { t: "mark", i: 4, at: "h", label: "Estrela cadente", tone: "r" }, { t: "mark", i: 6, at: "l", label: "Doji" }, { t: "mark", i: 8, at: "l", label: "Engolfo de alta", tone: "g" }, { t: "mark", i: 9, at: "h", label: "Marubozu", tone: "g" }],
  },
};

export function presetCandles(p: Preset): Candle[] { return p.candles ?? (p.spec ? generate(p.spec) : []); }
export const startOf = (p: Preset) => p.spec?.start ?? 100;
