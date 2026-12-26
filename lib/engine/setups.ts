import * as I from "./indicators";
import { analyzeStructure, type Structure } from "./structure";
import { TF_MS, type Candle, type Timeframe } from "./types";

/** Achador de calls — detecção determinística dos setups da casa com ENTRADA CONFIRMADA (implementação própria).
 *  Leitura de cima para baixo: 4h = direção, 1h = setup, 15m = gatilho. Só usa velas FECHADAS.
 *  Um sinal só existe quando o gatilho do 15m acabou de fechar (vela atual ou anterior) e há espaço até a liquidez
 *  com risco x retorno ≥ 2. O resultado é educacional; nunca é garantia — por isso cada sinal é acompanhado até alvo/stop. */
export type SetupCode = "ob_retest" | "fvg_retest" | "bos_pullback" | "range_retest" | "sweep_choch";
export const SETUP_NAMES: Record<SetupCode, string> = { ob_retest: "Order block após BOS/CHOCH", fvg_retest: "FVG após BOS/CHOCH", bos_pullback: "Pullback após BOS/CHOCH",
  range_retest: "Rompimento de lateral + reteste", sweep_choch: "Varrida de liquidez + CHOCH" };
export interface SetupSignal {
  side: "long" | "short"; setup: SetupCode; htfTrend: Structure["trend"]; counterTrend: boolean;
  entry: number; stop: number; targets: number[]; rr: number; riskPct: number; quality: number;
  confirmAt: string; evidence: string[];
}
/** Perfil de horizonte: qual trinca de tempos gráficos é direção / setup / gatilho e os limites de risco do horizonte.
 *  O padrão (day trade 4h/1h/15m) é o usado pelo Achador; scalp e swing mudam os tempos, a faixa de stop, o R:R mínimo e a idade do gatilho. */
export interface SetupProfile { tf: [Timeframe, Timeframe, Timeframe]; stopPct: [number, number]; minRR: number; triggerAgeMs: number; minQuality: number }
export const DAY_PROFILE: SetupProfile = { tf: ["4h", "1h", "15m"], stopPct: [0.25, 6], minRR: 2, triggerAgeMs: 25 * 60_000, minQuality: 55 };
export interface SetupInput { c4: Candle[]; c1: Candle[]; c15: Candle[]; now?: number; profile?: SetupProfile }
export const MIN_RR = 2, MIN_QUALITY = 55;

const closedOnly = (cs: Candle[], tfMs: number, now: number) => (cs.length && cs[cs.length - 1].t + tfMs > now ? cs.slice(0, -1) : cs);
/** Espelho de preço (1/p) — permite escrever só a lógica de compra; a venda é a compra no gráfico invertido. */
const invert = (cs: Candle[]): Candle[] => cs.map((c) => ({ t: c.t, o: 1 / c.o, h: 1 / c.l, l: 1 / c.h, c: 1 / c.c, v: c.v }));
const sig = (n: number) => Number(n.toPrecision(6));
const fmt = (n: number, inv: boolean) => String(sig(inv ? 1 / n : n));

interface Ctx { c4: Candle[]; c1: Candle[]; c15: Candle[]; s4: Structure; s1: Structure; s15: Structure; atr1: number; ema50_4: number; rsi1: number; inv: boolean; now: number; P: SetupProfile; L: { h: string; m: string; l: string } }

function build(c4: Candle[], c1: Candle[], c15: Candle[], inv: boolean, now: number, P: SetupProfile = DAY_PROFILE): Ctx | null {
  if (c4.length < 120 || c1.length < 120 || c15.length < 80) return null;
  const atrOf = (c: Candle[]) => I.lastFinite(I.atr(c.map((x) => x.h), c.map((x) => x.l), c.map((x) => x.c)));
  const a4 = atrOf(c4), a1 = atrOf(c1), a15 = atrOf(c15); if (![a4, a1, a15].every((x) => Number.isFinite(x) && x > 0)) return null;
  return { c4, c1, c15, s4: analyzeStructure(c4, a4), s1: analyzeStructure(c1, a1), s15: analyzeStructure(c15, a15, 2), atr1: a1,
    ema50_4: I.lastFinite(I.ema(c4.map((x) => x.c), 50)), rsi1: I.lastFinite(I.rsi(c1.map((x) => x.c))), inv, now, P, L: { h: P.tf[0], m: P.tf[1], l: P.tf[2] } };
}

/** Gatilho do 15m: rompimento de alta (BOS/CHOCH) no fechamento da última ou penúltima vela, com no máximo 25 min de idade. */
function trigger15(x: Ctx, after = 0): { i: number; type: "BOS" | "CHOCH"; level: number; closeAt: number } | null {
  const ev = x.s15.events[x.s15.events.length - 1]; const n = x.c15.length;
  if (!ev || ev.dir !== "bull" || ev.i < n - 2 || x.c15[ev.i].t < after) return null;
  const closeAt = x.c15[ev.i].t + TF_MS[x.P.tf[2]]; if (x.now - closeAt > x.P.triggerAgeMs) return null;
  return { i: ev.i, type: ev.type, level: ev.level, closeAt };
}

/** Alvos: liquidez/estrutura acima da entrada (1h e 4h), a partir de 1R; precisa existir alvo ≥ MIN_RR. */
function targetsFor(x: Ctx, entry: number, risk: number, extra: number[]): number[] | null {
  const tol = 0.25 * x.atr1;
  // todos os topos do 1h e do 4h que o preço ainda não fechou acima (liquidez de stops), além dos níveis do setup
  const intact = (c: Candle[], st: Structure) => st.swings.filter((w) => w.kind === "high" && w.price > entry && Math.max(...c.slice(w.i + 1).map((k) => k.c)) < w.price).map((w) => w.price);
  const lv = [...extra, ...intact(x.c1, x.s1), ...x.s1.equalHighs, ...intact(x.c4, x.s4), ...x.s4.equalHighs].filter((p) => Number.isFinite(p) && p >= entry + risk).sort((a, b) => a - b);
  const uniq = lv.filter((p, i) => i === 0 || p - lv[i - 1] > tol);
  const k = uniq.findIndex((p) => p >= entry + x.P.minRR * risk); if (k < 0) return null;
  // alvo final = primeiro nível de liquidez que paga MIN_RR; até 2 níveis antes dele viram parciais (o mais próximo e o do meio)
  const before = uniq.slice(0, k); const partials = before.length <= 2 ? before : [before[0], before[Math.floor(before.length / 2)]];
  return [...partials, uniq[k]];
}

function finish(x: Ctx, setup: SetupCode, entry: number, stopRaw: number, extraTargets: number[], q: number, ev: string[], confirmAt: number, why: string[] = []): SetupSignal | null {
  const stop = stopRaw - 0.1 * x.atr1, risk = entry - stop; if (!(risk > 0)) { why.push(`${SETUP_NAMES[setup]}: stop inválido`); return null; }
  const riskPct = (risk / entry) * 100; const [sMin, sMax] = x.P.stopPct; if (riskPct < sMin || riskPct > sMax) { why.push(`${SETUP_NAMES[setup]}: stop de ${riskPct.toFixed(2)}% (fora de ${String(sMin).replace('.', ',')}%–${sMax}%)`); return null; }
  const t = targetsFor(x, entry, risk, extraTargets); if (!t) { why.push(`${SETUP_NAMES[setup]}: sem alvo a ${x.P.minRR}R antes da próxima liquidez`); return null; }
  const counter = x.s4.trend === "down";
  let quality = q + (x.s4.trend === "up" && x.c4[x.c4.length - 1].c > x.ema50_4 ? 15 : 0) - (counter ? 15 : 0) + ((t[t.length - 1] - entry) / risk >= 3 ? 5 : 0) - (x.rsi1 >= 72 ? 10 : 0);
  const vr = I.volumeRatio(x.c15.map((c) => c.v)); if (Number.isFinite(vr) && vr >= 1.5) { quality += 5; ev.push(`Volume da vela de gatilho ${vr.toFixed(1)}× a média`); }
  quality = Math.max(0, Math.min(100, Math.round(quality))); if (quality < x.P.minQuality) { why.push(`${SETUP_NAMES[setup]}: qualidade ${quality} < ${x.P.minQuality}`); return null; }
  if (counter) ev.push(`Contra a tendência do ${x.L.h} — qualidade reduzida`);
  if (x.rsi1 >= 72) ev.push(`RSI ${x.L.m} ${x.rsi1.toFixed(0)}: esticado`);
  // volta para o gráfico real (venda = compra no gráfico invertido)
  const R = (p: number) => sig(x.inv ? 1 / p : p);
  const e = R(entry), s = R(stop), tg = t.map(R), rr = Math.abs(tg[tg.length - 1] - e) / Math.abs(e - s);
  return { side: x.inv ? "short" : "long", setup, htfTrend: x.inv ? (x.s4.trend === "up" ? "down" : x.s4.trend === "down" ? "up" : "range") : x.s4.trend, counterTrend: counter,
    entry: e, stop: s, targets: tg, rr: Number(rr.toFixed(2)), riskPct: Number((Math.abs(e - s) / e * 100).toFixed(2)), quality, confirmAt: new Date(confirmAt).toISOString(), evidence: ev };
}

/** Zonas de interesse dentro da perna de impulso (implementação própria):
 *  - Order block de alta: a última vela de baixa antes do deslocamento que rompeu a estrutura (zona = mínima → máxima da vela);
 *  - FVG de alta: desequilíbrio de 3 velas (mínima da 3ª acima da máxima da 1ª) dentro da perna, ainda não preenchido antes do pullback. */
interface Zone { lo: number; hi: number; i: number }
function orderBlock(c: Candle[], from: number, to: number): Zone | null {
  for (let i = to; i >= from; i--) if (c[i].c < c[i].o) return { lo: c[i].l, hi: c[i].h, i };
  return null;
}
function fvgs(c: Candle[], from: number, to: number): Zone[] {
  const out: Zone[] = [];
  for (let i = Math.max(from + 2, 2); i <= to; i++) if (c[i].l > c[i - 2].h) {
    const z = { lo: c[i - 2].h, hi: c[i].l, i };
    let filled = false; for (let k = i + 1; k <= to; k++) if (c[k].l <= z.lo) { filled = true; break; }
    if (!filled) out.push(z);
  }
  return out;
}

/** Lado comprador (no gráfico invertido vira o vendedor). `why` recebe o motivo quando não há sinal (diagnóstico). */
function longSide(x: Ctx, why: string[]): SetupSignal | null {
  const { c1, s1, s4, inv } = x; const n1 = c1.length; const px = x.c15[x.c15.length - 1].c; const dir = inv ? "de baixa" : "de alta";
  const lows = s1.swings.filter((s) => s.kind === "low"); const A = x.atr1;
  const htf = s4.trend === "up" ? dir : s4.trend === "down" ? (inv ? "de alta" : "de baixa") : "lateral";
  const lab = `${s1.lastHighs.slice(-2).join("/") || "—"} · ${s1.lastLows.slice(-2).join("/") || "—"}`;

  // ---- C: lateralização no 1h → rompimento com fechamento fora → reteste aceito → gatilho no 15m ----
  for (let k = Math.max(30, n1 - 24); k <= n1 - 2; k++) {                                           // primeiro rompimento da janela (não a vela seguinte)
    const box = c1.slice(k - 24, k); const rh = Math.max(...box.map((c) => c.h)), rl = Math.min(...box.map((c) => c.l)); const h = rh - rl;
    if (!(h <= 5 * A && h >= 1.2 * A) || !(c1[k].c > rh + 0.1 * A) || box.some((c) => c.c > rh)) continue;           // range de ~1 dia rompido pela vela k
    const after = c1.slice(k + 1); if (after.length < 1) continue;
    const rt = Math.min(...after.map((c) => c.l)); const rtI = k + 1 + after.findIndex((c) => c.l === rt);
    if (rt > rh + 0.5 * A) { why.push(`${x.L.m}: rompeu a lateral mas ainda não retestou`); break; }
    if (after.some((c) => c.c < rh - 0.3 * A)) { why.push(`${x.L.m}: rompimento falhou (voltou para dentro da lateral)`); break; }
    const trg = trigger15(x, c1[rtI].t); if (!trg) { why.push(`${x.L.m}: reteste da lateral — aguardando BOS/CHOCH no ${x.L.l}`); break; }
    const ev = [`${x.L.h}: estrutura ${htf}`, `${x.L.m}: lateralização ${fmt(rl, inv)}–${fmt(rh, inv)} rompida com fechamento fora`, `${x.L.m}: reteste aceito do topo da lateral (${fmt(rh, inv)})`,
      `${x.L.l}: ${trg.type} ${dir} confirmado no fechamento (${fmt(trg.level, inv)})`];
    const sgl = finish(x, "range_retest", px, Math.min(rt, rh - 0.3 * A), [rh + h, rh + 2 * h], 58, ev, trg.closeAt, why); if (sgl) return sgl;
    break;
  }

  // ---- A: BOS/CHOCH no 1h → pullback até order block / FVG / fundo que segura → gatilho no 15m ----
  const e1 = [...s1.events].reverse().find((e) => e.dir === "bull");
  if (!e1 || n1 - 1 - e1.i > 48) why.push(`${x.L.m}: sem BOS/CHOCH recente na direção`);
  else if (s4.trend === "down" && e1.type === "BOS") why.push(`${x.L.h} contra (BOS de continuação contra o ${x.L.h} é descartado)`);
  else {
    let hi = -Infinity, hiI = e1.i; for (let i = e1.i; i < n1; i++) if (c1[i].h > hi) { hi = c1[i].h; hiI = i; }
    const origin = lows.filter((s) => s.i < e1.i).slice(-1)[0];
    if (!origin) why.push(`${x.L.m}: sem fundo de origem da perna`);
    else if (hiI > n1 - 3) why.push(`${x.L.m}: ainda no impulso (sem pullback)`);
    else {
      let pb = Infinity, pbI = hiI; for (let i = hiI + 1; i < n1; i++) if (c1[i].l < pb) { pb = c1[i].l; pbI = i; }
      const depth = (hi - pb) / (hi - origin.price);
      const ob = orderBlock(c1, origin.i, e1.i);
      const gaps = fvgs(c1, origin.i, hiI);
      const closesAfter = c1.slice(hiI + 1).map((k) => k.c);
      const obTap = !!ob && pb <= ob.hi + 0.1 * A && Math.min(...closesAfter) > ob.lo - 0.1 * A;          // tocou o OB e não fechou abaixo dele
      const gap = gaps.filter((g) => pb <= g.hi + 0.1 * A && Math.min(...closesAfter) > g.lo - 0.25 * A).sort((a, b) => b.hi - a.hi)[0];
      const trg = trigger15(x, c1[pbI].t);
      if (pb <= origin.price) why.push(`${x.L.m}: pullback perdeu o fundo de origem (estrutura invalidada)`);
      else if (depth < 0.25 && !obTap && !gap) why.push(`${x.L.m}: pullback raso, sem tocar OB/FVG`);
      else if (!obTap && !gap && Math.min(...closesAfter) < e1.level - 0.5 * A) why.push(`${x.L.m}: fechou de volta abaixo do nível rompido (rompimento falhou)`);
      else if (depth > 0.95) why.push(`${x.L.m}: pullback profundo demais`);
      else if (!(px < hi && px <= pb + 0.7 * (hi - pb))) why.push("preço já longe da zona (não persegue)");
      else if (!trg) why.push(`${x.L.m}: em pullback${obTap ? " no order block" : gap ? " no FVG" : ""} — aguardando BOS/CHOCH no ${x.L.l}`);
      else {
        const setup: SetupCode = obTap ? "ob_retest" : gap ? "fvg_retest" : "bos_pullback";
        const stopRef = Math.min(pb, obTap && ob ? ob.lo : gap ? Math.min(gap.lo, pb) : pb);
        const ev = [`${x.L.h}: estrutura ${htf}`, `${x.L.m}: ${e1.type} ${dir} em ${fmt(e1.level, inv)} (topos/fundos: ${lab})`,
          ...(obTap && ob ? [`${x.L.m}: pullback de ${(depth * 100).toFixed(0)}% até o order block ${fmt(ob.lo, inv)}–${fmt(ob.hi, inv)}`] : []),
          ...(gap ? [`${x.L.m}: ${obTap ? "confluência com" : "pullback até o"} FVG ${fmt(gap.lo, inv)}–${fmt(gap.hi, inv)}`] : []),
          ...(!obTap && !gap ? [`${x.L.m}: pullback de ${(depth * 100).toFixed(0)}% segurando acima do fundo ${fmt(origin.price, inv)} (HL)`] : []),
          `${x.L.l}: ${trg.type} ${dir} confirmado no fechamento (${fmt(trg.level, inv)})`];
        let q = 50 + (obTap ? 12 : 0) + (gap ? 8 : 0) + (obTap && gap ? 5 : 0) + (s1.zone === "discount" || depth >= 0.5 ? 5 : 0) + (s1.trend === "up" ? 5 : 0) + (e1.type === "CHOCH" ? 0 : 5);
        const proj = pb + (hi - origin.price);
        const sgl = finish(x, setup, px, stopRef, [hi, proj], q, ev, trg.closeAt, why); if (sgl) return sgl;
      }
    }
  }

  // ---- B: varrida de liquidez abaixo de fundo + CHOCH no 15m ----
  for (let i = n1 - 1; i >= Math.max(0, n1 - 8); i--) {
    const ref = lows.filter((s) => s.i + 3 < i).slice(-1)[0]; if (!ref) continue;
    if (c1[i].l < ref.price && c1[i].c > ref.price) {
      const trg = trigger15(x, c1[i].t); if (!trg || trg.type !== "CHOCH") { why.push(`${x.L.m}: varrida de fundo — aguardando CHOCH no ${x.L.l}`); break; }
      const eq = s1.equalLows.some((p) => Math.abs(p - ref.price) <= 0.3 * A);
      const ev = [`${x.L.m}: varrida abaixo do fundo ${fmt(ref.price, inv)} (pavio até ${fmt(c1[i].l, inv)}) e fechamento de volta acima${eq ? " — fundos iguais (liquidez)" : ""}`,
        `${x.L.l}: CHOCH ${dir} confirmado depois da varrida (${fmt(trg.level, inv)})`, `${x.L.h}: estrutura ${htf}`];
      const q = 45 + (eq ? 10 : 0) + (s1.zone === "discount" ? 10 : 0);
      return finish(x, "sweep_choch", px, c1[i].l, [], q, ev, trg.closeAt, why);
    }
  }
  return null;
}

/** Procura um setup confirmado agora. Retorna no máximo um sinal (o de maior qualidade entre compra e venda). */
export function detectSetup(input: SetupInput): SetupSignal | null { return explainSetup(input).signal; }

/** Igual a detectSetup, mas também diz em que ponto cada lado parou (diagnóstico com gráfico real). */
export function explainSetup({ c4, c1, c15, now = Date.now(), profile = DAY_PROFILE }: SetupInput): { signal: SetupSignal | null; long: string[]; short: string[] } {
  const k4 = closedOnly(c4, TF_MS[profile.tf[0]], now), k1 = closedOnly(c1, TF_MS[profile.tf[1]], now), k15 = closedOnly(c15, TF_MS[profile.tf[2]], now);
  const out: SetupSignal[] = []; const why = { long: [] as string[], short: [] as string[] };
  for (const inv of [false, true]) {
    const w = inv ? why.short : why.long;
    const x = build(inv ? invert(k4) : k4, inv ? invert(k1) : k1, inv ? invert(k15) : k15, inv, now, profile); if (!x) { w.push("dados insuficientes"); continue; }
    const s = longSide(x, w); if (s) out.push(s);
  }
  return { signal: out.sort((a, b) => b.quality - a.quality)[0] ?? null, ...why };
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
