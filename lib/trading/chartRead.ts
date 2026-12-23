import { atr, ema, lastFinite, rsi, volumeRatio } from "@/lib/engine/indicators";
import { swings, type Swing } from "@/lib/engine/structure";
import type { Candle, IntervalKey } from "@/lib/futures/market";

/** Leitura completa do gráfico que está na tela: estrutura (BOS/MSS), liquidez, FVG e uma ideia de trade condicional.
 *  Tudo sai das velas FECHADAS do próprio tempo gráfico; cada item tem o horário e o preço de onde veio, para ser desenhado no lugar exato. */
export type Side = "long" | "short";
export interface Brk { kind: "BOS" | "MSS"; dir: "bull" | "bear"; price: number; t0: number; t1: number }
export interface Liq { side: "buy" | "sell"; price: number; t0: number; touches: number; sweptAt: number | null }
export interface Fvg { dir: "bull" | "bear"; top: number; bottom: number; t0: number; filledPct: number }
export interface Idea {
  side: Side; type: "limit" | "market"; entry: number; stop: number; target: number; rr: number; targetPct: number; stopPct: number;
  zone: { top: number; bottom: number; from: "fvg" | "level" }; partial: number | null; projected: boolean; leverage: number;
}
export interface Section { title: string; text: string }
export interface ChartRead {
  symbol: string; interval: IntervalKey; htf: IntervalKey; tick: number; asOf: number; createdAt: number; candles: number; price: number;
  trend: "up" | "down" | "range"; htfTrend: "up" | "down" | "range" | null; atr: number; rsi: number | null; volRatio: number | null;
  range: { high: number; low: number; pct: number; zone: "premium" | "desconto" | "equilíbrio" };
  breaks: Brk[]; liquidity: Liq[]; fvgs: Fvg[]; idea: Idea | null; wait: string | null; favor: string[]; against: string[]; sections: Section[];
}
export const HTF: Record<IntervalKey, IntervalKey> = { "1": "15", "5": "60", "15": "240", "60": "240", "240": "D", D: "D" };
export const TF_LABEL: Record<IntervalKey, string> = { "1": "1m", "5": "5m", "15": "15m", "60": "1h", "240": "4h", D: "1D" };
const R = 3;                                                   // velas à direita para confirmar um topo/fundo
export const MIN_CANDLES = 60;

const dpOf = (tick: number) => { const s = tick.toFixed(12).replace(/0+$/, ""); return Math.max(0, s.length - s.indexOf(".") - 1); };
export const roundTick = (p: number, tick: number) => Number((Math.round(p / tick) * tick).toFixed(dpOf(tick)));

/** Rompimentos por FECHAMENTO além do último topo/fundo confirmado. BOS = a favor do movimento; MSS = virada. */
export function findBreaks(c: Candle[], sw: Swing[]): { breaks: Brk[]; state: "up" | "down" | "range" } {
  const out: Brk[] = []; let state: "up" | "down" | "range" = "range", hi: Swing | null = null, lo: Swing | null = null, k = 0;
  const conf = [...sw].sort((a, b) => a.i - b.i);
  for (let i = 0; i < c.length; i++) {
    while (k < conf.length && conf[k].i + R <= i) { const s = conf[k++]; if (s.kind === "high") hi = s; else lo = s; }
    if (hi && c[i].c > hi.price) { out.push({ kind: state === "down" ? "MSS" : "BOS", dir: "bull", price: hi.price, t0: hi.t, t1: c[i].t }); state = "up"; hi = null; }
    else if (lo && c[i].c < lo.price) { out.push({ kind: state === "up" ? "MSS" : "BOS", dir: "bear", price: lo.price, t0: lo.t, t1: c[i].t }); state = "down"; lo = null; }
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

const TREND = { up: "alta", down: "baixa", range: "lateral / sem direção clara" };
/** `candles` em ordem crescente; a última é a vela em formação (entra só como preço atual). `htf` idem, do tempo maior. */
export function readChart(o: { symbol: string; interval: IntervalKey; tick: number; candles: Candle[]; htf?: Candle[]; now?: number }): ChartRead | null {
  const all = o.candles; if (all.length < MIN_CANDLES + 1) return null;
  const c = all.slice(0, -1), n = c.length, price = all[all.length - 1].c, tick = o.tick || 0.01;
  const cl = c.map((x) => x.c), A = lastFinite(atr(c.map((x) => x.h), c.map((x) => x.l), cl)); if (!(A > 0) || !(price > 0)) return null;
  const fmt = (v: number) => v.toLocaleString("pt-BR", { minimumFractionDigits: dpOf(tick), maximumFractionDigits: dpOf(tick) });
  const pct = (v: number) => `${v >= 0 ? "+" : "−"}${Math.abs(v).toFixed(2).replace(".", ",")}%`;
  const sw = swings(c as never, 3, R), { breaks, state } = findBreaks(c, sw);
  const e20 = lastFinite(ema(cl, 20)), e50 = lastFinite(ema(cl, 50)), rs = lastFinite(rsi(cl)), vr = volumeRatio(all.map((x) => x.v));
  const trend = state === "up" && e20 > e50 ? "up" : state === "down" && e20 < e50 ? "down" : "range";
  const htf = HTF[o.interval], hasHtf = htf !== o.interval && !!o.htf && o.htf.length > MIN_CANDLES, htfTrend = hasHtf ? trendOf(o.htf!.slice(0, -1)) : null;
  const win = c.slice(-80), rh = Math.max(...win.map((x) => x.h)), rl = Math.min(...win.map((x) => x.l)), rp = rh > rl ? ((price - rl) / (rh - rl)) * 100 : 50;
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

  // Direção: soma de fatores independentes; o motivo de cada um vira "a favor" ou "contra".
  const recentSweep = swept.find((s) => s.sweptAt! >= c[Math.max(0, n - 12)].t) ?? null; const lastBrk = breaks[breaks.length - 1] ?? null;
  const F: { w: number; txt: string }[] = [];
  if (lastBrk) F.push({ w: lastBrk.dir === "bull" ? 2 : -2, txt: `último rompimento foi um ${lastBrk.kind} de ${lastBrk.dir === "bull" ? "alta" : "baixa"} em ${fmt(lastBrk.price)}` });
  F.push({ w: e20 > e50 ? 1 : -1, txt: `média de 20 ${e20 > e50 ? "acima" : "abaixo"} da de 50` });
  if (htfTrend && htfTrend !== "range") F.push({ w: htfTrend === "up" ? 2 : -2, txt: `${TF_LABEL[htf]} em tendência de ${TREND[htfTrend]}` });
  if (recentSweep) F.push({ w: recentSweep.side === "sell" ? 1 : -1, txt: `liquidez ${recentSweep.side === "sell" ? "de venda (fundo)" : "de compra (topo)"} varrida em ${fmt(recentSweep.price)} há pouco` });
  if (zone !== "equilíbrio") F.push({ w: zone === "desconto" ? 1 : -1, txt: `preço na região de ${zone} da faixa recente` });
  if (Number.isFinite(rs) && (rs > 72 || rs < 28)) F.push({ w: rs > 72 ? -1 : 1, txt: `RSI em ${rs.toFixed(0)}, ${rs > 72 ? "esticado para cima" : "esticado para baixo"}` });
  const score = F.reduce((s, f) => s + f.w, 0); const side: Side | null = score >= 2 ? "long" : score <= -2 ? "short" : null; const d = side === "short" ? -1 : 1;

  let idea: Idea | null = null, wait: string | null = null;
  if (!side) wait = "Os sinais estão divididos: não há direção com vantagem clara neste tempo gráfico.";
  else {
    const zones: Idea["zone"][] = (side === "long" ? bulls : bears).map((f) => ({ top: f.top, bottom: f.bottom, from: "fvg" as const }));
    const b = [...breaks].reverse().find((x) => x.dir === (side === "long" ? "bull" : "bear") && (side === "long" ? x.price < price : x.price > price));
    if (b) zones.push({ top: b.price + 0.15 * A, bottom: b.price - 0.15 * A, from: "level" });
    const tgt = side === "long" ? above : below; let bestRR = 0; const found: Idea[] = [];
    for (const z of zones) {
      const mid = (z.top + z.bottom) / 2, inside = side === "long" ? price <= mid : price >= mid;
      if (side === "long" ? price < z.bottom : price > z.top) continue;
      const entry = roundTick(inside ? price : mid, tick); if (Math.abs(price - entry) > 3.5 * A) continue;
      // stop além da zona e do último topo/fundo que a protege
      let edge = side === "long" ? z.bottom : z.top;
      const guard = sw.filter((s) => s.kind === (side === "long" ? "low" : "high") && (side === "long" ? s.price < edge && s.price > edge - 2 * A : s.price > edge && s.price < edge + 2 * A)).pop();
      if (guard) edge = guard.price;
      let stop = edge - d * 0.2 * A; if (Math.abs(entry - stop) < 0.6 * A) stop = entry - d * 0.6 * A; stop = roundTick(stop, tick);
      const risk = Math.abs(entry - stop); if (!(risk > 0) || stop <= 0 || risk / entry > 0.25) continue;
      let target: number | null = null, partial: number | null = null, projected = false;
      for (const l of tgt) { const r = (d * (l.price - entry)) / risk; if (r <= 0) continue; bestRR = Math.max(bestRR, r); if (r >= 1.5) { target = l.price; break; } if (r >= 0.8 && partial === null) partial = l.price; }
      // sem topo/fundo à frente (preço em região nova): alvo por projeção, e isso é dito
      if (target === null && !tgt.length) { target = entry + d * 2 * risk; projected = true; }
      if (target === null) continue; target = roundTick(target, tick); if (target <= 0) continue;
      const stopPct = (d * (stop - entry) * 100) / entry;
      idea = { side, type: inside ? "market" : "limit", entry, stop, target, rr: Math.round((Math.abs(target - entry) / risk) * 100) / 100, targetPct: (d * (target - entry) * 100) / entry, stopPct, zone: z,
        partial: partial === null ? null : roundTick(partial, tick), projected, leverage: Math.max(1, Math.min(10, Math.floor(15 / Math.max(1.2, Math.abs(stopPct))))) };
      found.push(idea);
    }
    idea = found.sort((x, y) => Math.abs(x.entry - price) - Math.abs(y.entry - price))[0] ?? null;
    if (!idea) wait = !zones.length || !bestRR ? `O viés é de ${side === "long" ? "alta" : "baixa"}, mas não há uma zona de entrada próxima e limpa. Entrar agora seria perseguir o preço.`
      : `O viés é de ${side === "long" ? "alta" : "baixa"}, mas o alvo mais perto paga só ${bestRR.toFixed(1).replace(".", ",")} para 1 de risco (mínimo: 1,5).`;
  }
  const favor = F.filter((f) => f.w * (side ? d : 1) > 0).map((f) => f.txt), against = F.filter((f) => f.w * (side ? d : 1) < 0).map((f) => f.txt);
  if (htfTrend === "range") against.push(`${TF_LABEL[htf]} está lateral, sem confirmar a direção`);
  if (idea?.projected) against.push(`não há ${idea.side === "long" ? "topo" : "fundo"} anterior no caminho: o alvo é uma projeção de 2 para 1`);
  if (idea?.zone.from === "level") against.push("a entrada é no reteste do nível rompido, sem FVG próximo para apoiar");
  if (idea && idea.partial !== null) against.push(`há liquidez no meio do caminho, em ${fmt(idea.partial)}`);

  // desenhos: só o que é recente e perto do preço, para o gráfico continuar legível
  const since = c[Math.max(0, n - 160)].t;
  const brOut = breaks.filter((x) => x.t1 >= since).slice(-5);
  const apart = (a: Liq[], k: number) => a.reduce<Liq[]>((o, l) => (o.length < k && o.every((x) => Math.abs(x.price - l.price) > 0.6 * A) ? [...o, l] : o), []);
  const liqOut = [...apart(above, 3), ...apart(below, 3), ...apart(swept.filter((s) => s.sweptAt! >= since), 2)]; const goal = idea && !idea.projected && above.concat(below).find((l) => roundTick(l.price, tick) === idea!.target); if (goal && !liqOut.includes(goal)) liqOut.push(goal);
  const fvOut = [...bulls.slice(0, 2), ...bears.slice(0, 2)]; if (idea?.zone.from === "fvg" && !fvOut.some((f) => f.top === idea!.zone.top)) { const f = fv.find((x) => x.top === idea!.zone.top && x.bottom === idea!.zone.bottom); if (f) fvOut.push(f); }

  const tf = TF_LABEL[o.interval], cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1), S: Section[] = [];
  const hl = sw.filter((s) => s.label).slice(-4).map((s) => ({ HH: "topo mais alto", LH: "topo mais baixo", HL: "fundo mais alto", LL: "fundo mais baixo" })[s.label!]);
  S.push({ title: "Resumo", text: idea ? `${o.symbol} no ${tf} tem viés de **${side === "long" ? "alta" : "baixa"}**. A ideia é um **${idea.side.toUpperCase()}** em ${fmt(idea.entry)}, com stop em ${fmt(idea.stop)} e alvo em ${fmt(idea.target)}.` : `${o.symbol} no ${tf}: a leitura agora é **aguardar**. ${wait}` });
  S.push({ title: "Estrutura", text: `Estrutura de ${TREND[trend]}.${hl.length ? ` Últimos movimentos: ${hl.join(", ")}.` : ""}${lastBrk ? ` O último rompimento por fechamento foi um **${lastBrk.kind}** de ${lastBrk.dir === "bull" ? "alta" : "baixa"} em ${fmt(lastBrk.price)}${lastBrk.kind === "MSS" ? ", sinal de possível virada" : ", a favor do movimento"}.` : " Nenhum topo ou fundo foi rompido por fechamento."}` });
  const lv = (a: Liq[]) => a.slice(0, 3).map((l) => `${fmt(l.price)}${l.touches > 1 ? ` (${l.touches} toques)` : ""}`).join(", ");
  S.push({ title: "Liquidez", text: `${above.length ? `De compra, acima: ${lv(above)}.` : "Acima do preço não há topo pendente nas velas analisadas."} ${below.length ? `De venda, abaixo: ${lv(below)}.` : "Abaixo do preço não há fundo pendente nas velas analisadas."}${recentSweep ? ` O ${recentSweep.side === "sell" ? "fundo" : "topo"} em ${fmt(recentSweep.price)} foi varrido e o preço voltou.` : ""}` });
  const fz = (f: Fvg) => `${fmt(f.bottom)} a ${fmt(f.top)}${f.filledPct ? ` (${f.filledPct}% preenchido)` : ""}`;
  S.push({ title: "Desequilíbrios (FVG)", text: fvOut.length ? `${bulls.length ? `De alta: ${bulls.slice(0, 2).map(fz).join("; ")}.` : "Nenhum FVG de alta aberto abaixo do preço."} ${bears.length ? `De baixa: ${bears.slice(0, 2).map(fz).join("; ")}.` : "Nenhum FVG de baixa aberto acima do preço."}` : "Nenhum FVG relevante em aberto perto do preço." });
  S.push({ title: "Região e contexto", text: `O preço está em ${rp.toFixed(0)}% da faixa recente (${fmt(rl)} a ${fmt(rh)}), região de **${zone}**.${htfTrend ? ` No ${TF_LABEL[htf]}, a tendência é de ${TREND[htfTrend]}.` : ""}${Number.isFinite(rs) ? ` RSI em ${rs.toFixed(0)}.` : ""}${Number.isFinite(vr) ? ` A última vela fechada teve ${vr.toFixed(1).replace(".", ",")}x o volume médio.` : ""} Oscilação média por vela: ${fmt(A)}.` });
  if (favor.length || against.length) S.push({ title: side ? "A favor e contra" : "Sinais divididos", text: `${favor.length ? `**${side ? "A favor" : "Alta"}:** ${favor.join("; ")}.` : ""}${against.length ? `\n\n**${side ? "Contra" : "Baixa"}:** ${against.join("; ")}.` : ""}`.trim() });
  if (idea) {
    S.push({ title: "Plano", text: `${idea.type === "limit" ? `Esperar o preço voltar à zona de ${fmt(idea.zone.bottom)} a ${fmt(idea.zone.top)} e entrar em ${fmt(idea.entry)}.` : `O preço já está na zona de ${fmt(idea.zone.bottom)} a ${fmt(idea.zone.top)}; a entrada é a mercado, perto de ${fmt(idea.entry)}.`} Stop em ${fmt(idea.stop)} (${pct(idea.stopPct * 1)}) e alvo em ${fmt(idea.target)} (${pct(idea.targetPct)}): risco/retorno de ${idea.rr.toFixed(2).replace(".", ",")}.` });
    S.push({ title: "O que cancela a ideia", text: `Uma vela de ${tf} fechando ${idea.side === "long" ? "abaixo" : "acima"} de ${fmt(idea.stop)}${idea.type === "limit" ? `, ou o preço chegar a ${fmt(idea.target)} sem passar pela entrada` : ""}.` });
  } else { const u = above[0], w = below[0]; if (u || w) S.push({ title: "O que esperar", text: `${u ? `Fechamento de ${tf} acima de ${fmt(u.price)} abre espaço para alta.` : ""} ${w ? `Fechamento abaixo de ${fmt(w.price)} abre espaço para baixa.` : ""} Analise de novo quando um dos dois acontecer.`.trim() }); }
  return { symbol: o.symbol, interval: o.interval, htf, tick, asOf: all[all.length - 1].t, createdAt: o.now ?? Date.now(), candles: n, price, trend, htfTrend, atr: A, rsi: Number.isFinite(rs) ? rs : null, volRatio: Number.isFinite(vr) ? vr : null,
    range: { high: rh, low: rl, pct: rp, zone }, breaks: brOut, liquidity: liqOut, fvgs: fvOut, idea, wait, favor, against: [...new Set(against)], sections: S.map((s) => ({ title: s.title, text: cap(s.text) })) };
}

/** A ideia ainda vale com o preço de agora? */
export function ideaState(i: Idea, price: number | null | undefined): "ok" | "stopped" | "target" {
  if (!price) return "ok"; const d = i.side === "long" ? 1 : -1;
  return d * (price - i.stop) <= 0 ? "stopped" : d * (price - i.target) >= 0 ? "target" : "ok";
}

/** Roteiro da animação: cada fase começa num instante (ms). A tela de passos e o desenho seguem o mesmo relógio. */
export interface Phase { id: "read" | "structure" | "liquidity" | "fvg" | "idea" | "done"; at: number; label: string; done: string }
/** Relógio do desenho ao vivo (ms). */
export const LIVE = { read: 0, structure: 1500, liquidity: 3700, fvg: 5700, box: 7400, path: 8900, end: 10_900, over: 11_700 } as const;
export function phases(r: ChartRead): Phase[] {
  const p: Phase[] = [{ id: "read", at: 0, label: "Lendo as velas", done: `Leu ${r.candles} velas de ${TF_LABEL[r.interval]}${r.htfTrend ? ` e o ${TF_LABEL[r.htf]}` : ""}` }];
  p.push({ id: "structure", at: LIVE.structure, label: "Marcando a estrutura", done: r.breaks.length ? `Marcou ${r.breaks.length} ${r.breaks.length > 1 ? "rompimentos" : "rompimento"} de estrutura` : "Não encontrou rompimento recente" });
  p.push({ id: "liquidity", at: LIVE.liquidity, label: "Procurando liquidez", done: `Marcou ${r.liquidity.length} ${r.liquidity.length === 1 ? "nível" : "níveis"} de liquidez` });
  p.push({ id: "fvg", at: LIVE.fvg, label: "Procurando desequilíbrios", done: r.fvgs.length ? `Marcou ${r.fvgs.length} FVG` : "Nenhum FVG aberto perto do preço" });
  p.push({ id: "idea", at: LIVE.box, label: "Montando a ideia de trade", done: r.idea ? `Desenhou um ${r.idea.side.toUpperCase()} de ${r.idea.rr.toFixed(2).replace(".", ",")} para 1` : "Sem trade bom agora: aguardar" });
  p.push({ id: "done", at: r.idea ? LIVE.end : LIVE.box + 900, label: "", done: "" });
  return p;
}

/** Remove da resposta livre toda frase com um preço que não está na leitura (o modelo não pode inventar nível). */
export function keepKnownNumbers(text: string, r: ChartRead): string {
  const known = [r.price, r.atr, r.range.high, r.range.low, ...r.breaks.map((b) => b.price), ...r.liquidity.map((l) => l.price), ...r.fvgs.flatMap((f) => [f.top, f.bottom]), ...(r.idea ? [r.idea.entry, r.idea.stop, r.idea.target, r.idea.zone.top, r.idea.zone.bottom, ...(r.idea.partial === null ? [] : [r.idea.partial])] : [])];
  const lo = r.price * 0.5, hi = r.price * 2;
  const val = (s: string) => (/,\d+$/.test(s) ? Number(s.replace(/\./g, "").replace(",", ".")) : /^\d{1,3}(\.\d{3})+$/.test(s) && r.price >= 1000 ? Number(s.replace(/\./g, "")) : Number(s.replace(/,/g, "")));
  const ok = (sent: string) => (sent.replace(/\d[\d.,]*\d?\s*(%|x\b)/g, "").match(/\d+(?:[.,]\d+)*/g) ?? []).every((m) => { const v = val(m); return !(v >= lo && v <= hi) || (r.price < 100 && Number.isInteger(v)) || known.some((k) => Math.abs(k - v) <= Math.max(k * 0.0005, r.tick)); });
  return text.split("\n").map((l) => l.split(/(?<=[.!?;])\s+(?=[^\d])/).filter(ok).join(" ")).filter((l, i, a) => l.trim() !== "" || (a[i - 1] ?? "").trim() !== "").join("\n").replace(/^\s*[-*•]\s*$/gm, "").trim();
}

/** Resposta sem IA externa: escolhe as partes da leitura que tratam do que foi perguntado. Grátis e sem limite. */
export function answerLocal(q: string, r: ChartRead): string {
  const s = q.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, ""), get = (...t: string[]) => r.sections.filter((x) => t.includes(x.title)).map((x) => `**${x.title}.** ${x.text}`);
  const dp = dpOf(r.tick), f = (v: number) => v.toLocaleString("pt-BR", { minimumFractionDigits: dp, maximumFractionDigits: dp }), i = r.idea, out: string[] = [];
  if (/liquid|\bbsl\b|\bssl\b|varrid/.test(s)) out.push("Liquidez são pontos onde costuma haver muita ordem parada: stops e entradas logo acima de topos e abaixo de fundos. O preço tende a buscar essas regiões.", ...get("Liquidez"));
  if (/\bfvg|desequil|gap|imbalance/.test(s)) out.push("FVG é uma faixa que o preço atravessou rápido demais, deixando um vazio entre três velas. Muitas vezes ele volta para preenchê-la.", ...get("Desequilíbrios (FVG)"));
  if (/\bbos\b|\bmss\b|choch|estrutura|tendenc/.test(s)) out.push("BOS é um rompimento a favor do movimento. MSS é o primeiro rompimento contra ele, um aviso de possível virada.", ...get("Estrutura"));
  if (/stop/.test(s)) out.push(i ? `O stop está em ${f(i.stop)}, além da zona de entrada (${f(i.zone.bottom)} a ${f(i.zone.top)}) e com uma folga para o ruído normal das velas. Se o preço chegar lá, o motivo da entrada deixou de existir.` : "Não há stop porque não há trade: a leitura agora é aguardar.");
  if (/alvo|take|\btp\b|\brr\b|r:r|retorno/.test(s)) out.push(i ? `O alvo está em ${f(i.target)}, ${i.projected ? "uma projeção de 2 para 1, porque não há nível anterior no caminho" : "no próximo ponto de liquidez que paga o risco"}. O risco/retorno é de ${i.rr.toFixed(2).replace(".", ",")}.` : "Não há alvo porque não há trade: a leitura agora é aguardar.");
  if (/cancel|invalid|errad|risco|contra|perig/.test(s)) out.push(...get("O que cancela a ideia", "A favor e contra", "Sinais divididos"));
  if (/entrad|compr|vend|long|short|plano|trade|esper|aguard|agora|hora/.test(s) && !out.length) out.push(...get("Resumo", "Plano", "O que esperar"));
  if (!out.length) out.push(...get("Resumo", "Estrutura", "Plano", "O que esperar"));
  return out.join("\n\n");
}
