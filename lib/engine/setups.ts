import * as I from "./indicators";
import { analyzeStructure, type Structure } from "./structure";
import { TF_MS, type Candle } from "./types";

/** Achador de calls — detecção determinística dos setups da casa com ENTRADA CONFIRMADA (implementação própria).
 *  Leitura de cima para baixo: 4h = direção, 1h = setup, 15m = gatilho. Só usa velas FECHADAS.
 *  Um sinal só existe quando o gatilho do 15m acabou de fechar (vela atual ou anterior) e há espaço até a liquidez
 *  com risco x retorno ≥ 2. O resultado é educacional; nunca é garantia — por isso cada sinal é acompanhado até alvo/stop. */
export type SetupCode = "bos_pullback" | "range_retest" | "sweep_choch";
export const SETUP_NAMES: Record<SetupCode, string> = { bos_pullback: "Continuação após BOS", range_retest: "Rompimento com reteste", sweep_choch: "Varrida de liquidez + CHOCH" };
export interface SetupSignal {
  side: "long" | "short"; setup: SetupCode; htfTrend: Structure["trend"]; counterTrend: boolean;
  entry: number; stop: number; targets: number[]; rr: number; riskPct: number; quality: number;
  confirmAt: string; evidence: string[];
}
export interface SetupInput { c4: Candle[]; c1: Candle[]; c15: Candle[]; now?: number }
export const MIN_RR = 2, MIN_QUALITY = 55;

const closedOnly = (cs: Candle[], tfMs: number, now: number) => (cs.length && cs[cs.length - 1].t + tfMs > now ? cs.slice(0, -1) : cs);
/** Espelho de preço (1/p) — permite escrever só a lógica de compra; a venda é a compra no gráfico invertido. */
const invert = (cs: Candle[]): Candle[] => cs.map((c) => ({ t: c.t, o: 1 / c.o, h: 1 / c.l, l: 1 / c.h, c: 1 / c.c, v: c.v }));
const sig = (n: number) => Number(n.toPrecision(6));
const fmt = (n: number, inv: boolean) => String(sig(inv ? 1 / n : n));

interface Ctx { c4: Candle[]; c1: Candle[]; c15: Candle[]; s4: Structure; s1: Structure; s15: Structure; atr1: number; ema50_4: number; rsi1: number; inv: boolean; now: number }

function build(c4: Candle[], c1: Candle[], c15: Candle[], inv: boolean, now: number): Ctx | null {
  if (c4.length < 120 || c1.length < 120 || c15.length < 80) return null;
  const atrOf = (c: Candle[]) => I.lastFinite(I.atr(c.map((x) => x.h), c.map((x) => x.l), c.map((x) => x.c)));
  const a4 = atrOf(c4), a1 = atrOf(c1), a15 = atrOf(c15); if (![a4, a1, a15].every((x) => Number.isFinite(x) && x > 0)) return null;
  return { c4, c1, c15, s4: analyzeStructure(c4, a4), s1: analyzeStructure(c1, a1), s15: analyzeStructure(c15, a15, 2), atr1: a1,
    ema50_4: I.lastFinite(I.ema(c4.map((x) => x.c), 50)), rsi1: I.lastFinite(I.rsi(c1.map((x) => x.c))), inv, now };
}

/** Gatilho do 15m: rompimento de alta (BOS/CHOCH) no fechamento da última ou penúltima vela, com no máximo 25 min de idade. */
function trigger15(x: Ctx, after = 0): { i: number; type: "BOS" | "CHOCH"; level: number; closeAt: number } | null {
  const ev = x.s15.events[x.s15.events.length - 1]; const n = x.c15.length;
  if (!ev || ev.dir !== "bull" || ev.i < n - 2 || x.c15[ev.i].t < after) return null;
  const closeAt = x.c15[ev.i].t + TF_MS["15m"]; if (x.now - closeAt > 25 * 60_000) return null;
  return { i: ev.i, type: ev.type, level: ev.level, closeAt };
}

/** Alvos: liquidez/estrutura acima da entrada (1h e 4h), a partir de 1R; precisa existir alvo ≥ MIN_RR. */
function targetsFor(x: Ctx, entry: number, risk: number, extra: number[]): number[] | null {
  const tol = 0.25 * x.atr1;
  // todos os topos do 1h e do 4h que o preço ainda não fechou acima (liquidez de stops), além dos níveis do setup
  const intact = (c: Candle[], st: Structure) => st.swings.filter((w) => w.kind === "high" && w.price > entry && Math.max(...c.slice(w.i + 1).map((k) => k.c)) < w.price).map((w) => w.price);
  const lv = [...extra, ...intact(x.c1, x.s1), ...x.s1.equalHighs, ...intact(x.c4, x.s4), ...x.s4.equalHighs].filter((p) => Number.isFinite(p) && p >= entry + risk).sort((a, b) => a - b);
  const uniq = lv.filter((p, i) => i === 0 || p - lv[i - 1] > tol);
  const k = uniq.findIndex((p) => p >= entry + MIN_RR * risk); if (k < 0) return null;
  // alvo final = primeiro nível de liquidez que paga MIN_RR; até 2 níveis antes dele viram parciais (o mais próximo e o do meio)
  const before = uniq.slice(0, k); const partials = before.length <= 2 ? before : [before[0], before[Math.floor(before.length / 2)]];
  return [...partials, uniq[k]];
}

function finish(x: Ctx, setup: SetupCode, entry: number, stopRaw: number, extraTargets: number[], q: number, ev: string[], confirmAt: number): SetupSignal | null {
  const stop = stopRaw - 0.1 * x.atr1, risk = entry - stop; if (!(risk > 0)) return null;
  const riskPct = (risk / entry) * 100; if (riskPct < 0.25 || riskPct > 6) return null;        // stop curto demais (ruído) ou largo demais
  const t = targetsFor(x, entry, risk, extraTargets); if (!t) return null;
  const counter = x.s4.trend === "down";
  let quality = q + (x.s4.trend === "up" && x.c4[x.c4.length - 1].c > x.ema50_4 ? 15 : 0) - (counter ? 15 : 0) + ((t[t.length - 1] - entry) / risk >= 3 ? 5 : 0) - (x.rsi1 >= 72 ? 10 : 0);
  const vr = I.volumeRatio(x.c15.map((c) => c.v)); if (Number.isFinite(vr) && vr >= 1.5) { quality += 5; ev.push(`Volume da vela de gatilho ${vr.toFixed(1)}× a média`); }
  quality = Math.max(0, Math.min(100, Math.round(quality))); if (quality < MIN_QUALITY) return null;
  if (counter) ev.push("Contra a tendência do 4h — qualidade reduzida");
  if (x.rsi1 >= 72) ev.push(`RSI 1h ${x.rsi1.toFixed(0)}: esticado`);
  // volta para o gráfico real (venda = compra no gráfico invertido)
  const R = (p: number) => sig(x.inv ? 1 / p : p);
  const e = R(entry), s = R(stop), tg = t.map(R), rr = Math.abs(tg[tg.length - 1] - e) / Math.abs(e - s);
  return { side: x.inv ? "short" : "long", setup, htfTrend: x.inv ? (x.s4.trend === "up" ? "down" : x.s4.trend === "down" ? "up" : "range") : x.s4.trend, counterTrend: counter,
    entry: e, stop: s, targets: tg, rr: Number(rr.toFixed(2)), riskPct: Number((Math.abs(e - s) / e * 100).toFixed(2)), quality, confirmAt: new Date(confirmAt).toISOString(), evidence: ev };
}

/** Lado comprador (no gráfico invertido vira o vendedor). */
function longSide(x: Ctx): SetupSignal | null {
  const { c1, s1, s4, inv } = x; const n1 = c1.length; const px = x.c15[x.c15.length - 1].c; const dir = inv ? "de baixa" : "de alta";
  const lows = s1.swings.filter((s) => s.kind === "low");

  // ---- A/C: continuação após BOS (ou rompimento de lateral) com pullback e reteste ----
  const e1 = [...s1.events].reverse().find((e) => e.dir === "bull");
  if (e1 && n1 - 1 - e1.i <= 40 && s4.trend !== "down") {
    let hi = -Infinity, hiI = e1.i; for (let i = e1.i; i < n1; i++) if (c1[i].h > hi) { hi = c1[i].h; hiI = i; }
    const origin = lows.filter((s) => s.i < e1.i).slice(-1)[0];                                    // fundo que originou a perna (HL)
    if (origin && hiI <= n1 - 3) {
      let pb = Infinity, pbI = hiI; for (let i = hiI + 1; i < n1; i++) if (c1[i].l < pb) { pb = c1[i].l; pbI = i; }
      const depth = (hi - pb) / (hi - origin.price);
      const trg = trigger15(x, c1[pbI].t);
      if (trg && pb > origin.price && depth >= 0.3 && depth <= 0.9 && px < hi && px <= pb + 0.7 * (hi - pb)) {
        const retest = Math.abs(pb - e1.level) <= 0.6 * x.atr1; const setup: SetupCode = s4.trend === "range" && retest ? "range_retest" : "bos_pullback";
        const ev = [`4h: estrutura ${s4.trend === "up" ? dir : "lateral"}${s4.trend === "up" ? "" : " (sem tendência clara)"}`,
          `1h: ${e1.type} ${dir} em ${fmt(e1.level, inv)}, pullback de ${(depth * 100).toFixed(0)}% da perna segurando acima do fundo ${fmt(origin.price, inv)}`,
          ...(retest ? [`1h: reteste do nível rompido ${fmt(e1.level, inv)}`] : []),
          `15m: ${trg.type} ${dir} confirmado no fechamento (${fmt(trg.level, inv)})`];
        let q = 50 + (retest ? 10 : 0) + (s1.zone === "discount" || depth >= 0.5 ? 5 : 0) + (e1.type === "BOS" ? 5 : 0);
        if (s1.trend === "up") q += 5;
        // Sem liquidez acima (preço perto de máxima), usa a projeção da perna a partir do fundo do pullback (pb + tamanho da perna).
        const proj = pb + (hi - origin.price);
        const sgl = finish(x, setup, px, pb, [hi, proj], q, ev, trg.closeAt); if (sgl) return sgl;
      }
    }
  }

  // ---- B: varrida de liquidez abaixo de fundo + CHOCH no 15m ----
  for (let i = n1 - 1; i >= Math.max(0, n1 - 8); i--) {
    const ref = lows.filter((s) => s.i + 3 < i).slice(-1)[0]; if (!ref) continue;
    if (c1[i].l < ref.price && c1[i].c > ref.price) {
      const trg = trigger15(x, c1[i].t); if (!trg || trg.type !== "CHOCH") break;
      const eq = s1.equalLows.some((p) => Math.abs(p - ref.price) <= 0.3 * x.atr1);
      const ev = [`1h: varrida abaixo do fundo ${fmt(ref.price, inv)} (pavio até ${fmt(c1[i].l, inv)}) e fechamento de volta acima${eq ? " — fundos iguais (liquidez)" : ""}`,
        `15m: CHOCH ${dir} confirmado depois da varrida (${fmt(trg.level, inv)})`, `4h: estrutura ${s4.trend === "up" ? dir : s4.trend === "down" ? (inv ? "de alta" : "de baixa") : "lateral"}`];
      const q = 45 + (eq ? 10 : 0) + (s1.zone === "discount" ? 10 : 0);
      return finish(x, "sweep_choch", px, c1[i].l, [], q, ev, trg.closeAt);
    }
  }
  return null;
}

/** Procura um setup confirmado agora. Retorna no máximo um sinal (o de maior qualidade entre compra e venda). */
export function detectSetup({ c4, c1, c15, now = Date.now() }: SetupInput): SetupSignal | null {
  const k4 = closedOnly(c4, TF_MS["4h"], now), k1 = closedOnly(c1, TF_MS["1h"], now), k15 = closedOnly(c15, TF_MS["15m"], now);
  const out: SetupSignal[] = [];
  for (const inv of [false, true]) {
    const x = build(inv ? invert(k4) : k4, inv ? invert(k1) : k1, inv ? invert(k15) : k15, inv, now); if (!x) return null;
    const s = longSide(x); if (s) out.push(s);
  }
  return out.sort((a, b) => b.quality - a.quality)[0] ?? null;
}

/** Acompanhamento: dado um sinal e as velas desde a última verificação, diz o que aconteceu.
 *  Conservador: se a mesma vela tocar stop e alvo, conta o stop. */
export type Outcome = "active" | "target" | "partial" | "stopped" | "expired";
/** `startAt` = fechamento da vela de confirmação (momento do preço de entrada). */
export function trackSignal(sg: { side: "long" | "short"; stop: number; targets: number[]; targetsHit: number; startAt: string; expiresAt: string }, candles: Candle[], now = Date.now()):
  { status: Outcome; targetsHit: number; exitPrice: number | null; lastPrice: number | null } {
  let hit = sg.targetsHit; const long = sg.side === "long"; const start = Date.parse(sg.startAt);
  for (const c of candles) {
    if (c.t < start - 60_000) continue;                     // só velas que abriram depois da confirmação
    const stopTouched = long ? c.l <= sg.stop : c.h >= sg.stop;
    if (stopTouched) return { status: hit > 0 ? "partial" : "stopped", targetsHit: hit, exitPrice: sg.stop, lastPrice: c.c };
    while (hit < sg.targets.length && (long ? c.h >= sg.targets[hit] : c.l <= sg.targets[hit])) hit++;
    if (hit >= sg.targets.length) return { status: "target", targetsHit: hit, exitPrice: sg.targets[sg.targets.length - 1], lastPrice: c.c };
  }
  const last = candles.length ? candles[candles.length - 1].c : null;
  if (now >= Date.parse(sg.expiresAt)) return { status: hit > 0 ? "partial" : "expired", targetsHit: hit, exitPrice: last, lastPrice: last };
  return { status: "active", targetsHit: hit, exitPrice: null, lastPrice: last };
}
