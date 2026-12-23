import { atr, ema, lastFinite, rsi, volumeRatio } from "@/lib/engine/indicators";
import { swings, type Swing } from "@/lib/engine/structure";
import type { Candle, IntervalKey } from "@/lib/futures/market";

/** Leitura completa do gráfico que está na tela: estrutura (BOS/CHOCH), liquidez, FVG e uma ideia de trade condicional.
 *  Tudo sai das velas FECHADAS do próprio tempo gráfico; cada item tem o horário e o preço de onde veio, para ser desenhado no lugar exato. */
export type Side = "long" | "short";
/** Setups da casa (Método TRADEON, seção 5). Só há ideia de trade quando um deles está presente. */
export type Setup = "continuacao" | "reversao" | "lateral";
export const SETUP_LABEL: Record<Setup, string> = { continuacao: "Continuação após BOS", reversao: "Reversão por varrida + CHOCH", lateral: "Rompimento de lateral com reteste" };
/** Risco x retorno mínimo do método. */
export const MIN_RR = 2;
/** Depois da vela de confirmação a entrada fica um pouco mais longe do stop: aceita-se até este mínimo. */
export const MIN_RR_CONFIRMED = 1.5;
export type Regime = "alta" | "baixa" | "lateral" | "transição";
export interface Brk { kind: "BOS" | "CHOCH"; dir: "bull" | "bear"; price: number; t0: number; t1: number }
export interface Liq { side: "buy" | "sell"; price: number; t0: number; touches: number; sweptAt: number | null }
export interface Fvg { dir: "bull" | "bear"; top: number; bottom: number; t0: number; filledPct: number }
export interface Idea {
  side: Side; type: "limit" | "market"; entry: number; stop: number; target: number; rr: number; targetPct: number; stopPct: number;
  zone: { top: number; bottom: number; from: "fvg" | "level" }; partial: number | null; leverage: number; setup: Setup; counter: boolean;
  /** A última vela fechada já reagiu na zona? Sem isso o plano é esperar: entrar antes da confirmação perdeu bem mais no teste com velas reais. */
  confirmed: boolean;
}
export interface Section { title: string; text: string }
export interface ChartRead {
  symbol: string; interval: IntervalKey; htf: IntervalKey; tick: number; asOf: number; createdAt: number; candles: number; price: number;
  trend: "up" | "down" | "range"; htfTrend: "up" | "down" | "range" | null; atr: number; rsi: number | null; volRatio: number | null;
  range: { high: number; low: number; pct: number; zone: "premium" | "desconto" | "equilíbrio" };
  regime: Regime; confidence: "alta" | "média" | "baixa"; breaks: Brk[]; liquidity: Liq[]; fvgs: Fvg[]; idea: Idea | null; wait: string | null; favor: string[]; against: string[]; sections: Section[];
}
export const HTF: Record<IntervalKey, IntervalKey> = { "1": "15", "5": "60", "15": "240", "60": "240", "240": "D", D: "D" };
export const TF_LABEL: Record<IntervalKey, string> = { "1": "1m", "5": "5m", "15": "15m", "60": "1h", "240": "4h", D: "1D" };
const R = 3;                                                   // velas à direita para confirmar um topo/fundo
export const MIN_CANDLES = 60;

const dpOf = (tick: number) => { const s = tick.toFixed(12).replace(/0+$/, ""); return Math.max(0, s.length - s.indexOf(".") - 1); };
export const roundTick = (p: number, tick: number) => Number((Math.round(p / tick) * tick).toFixed(dpOf(tick)));

/** Rompimentos por FECHAMENTO além do último topo/fundo confirmado. BOS = a favor do movimento; CHOCH = primeiro rompimento contra, só alerta. */
export function findBreaks(c: Candle[], sw: Swing[]): { breaks: Brk[]; state: "up" | "down" | "range" } {
  const out: Brk[] = []; let state: "up" | "down" | "range" = "range", hi: Swing | null = null, lo: Swing | null = null, k = 0;
  const conf = [...sw].sort((a, b) => a.i - b.i);
  for (let i = 0; i < c.length; i++) {
    while (k < conf.length && conf[k].i + R <= i) { const s = conf[k++]; if (s.kind === "high") hi = s; else lo = s; }
    if (hi && c[i].c > hi.price) { out.push({ kind: state === "down" ? "CHOCH" : "BOS", dir: "bull", price: hi.price, t0: hi.t, t1: c[i].t }); state = "up"; hi = null; }
    else if (lo && c[i].c < lo.price) { out.push({ kind: state === "up" ? "CHOCH" : "BOS", dir: "bear", price: lo.price, t0: lo.t, t1: c[i].t }); state = "down"; lo = null; }
  }
  return { breaks: out, state };
}

/** Liquidez: topos (stops de venda e ordens de compra acima) e fundos ainda não tocados, e os que foram varridos (pavio passou, fechamento voltou). */
export function findLiquidity(c: Candle[], sw: Swing[], tol: number): Liq[] {
  const live: Liq[] = [], swept: Liq[] = [];
  for (const s of sw) {
    const up = s.kind === "high"; let hit = -1;
    for (let j = s.i + 1; j < c.length; j++) if (up ? c[j].h > s.price : c[j].l < s.price) { hit = j; break; }
    if (hit >= 0 && hit <= s.i + R) continue;
    const l: Liq = { side: up ? "buy" : "sell", price: s.price, t0: s.t, touches: 1, sweptAt: null };
    if (hit < 0) {                                              // níveis quase iguais viram um só, mais forte
      const same = live.find((x) => x.side === l.side && Math.abs(x.price - l.price) <= tol);
      if (same) { same.touches++; same.price = up ? Math.max(same.price, l.price) : Math.min(same.price, l.price); } else live.push(l);
    } else if (up ? c[hit].c < s.price : c[hit].c > s.price) swept.push({ ...l, sweptAt: c[hit].t });
  }
  return [...live, ...swept];
}

/** FVG: desequilíbrio de 3 velas (o pavio da 1ª não encosta no da 3ª). Só ficam os que ainda não foram totalmente preenchidos. */
export function findFvgs(c: Candle[], minSize: number): Fvg[] {
  const out: Fvg[] = [];
  for (let i = 2; i < c.length; i++) {
    const a = c[i - 2], b = c[i]; const bull = b.l > a.h, bear = b.h < a.l; if (!bull && !bear) continue;
    const top = bull ? b.l : a.l, bottom = bull ? a.h : b.h; const size = top - bottom; if (size < minSize) continue;
    let ext = bull ? top : bottom; for (let j = i + 1; j < c.length; j++) ext = bull ? Math.min(ext, c[j].l) : Math.max(ext, c[j].h);
    const filled = (bull ? top - ext : ext - bottom) / size; if (filled >= 1) continue;
    out.push({ dir: bull ? "bull" : "bear", top, bottom, t0: c[i - 1].t, filledPct: Math.round(Math.max(0, filled) * 100) });
  }
  return out;
}

export function trendOf(c: Candle[]): "up" | "down" | "range" {
  if (c.length < MIN_CANDLES) return "range"; const sw = swings(c as never, 3, R); const { state } = findBreaks(c, sw);
  const cl = c.map((x) => x.c), a = lastFinite(ema(cl, 20)), b = lastFinite(ema(cl, 50));
  return state === "up" && a > b ? "up" : state === "down" && a < b ? "down" : "range";
}

const tfl = (i: IntervalKey) => TF_LABEL[i];
const TREND = { up: "alta", down: "baixa", range: "lateral / sem direção clara" };
/** `candles` em ordem crescente; a última é a vela em formação (entra só como preço atual). `htf` idem, do tempo maior. */
export function readChart(o: { symbol: string; interval: IntervalKey; tick: number; candles: Candle[]; htf?: Candle[]; btc?: Candle[]; now?: number }): ChartRead | null {
  const all = o.candles; if (all.length < MIN_CANDLES + 1) return null;
  const c = all.slice(0, -1), n = c.length, price = all[all.length - 1].c, tick = o.tick || 0.01;
  const cl = c.map((x) => x.c), A = lastFinite(atr(c.map((x) => x.h), c.map((x) => x.l), cl)); if (!(A > 0) || !(price > 0)) return null;
  const fmt = (v: number) => v.toLocaleString("pt-BR", { minimumFractionDigits: dpOf(tick), maximumFractionDigits: dpOf(tick) });
  const pct = (v: number) => `${v >= 0 ? "+" : "−"}${Math.abs(v).toFixed(2).replace(".", ",")}%`;
  const sw = swings(c as never, 3, R), { breaks, state } = findBreaks(c, sw);
  const e20 = lastFinite(ema(cl, 20)), e50 = lastFinite(ema(cl, 50)), rs = lastFinite(rsi(cl)), vr = volumeRatio(all.map((x) => x.v));
  const trend = state === "up" && e20 > e50 ? "up" : state === "down" && e20 < e50 ? "down" : "range";
  const htf = HTF[o.interval], hasHtf = htf !== o.interval && !!o.htf && o.htf.length > MIN_CANDLES, htfTrend = hasHtf ? trendOf(o.htf!.slice(0, -1)) : null;
  const win = c.slice(-80), rh = Math.max(...win.map((x) => x.h)), rl = Math.min(...win.map((x) => x.l)), rp = rh > rl ? Math.min(100, Math.max(0, ((price - rl) / (rh - rl)) * 100)) : 50;
  const zone = rp > 60 ? "premium" : rp < 40 ? "desconto" : "equilíbrio";

  const tol = Math.max(0.15 * A, price * 0.0003), liqAll = findLiquidity(c, sw, tol);
  // o extremo da faixa recente conta mesmo antes de virar topo/fundo confirmado: é onde estão as ordens mais óbvias
  const ext = (up: boolean) => { const v = up ? rh : rl; if ((up ? v > price : v < price) && !liqAll.some((l) => !l.sweptAt && l.side === (up ? "buy" : "sell") && Math.abs(l.price - v) <= tol)) liqAll.push({ side: up ? "buy" : "sell", price: v, t0: win.find((x) => (up ? x.h : x.l) === v)!.t, touches: 1, sweptAt: null }); }; ext(true); ext(false);
  const above = liqAll.filter((l) => l.side === "buy" && !l.sweptAt && l.price > price).sort((a, b) => a.price - b.price);
  const below = liqAll.filter((l) => l.side === "sell" && !l.sweptAt && l.price < price).sort((a, b) => b.price - a.price);
  const swept = liqAll.filter((l) => l.sweptAt).sort((a, b) => b.sweptAt! - a.sweptAt!);
  const near = (z: { top: number; bottom: number }) => Math.min(Math.abs(z.top - price), Math.abs(z.bottom - price));
  const fv = findFvgs(c, 0.25 * A).filter((f) => (f.dir === "bull" ? f.bottom < price : f.top > price)).sort((a, b) => near(a) - near(b));
  const bulls = fv.filter((f) => f.dir === "bull"), bears = fv.filter((f) => f.dir === "bear");

  // MÉTODO TRADEON: a estrutura decide, de cima para baixo; indicador só confirma ou enfraquece.
  const lastBrk = breaks[breaks.length - 1] ?? null, brkI = lastBrk ? c.findIndex((x) => x.t === lastBrk.t1) : -1;
  const recentSweep = swept.find((s) => s.sweptAt! >= c[Math.max(0, n - 30)].t && (!lastBrk || (lastBrk.dir === "bull" ? s.side === "sell" : s.side === "buy"))) ?? null;
  const up2 = trend === "up", dn2 = trend === "down";
  const regime: Regime = lastBrk?.kind === "CHOCH" ? "transição" : up2 && htfTrend !== "down" ? "alta" : dn2 && htfTrend !== "up" ? "baixa" : trend === "range" ? "lateral" : "transição";
  let side: Side | null = null, setup: Setup | null = null, wait: string | null = null;
  if (lastBrk) {
    const L = lastBrk.dir === "bull", dirT = L ? "up" : "down", before = c.slice(Math.max(0, brkI - 30), brkI), bh = Math.max(...before.map((x) => x.h)), bl = Math.min(...before.map((x) => x.l));
    // C) lateral definida (30 velas em até 4,5 oscilações médias) e fechamento fora dela
    if (before.length >= 30 && bh - bl <= 4.5 * A && (L ? c[brkI].c > bh : c[brkI].c < bl) && n - brkI <= 30) setup = "lateral";
    // B) varrida de liquidez e, depois dela, rompimento na direção contrária à varrida
    else if (recentSweep && lastBrk.t1 >= recentSweep.sweptAt! && n - brkI <= 30 && breaks.some((x) => x.kind === "CHOCH" && x.dir === lastBrk.dir && x.t1 >= recentSweep.sweptAt!)) setup = "reversao";
    // A) BOS a favor, com o tempo maior na mesma direção
    else if (lastBrk.kind === "BOS" && trend === dirT && (hasHtf ? htfTrend === dirT : true)) setup = "continuacao";
    if (setup) side = L ? "long" : "short";
    else if (lastBrk.kind === "CHOCH") wait = `Houve um CHOCH de ${L ? "alta" : "baixa"} em ${fmt(lastBrk.price)}. É um alerta de virada, não uma confirmação: falta um BOS na nova direção.`;
    else if (hasHtf && htfTrend !== dirT) wait = `O ${tfl(o.interval)} aponta para ${L ? "alta" : "baixa"}, mas o ${tfl(htf)} ${htfTrend === "range" ? "está lateral" : `está em ${TREND[htfTrend!]}`}. O tempo maior prevalece.`;
    else wait = "A estrutura não está limpa o bastante para um setup de continuação.";
  } else wait = "Nenhum topo ou fundo foi rompido por fechamento: não há direção definida.";
  const d = side === "short" ? -1 : 1, bias = side === "short" ? "baixa" : "alta", counter = !!side && !!htfTrend && htfTrend === (side === "long" ? "down" : "up");

  let idea: Idea | null = null;
  if (side && setup) {
    const zones: Idea["zone"][] = (side === "long" ? bulls : bears).map((f) => ({ top: f.top, bottom: f.bottom, from: "fvg" as const }));
    const b = [...breaks].reverse().find((x) => x.dir === (side === "long" ? "bull" : "bear") && (side === "long" ? x.price < price : x.price > price));
    if (b) zones.push({ top: b.price + 0.15 * A, bottom: b.price - 0.15 * A, from: "level" }); if (setup === "lateral") zones.sort((x) => (x.from === "level" ? -1 : 1));
    // alvos: liquidez e estrutura deste tempo e do maior
    const hc = hasHtf ? o.htf!.slice(0, -1) : [], far = hasHtf ? findLiquidity(hc, swings(hc as never, 3, R), tol).filter((l) => !l.sweptAt && (l.side === "buy" ? l.price > Math.max(price, rh) : l.price < Math.min(price, rl))) : [];
    const tgt = [...(side === "long" ? above : below), ...far.filter((l) => l.side === (side === "long" ? "buy" : "sell"))].sort((x, y) => d * (x.price - y.price)); let bestRR = 0; const found: { i: Idea; goal: Liq }[] = [];
    for (const z of zones) {
      const mid = (z.top + z.bottom) / 2;
      if (side === "long" ? price < z.bottom : price > z.top) continue;
      if (Math.abs(price - mid) > 3.5 * A) continue;
      // confirmação: o preço tocou a zona nas últimas velas e a última fechada saiu dela a favor
      const lc = c[n - 1], out = side === "long" ? lc.c > z.top && lc.c > lc.o : lc.c < z.bottom && lc.c < lc.o, touched = c.slice(-4).some((x) => x.t > lastBrk!.t1 && (side === "long" ? x.l <= z.top : x.h >= z.bottom)), confirmed = out && touched && (side === "long" ? price > z.top : price < z.bottom);
      const entry = roundTick(confirmed ? price : side === "long" ? z.top : z.bottom, tick), min = confirmed ? MIN_RR_CONFIRMED : MIN_RR;
      // stop estrutural: além da zona e do último topo/fundo que sustenta a tese
      let edge = side === "long" ? z.bottom : z.top;
      const guard = sw.filter((s) => s.kind === (side === "long" ? "low" : "high") && (side === "long" ? s.price < edge && s.price > edge - 3 * A : s.price > edge && s.price < edge + 3 * A)).pop();
      if (guard) edge = guard.price;
      let stop = edge - d * 0.5 * A; if (Math.abs(entry - stop) < 1.2 * A) stop = entry - d * 1.2 * A; stop = roundTick(stop, tick);
      const risk = Math.abs(entry - stop); if (!(risk > 0) || stop <= 0 || risk / entry > 0.25) continue;
      let goal: Liq | null = null, partial: number | null = null;
      for (const l of tgt) { const r = (d * (l.price - entry)) / risk; if (r <= 0) continue; bestRR = Math.max(bestRR, r); if (r >= min) { goal = l; break; } if (r >= 1 && partial === null) partial = l.price; }
      if (!goal) continue; const target = roundTick(goal.price, tick); if (target <= 0) continue;
      const stopPct = (d * (stop - entry) * 100) / entry;
      found.push({ goal, i: { side, setup, counter, confirmed, type: confirmed ? "market" : "limit", entry, stop, target, rr: Math.round((Math.abs(target - entry) / risk) * 100) / 100, targetPct: (d * (target - entry) * 100) / entry, stopPct, zone: z,
        partial: partial === null ? null : roundTick(partial, tick), leverage: Math.max(1, Math.min(10, Math.floor(15 / Math.max(1.2, Math.abs(stopPct))))) } });
    }
    const pick = found.sort((x, y) => Math.abs(x.i.entry - price) - Math.abs(y.i.entry - price))[0]; idea = pick?.i ?? null;
    if (pick && !liqAll.includes(pick.goal)) (side === "long" ? above : below).push(pick.goal);
    if (!idea) wait = !zones.length || !bestRR ? `Há base para ${SETUP_LABEL[setup].toLowerCase()} de ${bias}, mas falta uma zona de reteste próxima e um alvo de liquidez à frente. Entrar agora seria perseguir o preço.`
      : `Há base para ${SETUP_LABEL[setup].toLowerCase()} de ${bias}, mas o alvo mais perto paga só ${bestRR.toFixed(1).replace(".", ",")} para 1 de risco. O mínimo do método é 2.`;
  }
  // Confirmações (nunca decidem) e o que reduz a confiança
  const favor: string[] = [], against: string[] = []; const put = (ok: boolean, t: string) => (ok ? favor : against).push(t);
  if (side) {
    const L = side === "long"; if (lastBrk) favor.push(`${lastBrk.kind} de ${bias} por fechamento em ${fmt(lastBrk.price)}`); if (setup === "reversao" && recentSweep) favor.push(`liquidez varrida em ${fmt(recentSweep.price)} antes da virada`);
    if (htfTrend) htfTrend === "range" ? against.push(`${tfl(htf)} está lateral, sem confirmar a direção`) : put(!counter, counter ? `operação contra a tendência do ${tfl(htf)}` : `${tfl(htf)} em tendência de ${TREND[htfTrend]}`);
    put(L === e20 > e50, `média de 20 ${e20 > e50 ? "acima" : "abaixo"} da de 50`); const ep = idea ? ((idea.entry - rl) / (rh - rl || 1)) * 100 : rp; if (ep < 45 || ep > 55) put(L === ep < 50, `entrada na região de ${ep < 50 ? "desconto" : "premium"} da faixa recente`);
    if (Number.isFinite(rs) && (rs > 72 || rs < 28)) put(L === rs < 50, `RSI em ${rs.toFixed(0)}, preço esticado para ${rs > 72 ? "cima" : "baixo"}`);
    if (brkI > 20) { const v = c.slice(brkI - 20, brkI).reduce((q, x) => q + x.v, 0) / 20; if (v > 0) { const k = c[brkI].v / v; if (k >= 1.3 || k < 0.8) put(k >= 1.3, `rompimento com ${k.toFixed(1).replace(".", ",")}x o volume médio`); } }
    if (o.btc && o.btc.length > MIN_CANDLES) { const bt = trendOf(o.btc.slice(0, -1)); if (bt !== "range") put(L === (bt === "up"), `BTC em ${TREND[bt]} no ${tfl(o.interval)}`); }
    if (idea?.zone.from === "level") against.push("o reteste é só no nível rompido, sem FVG para apoiar"); if (idea && idea.partial !== null) against.push(`há liquidez no meio do caminho, em ${fmt(idea.partial)}`);
  }
  const confidence = counter || against.length >= 4 ? "baixa" : against.length <= 1 && favor.length >= 4 ? "alta" : "média";

  // desenhos: só o que é recente e perto do preço, para o gráfico continuar legível
  const since = c[Math.max(0, n - 160)].t;
  const brOut = breaks.filter((x) => x.t1 >= since).slice(-5);
  const apart = (a: Liq[], k: number) => a.reduce<Liq[]>((o, l) => (o.length < k && o.every((x) => Math.abs(x.price - l.price) > 0.6 * A) ? [...o, l] : o), []);
  const liqOut = [...apart(above, 3), ...apart(below, 3), ...apart(swept.filter((s) => s.sweptAt! >= since), 2)]; const goal = idea && above.concat(below).find((l) => roundTick(l.price, tick) === idea!.target); if (goal && !liqOut.includes(goal)) liqOut.push(goal);
  const fvOut = [...bulls.slice(0, 2), ...bears.slice(0, 2)]; if (idea?.zone.from === "fvg" && !fvOut.some((f) => f.top === idea!.zone.top)) { const f = fv.find((x) => x.top === idea!.zone.top && x.bottom === idea!.zone.bottom); if (f) fvOut.push(f); }

  const tf = tfl(o.interval), S: Section[] = [], u = above[0], w = below[0];
  const hl = sw.filter((s) => s.label).slice(-4).map((s) => ({ HH: "topo mais alto (HH)", LH: "topo mais baixo (LH)", HL: "fundo mais alto (HL)", LL: "fundo mais baixo (LL)" })[s.label!]);
  S.push({ title: "Resumo", text: idea ? `${o.symbol} no ${tf}: regime de **${regime}**, viés de **${bias}**, confiança **${confidence}**. Setup: **${SETUP_LABEL[idea.setup]}**${counter ? " (contra-tendência)" : ""}.` : `${o.symbol} no ${tf}: regime de **${regime}**. Sem setup válido agora, a decisão é **aguardar**. ${wait}` });
  S.push({ title: "Estrutura por tempo", text: `${hasHtf ? `- **${tfl(htf)}** (direção): ${TREND[htfTrend!]}.\n` : ""}- **${tf}**: ${TREND[trend]}.${hl.length ? ` Últimos pontos: ${hl.join(", ")}.` : ""}${lastBrk ? ` Último evento: **${lastBrk.kind}** de ${lastBrk.dir === "bull" ? "alta" : "baixa"} em ${fmt(lastBrk.price)}${lastBrk.kind === "CHOCH" ? ", alerta de virada ainda não confirmado" : ""}.` : ""}` });
  const lv = (a: Liq[]) => a.slice(0, 3).map((l) => `${fmt(l.price)}${l.touches > 1 ? ` (${l.touches} toques)` : ""}`).join(", ");
  S.push({ title: "Liquidez", text: `${above.length ? `De compra, acima: ${lv(above)}.` : "Acima do preço não há topo pendente nas velas analisadas."} ${below.length ? `De venda, abaixo: ${lv(below)}.` : "Abaixo do preço não há fundo pendente nas velas analisadas."}${recentSweep ? ` O ${recentSweep.side === "sell" ? "fundo" : "topo"} em ${fmt(recentSweep.price)} foi varrido e o preço voltou.` : ""}` });
  const fz = (f: Fvg) => `${fmt(f.bottom)} a ${fmt(f.top)}${f.filledPct ? ` (${f.filledPct}% preenchido)` : ""}`;
  S.push({ title: "Desequilíbrios (FVG)", text: fvOut.length ? `${bulls.length ? `De alta: ${bulls.slice(0, 2).map(fz).join("; ")}.` : "Nenhum FVG de alta aberto abaixo do preço."} ${bears.length ? `De baixa: ${bears.slice(0, 2).map(fz).join("; ")}.` : "Nenhum FVG de baixa aberto acima do preço."}` : "Nenhum FVG relevante em aberto perto do preço." });
  S.push({ title: "Confirmações", text: `${favor.length ? `Reforçam: ${favor.join("; ")}. ` : ""}Preço em ${rp.toFixed(0)}% da faixa recente (${fmt(rl)} a ${fmt(rh)}), região de **${zone}**.${Number.isFinite(rs) ? ` RSI em ${rs.toFixed(0)}.` : ""} Oscilação média por vela: ${fmt(A)}.` });
  if (u || w) S.push({ title: "Cenários", text: `${u ? `- **Alta:** fechamento de ${tf} acima de ${fmt(u.price)}${w ? `; perde a validade abaixo de ${fmt(w.price)}` : ""}.` : ""}\n${w ? `- **Baixa:** fechamento de ${tf} abaixo de ${fmt(w.price)}${u ? `; perde a validade acima de ${fmt(u.price)}` : ""}.` : ""}`.trim() });
  if (idea) {
    const trig = idea.side === "long" ? idea.zone.top : idea.zone.bottom, dirw = idea.side === "long" ? "acima" : "abaixo";
    S.push({ title: "Plano", text: `**${SETUP_LABEL[idea.setup]}.** ${idea.confirmed ? `A última vela de ${tf} tocou a zona de ${fmt(idea.zone.bottom)} a ${fmt(idea.zone.top)} e fechou ${dirw} dela: a entrada está confirmada, perto de ${fmt(idea.entry)}.` : `Esperar o preço tocar a zona de ${fmt(idea.zone.bottom)} a ${fmt(idea.zone.top)} e uma vela de ${tf} fechar ${dirw} de ${fmt(trig)}. Só então entrar.`} Stop em ${fmt(idea.stop)} (${pct(idea.stopPct)}), alvo na liquidez de ${fmt(idea.target)} (${pct(idea.targetPct)}). Risco/retorno de ${idea.rr.toFixed(2).replace(".", ",")}. Risco sugerido: 0,5% a 1% do capital.` });
    S.push({ title: "Contra a tese", text: `${against.length ? `${against.join("; ")}.` : "Nenhum sinal contrário relevante nesta leitura, o que não elimina o risco."} A ideia deixa de valer se uma vela de ${tf} fechar ${idea.side === "long" ? "abaixo" : "acima"} de ${fmt(idea.stop)}${!idea.confirmed ? ` ou se o preço chegar a ${fmt(idea.target)} sem passar pela entrada` : ""}.` });
    S.push({ title: "Decisão", text: idea.confirmed ? `**${idea.side === "long" ? "Comprar" : "Vender"}:** a confirmação já apareceu.` : `**${idea.side === "long" ? "Comprar" : "Vender"} na confirmação:** ainda não aconteceu. Por enquanto, esperar.` });
  } else S.push({ title: "Decisão", text: `**Aguardar.** ${wait}` });
  const cap = (t: string) => t.charAt(0).toUpperCase() + t.slice(1);
  return { symbol: o.symbol, interval: o.interval, htf, tick, asOf: all[all.length - 1].t, createdAt: o.now ?? Date.now(), candles: n, price, trend, htfTrend, atr: A, rsi: Number.isFinite(rs) ? rs : null, volRatio: Number.isFinite(vr) ? vr : null,
    range: { high: rh, low: rl, pct: rp, zone }, regime, confidence, breaks: brOut, liquidity: liqOut, fvgs: fvOut, idea, wait, favor, against: [...new Set(against)], sections: S.map((s) => ({ title: s.title, text: cap(s.text) })) };
}

/** A ideia ainda vale com o preço de agora? */
export function ideaState(i: Idea, price: number | null | undefined): "ok" | "stopped" | "target" {
  if (!price) return "ok"; const d = i.side === "long" ? 1 : -1;
  return d * (price - i.stop) <= 0 ? "stopped" : d * (price - i.target) >= 0 ? "target" : "ok";
}

/** Roteiro da animação: cada fase começa num instante (ms). A tela de passos e o desenho seguem o mesmo relógio. */
export interface Phase { id: "read" | "structure" | "liquidity" | "fvg" | "idea" | "history" | "done"; at: number; label: string; done: string }
/** Relógio do desenho ao vivo (ms). */
export const LIVE = { read: 0, structure: 1500, liquidity: 3700, fvg: 5700, box: 7400, path: 8900, end: 10_900, over: 11_700 } as const;
export function phases(r: ChartRead, h?: { bars: number; all: { n: number } } | null): Phase[] {
  const p: Phase[] = [{ id: "read", at: 0, label: "Lendo as velas", done: `Leu ${r.candles} velas de ${TF_LABEL[r.interval]}${r.htfTrend ? ` e o ${TF_LABEL[r.htf]}` : ""}` }];
  p.push({ id: "structure", at: LIVE.structure, label: "Marcando a estrutura", done: r.breaks.length ? `Marcou ${r.breaks.length} ${r.breaks.length > 1 ? "rompimentos" : "rompimento"} de estrutura` : "Não encontrou rompimento recente" });
  p.push({ id: "liquidity", at: LIVE.liquidity, label: "Procurando liquidez", done: `Marcou ${r.liquidity.length} ${r.liquidity.length === 1 ? "nível" : "níveis"} de liquidez` });
  p.push({ id: "fvg", at: LIVE.fvg, label: "Procurando desequilíbrios", done: r.fvgs.length ? `Marcou ${r.fvgs.length} FVG` : "Nenhum FVG aberto perto do preço" });
  p.push({ id: "idea", at: LIVE.box, label: "Montando a ideia de trade", done: r.idea ? `Desenhou um ${r.idea.side.toUpperCase()} de ${r.idea.rr.toFixed(2).replace(".", ",")} para 1` : "Sem trade bom agora: aguardar" });
  const at = r.idea ? LIVE.end : LIVE.box + 900;
  if (h) p.push({ id: "history", at, label: "Testando a regra no histórico", done: `Testou a regra em ${h.bars.toLocaleString("pt-BR")} velas: ${h.all.n} trades` });
  p.push({ id: "done", at: at + (h ? 1600 : 0), label: "", done: "" });
  return p;
}

/** Remove da resposta livre toda frase com um preço que não está na leitura (o modelo não pode inventar nível). */
export function keepKnownNumbers(text: string, r: ChartRead): string {
  const known = [r.price, r.atr, r.range.high, r.range.low, ...r.breaks.map((b) => b.price), ...r.liquidity.map((l) => l.price), ...r.fvgs.flatMap((f) => [f.top, f.bottom]), ...(r.idea ? [r.idea.entry, r.idea.stop, r.idea.target, r.idea.zone.top, r.idea.zone.bottom, ...(r.idea.partial === null ? [] : [r.idea.partial])] : [])];
  const lo = r.price * 0.5, hi = r.price * 2;
  const val = (s: string) => (/,\d+$/.test(s) ? Number(s.replace(/\./g, "").replace(",", ".")) : /^\d{1,3}(\.\d{3})+$/.test(s) && r.price >= 1000 ? Number(s.replace(/\./g, "")) : Number(s.replace(/,/g, "")));
  const ok = (sent: string) => (sent.replace(/\d[\d.,]*\s*(%|x\b|R\b|para 1|velas|trades|vezes)/g, "").replace(/(R:R|retorno)[^\d]{0,8}\d[\d.,]*/gi, "").match(/\d+(?:[.,]\d+)*/g) ?? []).every((m) => { const v = val(m); return !(v >= lo && v <= hi) || (r.price < 100 && Number.isInteger(v)) || known.some((k) => Math.abs(k - v) <= Math.max(k * 0.0005, r.tick)); });
  return text.split("\n").map((l) => l.split(/(?<=[.!?;])\s+(?=[^\d])/).filter(ok).join(" ")).filter((l, i, a) => l.trim() !== "" || (a[i - 1] ?? "").trim() !== "").join("\n").replace(/^\s*[-*•]\s*$/gm, "").trim();
}

/** Resposta sem IA externa: escolhe as partes da leitura que tratam do que foi perguntado. Grátis e sem limite. */
export function answerLocal(q: string, r: ChartRead): string {
  const s = q.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, ""), get = (...t: string[]) => r.sections.filter((x) => t.includes(x.title)).map((x) => `**${x.title}.** ${x.text}`);
  const dp = dpOf(r.tick), f = (v: number) => v.toLocaleString("pt-BR", { minimumFractionDigits: dp, maximumFractionDigits: dp }), i = r.idea, out: string[] = [];
  if (/liquid|\bbsl\b|\bssl\b|varrid/.test(s)) out.push("Liquidez são pontos onde costuma haver muita ordem parada: stops e entradas logo acima de topos e abaixo de fundos. O preço tende a buscar essas regiões.", ...get("Liquidez"));
  if (/\bfvg|desequil|gap|imbalance/.test(s)) out.push("FVG é uma faixa que o preço atravessou rápido demais, deixando um vazio entre três velas. Muitas vezes ele volta para preenchê-la.", ...get("Desequilíbrios (FVG)"));
  if (/\bbos\b|choch|\bmss\b|estrutura|tendenc/.test(s)) out.push("BOS é um fechamento além do último topo ou fundo, a favor do movimento. CHOCH é o primeiro rompimento contra ele: um alerta de virada, que só se confirma com um BOS na nova direção.", ...get("Estrutura por tempo"));
  if (/stop/.test(s)) out.push(i ? `O stop está em ${f(i.stop)}, além da zona de entrada (${f(i.zone.bottom)} a ${f(i.zone.top)}) e com uma folga para o ruído normal das velas. Se o preço chegar lá, o motivo da entrada deixou de existir.` : "Não há stop porque não há trade: a leitura agora é aguardar.");
  if (/alvo|take|\btp\b|\brr\b|r:r|retorno/.test(s)) out.push(i ? `O alvo está em ${f(i.target)}, o primeiro ponto de liquidez que paga pelo menos 2 para 1. O risco/retorno é de ${i.rr.toFixed(2).replace(".", ",")}.` : "Não há alvo porque não há trade: a leitura agora é aguardar.");
  if (/cancel|invalid|errad|risco|contra|perig/.test(s)) out.push(...get("Contra a tese", "Cenários", "Decisão"));
  if (/entrad|compr|vend|long|short|plano|trade|esper|aguard|agora|hora/.test(s) && !out.length) out.push(...get("Resumo", "Plano", "Decisão"));
  if (!out.length) out.push(...get("Resumo", "Estrutura por tempo", "Cenários", "Plano"));
  return out.join("\n\n");
}
