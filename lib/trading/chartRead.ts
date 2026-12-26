import { ema, lastFinite, rsi, volumeRatio } from "@/lib/engine/indicators";
import { swings, type Swing } from "@/lib/engine/structure";
import { DAY_MS, emaOk, group, prep, RULE, sgn, stopAt, TF_MIN, trigger, WEEK_MS, type Prep } from "./rule";
import type { Candle, IntervalKey } from "@/lib/futures/market";

/** Leitura completa do gráfico que está na tela: estrutura (BOS/CHOCH), liquidez, FVG e uma ideia de trade condicional.
 *  Tudo sai das velas FECHADAS do próprio tempo gráfico; cada item tem o horário e o preço de onde veio, para ser desenhado no lugar exato. */
export type Side = "long" | "short";
/** Setups da casa (Método TRADEON). Hoje só "recuo" e "continuacao" geram ideia; "reversao" e "lateral" ficaram para os registros antigos (perderam no teste). */
export type Setup = "recuo" | "continuacao" | "reversao" | "lateral";
export const SETUP_LABEL: Record<Setup, string> = { recuo: "Fim do recuo, a favor do tempo maior", continuacao: "Continuação após BOS", reversao: "Reversão por varrida + CHOCH", lateral: "Rompimento de lateral com reteste" };
/** Risco x retorno mínimo do alvo de referência. */
export const MIN_RR = 2;
export type Regime = "alta" | "baixa" | "lateral" | "transição";
export interface Brk { kind: "BOS" | "CHOCH"; dir: "bull" | "bear"; price: number; t0: number; t1: number;
  /** Rompimento da estrutura interna (micro): não muda a tendência principal. */ inner?: boolean }
export interface Liq { side: "buy" | "sell"; price: number; t0: number; touches: number; sweptAt: number | null }
export interface Fvg { dir: "bull" | "bear"; top: number; bottom: number; t0: number; filledPct: number }
export interface Idea {
  side: Side; type: "trigger" | "market"; entry: number; stop: number; target: number; rr: number; targetPct: number; stopPct: number;
  zone: { top: number; bottom: number; from: "fvg" | "level" };  leverage: number; setup: Setup; counter: boolean;
  /** Uma vela já fechou além do gatilho? Sem isso o plano é esperar. `age` = há quantas velas (0 = a última fechada). */
  confirmed: boolean; age: number;
  /** O alvo é o extremo do movimento maior (nível real) ou só uma projeção de 3x o risco. A saída de verdade é o stop móvel, a `trail` do melhor preço. */
  goal: "extremo" | "projeção"; trail: number;
}
/** Retrato de um tempo gráfico: a direção principal e em que fase ela está. */
export interface TfView { tf: IntervalKey; dir: "up" | "down" | null; phase: "impulso" | "recuo"; strong: number | null; weak: number | null; ema: "acima" | "abaixo" | "misturado" | null }
export interface Section { title: string; text: string }
export interface ChartRead {
  symbol: string; interval: IntervalKey; htf: IntervalKey; tick: number; asOf: number; createdAt: number; candles: number; price: number;
  trend: "up" | "down" | "range"; htfTrend: "up" | "down" | "range" | null; atr: number; rsi: number | null; volRatio: number | null;
  range: { high: number; low: number; pct: number; zone: "premium" | "desconto" | "equilíbrio" };
  regime: Regime; confidence: "alta" | "média" | "baixa"; breaks: Brk[]; liquidity: Liq[]; fvgs: Fvg[]; idea: Idea | null; wait: string | null; favor: string[]; against: string[]; sections: Section[];
  /** Mesmo mapa em qualquer tempo gráfico, do maior para o menor. */
  tfs: TfView[]; strong: number | null; weak: number | null; ema: { e20: number | null; e50: number | null; e200: number | null };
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
const num = (v: number | undefined) => (v !== undefined && Number.isFinite(v) ? v : null);
export function tfView(tf: IntervalKey, p: Prep): TfView {
  const i = p.c.length - 1, s = p.states[i], x = p.c[i]?.c, a = p.e50[i], b = p.e200[i];
  return { tf, dir: s?.dir ?? null, phase: s && s.inner && s.dir && s.inner !== s.dir ? "recuo" : "impulso", strong: s?.strong?.price ?? null, weak: s?.weak?.price ?? null, ema: !Number.isFinite(b) ? null : x > b && a > b ? "acima" : x < b && a < b ? "abaixo" : "misturado" };
}
const DW = { up: "alta", down: "baixa" } as const;
/** Macro e micro em frases: o maior tempo com direção manda; tempo menor contra ele é recuo, não virada. */
export function macroText(t: TfView[], f: (v: number) => string): string {
  const k = t.filter((x) => x.dir); if (!k.length) return "Nenhum tempo gráfico tem direção definida ainda.";
  const top = k[0], L = TF_LABEL, out = [`O **${L[top.tf]}** está em **${DW[top.dir!]}**${top.phase === "recuo" ? ", mas em recuo" : ", com a estrutura interna a favor"}. Essa é a direção macro${top.strong !== null ? `, e ela só muda com um fechamento de ${L[top.tf]} ${top.dir === "up" ? "abaixo" : "acima"} de ${f(top.strong)}` : ""}.`];
  k.slice(1).forEach((x, i) => { const up = k[i], with_ = x.dir === up.dir; out.push(with_ ? `**${L[x.tf]}**: ${DW[x.dir!]}, alinhado com o ${L[up.tf]}${x.phase === "recuo" ? ", em recuo interno" : ""}.` : `**${L[x.tf]}**: ${DW[x.dir!]}, contra o ${L[up.tf]}. É movimento **micro**: um recuo dentro da ${DW[up.dir!]} maior${up.strong !== null ? `, enquanto o ${L[up.tf]} não fechar ${up.dir === "up" ? "abaixo" : "acima"} de ${f(up.strong)}` : ""}.`); });
  return out.map((x) => `- ${x}`).join("\n");
}
/** Contexto de Wyckoff nas últimas velas fechadas: faixa lateral, falsa saída (spring/upthrust) e esforço sem resultado. Só contexto: não mudou o resultado no teste. */
export function wyckoff(c: Candle[], A: number): string[] {
  const n = c.length, o: string[] = []; if (n < 60) return o; const w = c.slice(-45, -5), h = Math.max(...w.map((x) => x.h)), l = Math.min(...w.map((x) => x.l)), z = c.slice(-5), cl = c[n - 1].c;
  if (h - l <= 7 * A) {
    if (z.some((x) => x.l < l) && cl > l && z.every((x) => x.c >= l - 0.2 * A)) o.push("possível **spring**: o preço furou o fundo da faixa e voltou para dentro, sinal de que a venda foi absorvida");
    else if (z.some((x) => x.h > h) && cl < h && z.every((x) => x.c <= h + 0.2 * A)) o.push("possível **upthrust**: o preço furou o topo da faixa e voltou para dentro, sinal de que a compra foi absorvida");
    else if (cl <= h && cl >= l) o.push("o preço está em faixa lateral, fase de acúmulo de ordens (Wyckoff): quem define é a saída com fechamento e volume");
  }
  const v = c.slice(-21, -1).reduce((q, x) => q + x.v, 0) / 20, x = c[n - 1], k = v > 0 ? x.v / v : 0, b = Math.abs(x.c - x.o) / A;
  if (k >= 1.8 && b < 0.35) o.push("**esforço sem resultado**: muito volume e quase nenhum avanço na última vela"); else if (k >= 1.5 && b >= 1) o.push("**esforço com resultado**: volume alto empurrou o preço de verdade na última vela");
  return o;
}
/** `candles` em ordem crescente; a última é a vela em formação (entra só como preço atual). `htf` idem, do tempo maior. `ladder`: velas dos outros tempos, para o mapa macro/micro. */
export function readChart(o: { symbol: string; interval: IntervalKey; tick: number; candles: Candle[]; htf?: Candle[]; btc?: Candle[]; ladder?: Partial<Record<IntervalKey, Candle[]>>; now?: number }): ChartRead | null {
  const all = o.candles; if (all.length < MIN_CANDLES + 1) return null;
  const c = all.slice(0, -1), n = c.length, price = all[all.length - 1].c, tick = o.tick || 0.01;
  const cl = c.map((x) => x.c), P = prep(c), A = lastFinite(P.atr); if (!(A > 0) || !(price > 0)) return null;
  const fmt = (v: number) => v.toLocaleString("pt-BR", { minimumFractionDigits: dpOf(tick), maximumFractionDigits: dpOf(tick) });
  const pct = (v: number) => `${v >= 0 ? "+" : "−"}${Math.abs(v).toFixed(2).replace(".", ",")}%`;
  const sw = swings(c as never, 3, R), st = P.states[n - 1], last = n - 1;
  const e20 = P.e20[last], e50 = P.e50[last], e200 = P.e200[last], rs = lastFinite(rsi(cl)), vr = volumeRatio(all.map((x) => x.v));
  // o tempo maior manda. No diário, o maior é o semanal, montado a partir das próprias velas
  const htf = HTF[o.interval], weekly = o.interval === "D", end = c[last].t + TF_MIN[o.interval] * 60e3, HC = weekly ? group(c, WEEK_MS, end) : htf !== o.interval && o.htf ? o.htf.slice(0, -1) : [], hasHtf = HC.length >= 20, H = hasHtf ? prep(HC) : null, hs = H ? H.states[HC.length - 1] : null, hName = weekly ? "semanal" : TF_LABEL[htf];
  const dayC = TF_MIN[o.interval] >= 240 ? [] : o.ladder?.D && o.ladder.D.length > 30 ? o.ladder.D.slice(0, -1) : htf === "240" && HC.length ? group(HC, DAY_MS, HC[HC.length - 1].t + 144e5) : [], dayDir = dayC.length >= 30 ? prep(dayC).states[dayC.length - 1].dir : null;
  const trend: ChartRead["trend"] = st.dir ?? "range", htfTrend: ChartRead["htfTrend"] = hasHtf ? hs!.dir ?? "range" : null;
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

  // MÉTODO TRADEON: a direção vem do tempo maior; este gráfico só diz a hora. Indicador confirma, nunca decide.
  const lastBrk = [...P.events].reverse().find((e) => e.level === "main") ?? null, lastIn = [...P.events].reverse().find((e) => e.level === "inner" && e.kind === "CHOCH") ?? null;
  const w30 = c.slice(-30), tight = Math.max(...w30.map((x) => x.h)) - Math.min(...w30.map((x) => x.l)) <= 4.5 * A;
  const recentSweep = swept.find((s) => s.sweptAt! >= c[Math.max(0, n - 30)].t) ?? null;
  const dirH: "up" | "down" | null = hasHtf ? hs!.dir : st.dir, regime: Regime = tight ? "lateral" : dirH && st.dir && dirH !== st.dir ? "transição" : st.dir === "up" ? "alta" : st.dir === "down" ? "baixa" : "lateral";
  const D = dirH ? sgn(dirH) : 0, L = D > 0, side: Side | null = dirH ? (L ? "long" : "short") : null, bias = dirH ? DW[dirH] : "—", mas = D ? emaOk(P, last, D, price) : null;
  let setup: Setup | null = null, wait: string | null = null, idea: Idea | null = null;
  if (!dirH) wait = "Nem este tempo nem o maior têm direção definida.";
  else if (dayDir && dayDir !== dirH) wait = `O ${hName} está em ${bias}, mas o diário está em ${DW[dayDir]}. Este movimento é micro, um recuo do diário${o.interval === "15" ? ", e segui-lo foi o que mais perdeu no teste" : ""}. Espere o ${hName} voltar para o lado do diário.`;
  else if (mas === null) wait = "Faltam velas para calcular a média de 200, que é parte da regra.";
  else if (!mas) wait = `O ${hName} aponta para ${bias}, mas o preço e as médias de 50 e 200 deste tempo ainda não estão do mesmo lado. Entrar agora é tentar adivinhar o fim do recuo.`;
  else {
    // o gatilho já veio? vale por até 3 velas e só se o preço não fugiu
    let at = -1; for (let i = last; i > last - 3 && i > RULE.warm; i--) { const t = trigger(P, i, dirH); if (t) { at = i; setup = t; break; } }
    const make = (entry: number, stop: number, confirmed: boolean, lvl: number, age: number) => {
      const risk = D * (entry - stop); if (!(risk > 0) || stop <= 0 || risk / entry > 0.2) return null;
      const w = (hasHtf ? hs! : st).weak?.price ?? null, real = w !== null && (D * (w - entry)) / risk >= MIN_RR, target = roundTick(real ? w! : entry + D * 3 * risk, tick); if (target <= 0) return null; const e = roundTick(entry, tick), s = roundTick(stop, tick), sp = (D * (s - e) * 100) / e;
      return { side: side!, setup: setup!, counter: false, confirmed, age, type: confirmed ? "market" : "trigger", entry: e, stop: s, target, goal: real ? "extremo" : "projeção", trail: RULE.trail * A, rr: Math.round((Math.abs(target - e) / Math.abs(e - s)) * 100) / 100, targetPct: (D * (target - e) * 100) / e, stopPct: sp, zone: { top: lvl + 0.15 * A, bottom: lvl - 0.15 * A, from: "level" as const }, leverage: Math.max(1, Math.min(10, Math.floor(15 / Math.max(1.2, Math.abs(sp))))) } as Idea;
    };
    if (at >= 0 && st.inner === dirH) {
      const moved = (D * (price - c[at].c)) / A, ev = [...P.events].reverse().find((e) => e.i === at), stop = stopAt(P, at, D);
      if (moved > 1) wait = `A entrada de ${bias} já aconteceu ${last - at ? `há ${last - at} ${last - at > 1 ? "velas" : "vela"}` : "na última vela"} e o preço andou. Entrar agora é perseguir: espere o próximo recuo.`;
      else if (D * (price - stop) <= 0) wait = "O gatilho apareceu, mas o preço já voltou até o stop. A ideia foi invalidada.";
      else idea = make(price, stop, true, ev?.price ?? c[at].c, last - at);
    } else {
      const g = st.inner === dirH ? (st.pull || st.dir !== dirH ? null : st.weak) ?? (L ? st.hi : st.lo) : L ? st.hi : st.lo, lvl = g?.price ?? null; setup = st.inner === dirH ? "continuacao" : "recuo";
      if (st.inner === dirH) { setup = null; wait = `Tudo aponta para ${bias}, mas a entrada já passou: a estrutura interna virou a favor há ${last - st.innerAt} velas. O plano é esperar o próximo recuo e entrar quando ele terminar.`; }
      else if (lvl === null || D * (lvl - price) < -0.2 * A) { setup = null; wait = `O ${hName} está em ${bias} e este tempo está em recuo. Falta o recuo formar um ${L ? "topo" : "fundo"} interno: é o rompimento dele que dá a entrada.`; }
      else if (D * (lvl - price) > 4 * A) { setup = null; wait = `O recuo ainda está longe de terminar: o gatilho fica em ${fmt(lvl)}. Não há o que fazer até o preço se aproximar.`; }
      else idea = make(lvl, stopAt(P, last, D, lvl), false, lvl, 0);
    }
    if (!idea && !wait) wait = "O stop desta entrada ficaria longe demais do preço. Melhor esperar um recuo mais curto.";
  }
  if (!idea) setup = null;
  // O que reforça e o que enfraquece. Só entra aqui o que tem fundamento no método; cada item é um fato medido nas velas.
  const favor: string[] = [], against: string[] = []; const put = (ok: boolean, t: string) => (ok ? favor : against).push(t); let btcDir: "up" | "down" | "range" | null = null;
  if (o.btc && o.btc.length > MIN_CANDLES) btcDir = trendOf(o.btc.slice(0, -1));
  if (side) {
    if (hasHtf) favor.push(`${hName} em tendência de ${bias}`); if (dayDir) put(dayDir === dirH, `diário em ${DW[dayDir]}`);
    if (mas !== null) put(mas, mas ? `preço e média de 50 ${L ? "acima" : "abaixo"} da média de 200` : "preço ou média de 50 do lado errado da média de 200");
    if (hasHtf) put(hs!.pull, hs!.pull ? `${hName} vem de um recuo, momento em que a entrada rendeu mais no teste` : `${hName} já está no extremo do movimento, com menos espaço até o próximo recuo`);
    const vi = idea?.confirmed ? last - idea.age : last; if (vi > 20) { const v = c.slice(vi - 20, vi).reduce((q, x) => q + x.v, 0) / 20, k = v > 0 ? c[vi].v / v : 1; if (idea?.confirmed && (k >= 1.3 || k < 0.8)) put(k >= 1.3, `gatilho com ${k.toFixed(1).replace(".", ",")}x o volume médio`); }
    if (btcDir && btcDir !== "range") put(btcDir === dirH, `BTC em ${TREND[btcDir]} no ${tfl(o.interval)}`);
    if (Number.isFinite(e200) && D * (price - e200) > 10 * A) against.push("preço muito esticado em relação à média de 200");
    if (TF_MIN[o.interval] <= 15) against.push(`no ${tfl(o.interval)} o ruído é maior: ${o.interval === "15" ? "este tempo ficou no zero a zero no teste" : "este tempo não foi testado"}`);
  }
  // o teto de confiança segue o que o teste mostrou: 4h teve vantagem; 1h e 1D, pouca amostra ou quase zero; abaixo disso, nenhuma
  const cap = o.interval === "240" ? 2 : TF_MIN[o.interval] >= 60 ? 1 : 0, confidence = (["baixa", "média", "alta"] as const)[Math.min(cap, against.length === 0 ? 2 : against.length <= 2 ? 1 : 0)];

  // desenhos: só o que é recente e perto do preço, para o gráfico continuar legível
  const since = c[Math.max(0, n - 160)].t, toB = (e: (typeof P.events)[number]): Brk => ({ kind: e.kind, dir: e.dir === "up" ? "bull" : "bear", price: e.price, t0: c[e.from].t, t1: e.t, ...(e.level === "inner" ? { inner: true } : {}) });
  const mainB = P.events.filter((e) => e.level === "main" && e.t >= since).slice(-4), innB = P.events.filter((e) => e.level === "inner" && e.kind === "CHOCH" && e.t >= c[Math.max(0, n - 60)].t && !mainB.some((m) => m.i === e.i)).slice(-2), brOut = [...mainB, ...innB].sort((a, b) => a.i - b.i).map(toB);
  const apart = (a: Liq[], k: number) => a.reduce<Liq[]>((o, l) => (o.length < k && o.every((x) => Math.abs(x.price - l.price) > 0.6 * A) ? [...o, l] : o), []);
  const liqOut = [...apart(above, 3), ...apart(below, 3), ...apart(swept.filter((s) => s.sweptAt! >= since), 2)], fvOut = [...bulls.slice(0, 2), ...bears.slice(0, 2)];
  // mesmo mapa em qualquer gráfico: do diário ao 15m, com este tempo incluído
  const lad: Partial<Record<IntervalKey, Prep>> = {}; for (const [k, v] of Object.entries(o.ladder ?? {}) as [IntervalKey, Candle[]][]) if (v.length > MIN_CANDLES) lad[k] = prep(v.slice(0, -1)); lad[o.interval] ??= P; if (H && !weekly) lad[htf] ??= H;
  const tfs = (["D", "240", "60", "15", "5", "1"] as IntervalKey[]).flatMap((k) => (lad[k] ? [tfView(k, lad[k]!)] : []));

  const tf = tfl(o.interval), S: Section[] = [], u = above[0], w = below[0], price2 = (v: number | null) => (v === null ? "—" : fmt(roundTick(v, tick)));
  S.push({ title: "Resumo", text: idea ? `${o.symbol} no ${tf}: direção de **${bias}** pelo ${hasHtf ? hName : tf}, confiança **${confidence}**. Setup: **${SETUP_LABEL[idea.setup]}**.` : `${o.symbol} no ${tf}: ${dirH ? `direção de **${bias}** pelo ${hasHtf ? hName : tf}` : "sem direção"}. Sem entrada válida agora, a decisão é **aguardar**. ${wait}` });
  S.push({ title: "Macro e micro", text: macroText(tfs, (v) => fmt(roundTick(v, tick))) });
  const micro = lastIn && dirH && lastIn.dir !== dirH && st.inner !== dirH ? ` O último **CHOCH** interno foi de ${DW[lastIn.dir]}, em ${fmt(lastIn.price)}. Isso é **micro**: indica que o recuo começou, não que a ${bias} acabou.` : lastIn && dirH && lastIn.dir === dirH ? ` O último **CHOCH** interno foi de ${DW[lastIn.dir]}, em ${fmt(lastIn.price)}: a estrutura menor voltou para o lado da maior.` : "";
  S.push({ title: "Estrutura por tempo", text: `No ${tf}, a estrutura principal é de **${TREND[trend]}**${st.strong && st.weak ? `, entre o ponto protegido em ${fmt(st.strong.price)} e o extremo em ${fmt(st.weak.price)}` : ""}.${lastBrk ? ` Último rompimento principal: **${lastBrk.kind}** de ${DW[lastBrk.dir]} em ${fmt(lastBrk.price)}.` : ""}${micro}` });
  S.push({ title: "Médias", text: `EMA 20 em ${price2(num(e20))}, EMA 50 em ${price2(num(e50))}, EMA 200 em ${price2(num(e200))}. ${!Number.isFinite(e200) ? "Faltam velas para a de 200." : price > e200 && e50 > e200 ? "Preço e média de 50 acima da de 200: cenário de compra." : price < e200 && e50 < e200 ? "Preço e média de 50 abaixo da de 200: cenário de venda." : "Preço e médias misturados: tendência em transição, sem entrada pela regra."}` });
  const lv = (a: Liq[]) => a.slice(0, 3).map((l) => `${fmt(l.price)}${l.touches > 1 ? ` (${l.touches} toques)` : ""}`).join(", ");
  S.push({ title: "Liquidez", text: `${above.length ? `De compra, acima: ${lv(above)}.` : "Acima do preço não há topo pendente nas velas analisadas."} ${below.length ? `De venda, abaixo: ${lv(below)}.` : "Abaixo do preço não há fundo pendente nas velas analisadas."}${recentSweep ? ` O ${recentSweep.side === "sell" ? "fundo" : "topo"} em ${fmt(recentSweep.price)} foi varrido e o preço voltou.` : ""}` });
  const fz = (f: Fvg) => `${fmt(f.bottom)} a ${fmt(f.top)}${f.filledPct ? ` (${f.filledPct}% preenchido)` : ""}`;
  S.push({ title: "Desequilíbrios (FVG)", text: fvOut.length ? `${bulls.length ? `De alta: ${bulls.slice(0, 2).map(fz).join("; ")}.` : "Nenhum FVG de alta aberto abaixo do preço."} ${bears.length ? `De baixa: ${bears.slice(0, 2).map(fz).join("; ")}.` : "Nenhum FVG de baixa aberto acima do preço."}` : "Nenhum FVG relevante em aberto perto do preço." });
  const wy = wyckoff(c, A); S.push({ title: "Volume e Wyckoff", text: wy.length ? `${wy.join("; ")}.` : "Nenhum sinal claro de absorção ou exaustão nas últimas velas." });
  S.push({ title: "Confirmações", text: `${favor.length ? `Reforçam: ${favor.join("; ")}. ` : ""}Preço em ${rp.toFixed(0)}% da faixa recente (${fmt(rl)} a ${fmt(rh)}), região de **${zone}**.${Number.isFinite(rs) ? ` RSI em ${rs.toFixed(0)}.` : ""} Oscilação média por vela: ${fmt(A)}.` });
  if (u || w) S.push({ title: "Cenários", text: `${u ? `- **Alta:** fechamento de ${tf} acima de ${fmt(u.price)}${w ? `; perde a validade abaixo de ${fmt(w.price)}` : ""}.` : ""}\n${w ? `- **Baixa:** fechamento de ${tf} abaixo de ${fmt(w.price)}${u ? `; perde a validade acima de ${fmt(u.price)}` : ""}.` : ""}`.trim() });
  if (idea) {
    const dirw = L ? "acima" : "abaixo", lvl = roundTick((idea.zone.top + idea.zone.bottom) / 2, tick);
    S.push({ title: "Plano", text: `**${SETUP_LABEL[idea.setup]}.** ${idea.confirmed ? `Uma vela de ${tf} já fechou ${dirw} de ${fmt(lvl)}: a entrada está confirmada, perto de ${fmt(idea.entry)}.` : `Esperar uma vela de ${tf} **fechar** ${dirw} de ${fmt(lvl)}. Pavio não vale. Só então entrar.`} Stop em ${fmt(idea.stop)} (${pct(idea.stopPct)}), além do recuo. ${idea.goal === "extremo" ? `Primeiro objetivo no extremo do ${hasHtf ? hName : tf}, em ${fmt(idea.target)}` : `Objetivo de referência em ${fmt(idea.target)}, 3 vezes o risco`} (${pct(idea.targetPct)}). Risco/retorno de ${idea.rr.toFixed(2).replace(".", ",")}. Se andar a favor, proteger com **stop móvel** a ${fmt(roundTick(idea.trail, tick))} do melhor preço (3 oscilações médias), em vez de sair cedo: no teste, o lucro veio de poucos trades que correram. Risco sugerido: 0,5% a 1% do capital.` });
    S.push({ title: "Contra a tese", text: `${against.length ? `${against.join("; ")}.` : "Nenhum sinal contrário relevante nesta leitura, o que não elimina o risco."} A ideia deixa de valer se o preço chegar a ${fmt(idea.stop)}${hasHtf && hs!.strong ? ` ou se o ${hName} fechar ${L ? "abaixo" : "acima"} de ${fmt(roundTick(hs!.strong.price, tick))}` : ""}.` });
    S.push({ title: "Decisão", text: idea.confirmed ? `**${L ? "Comprar" : "Vender"}:** o gatilho já apareceu.` : `**${L ? "Comprar" : "Vender"} no fechamento ${dirw} de ${fmt(lvl)}:** ainda não aconteceu. Por enquanto, esperar.` });
  } else S.push({ title: "Decisão", text: `**Aguardar.** ${wait}` });
  const capz = (t: string) => t.charAt(0).toUpperCase() + t.slice(1);
  return { symbol: o.symbol, interval: o.interval, htf, tick, asOf: all[all.length - 1].t, createdAt: o.now ?? Date.now(), candles: n, price, trend, htfTrend, atr: A, rsi: Number.isFinite(rs) ? rs : null, volRatio: Number.isFinite(vr) ? vr : null,
    range: { high: rh, low: rl, pct: rp, zone }, regime, confidence, breaks: brOut, liquidity: liqOut, fvgs: fvOut, idea, wait, favor, against: [...new Set(against)], sections: S.map((s) => ({ title: s.title, text: capz(s.text) })),
    tfs, strong: st.strong?.price ?? null, weak: st.weak?.price ?? null, ema: { e20: num(e20), e50: num(e50), e200: num(e200) } };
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
  if (h) p.push({ id: "history", at, label: "Testando a regra no histórico", done: `Testou a regra em ${h.bars.toLocaleString("pt-BR")} velas: ${h.all.n} ${h.all.n === 1 ? "trade" : "trades"}` });
  p.push({ id: "done", at: at + (h ? 1600 : 0), label: "", done: "" });
  return p;
}

/** Remove da resposta livre toda frase com um preço que não está na leitura (o modelo não pode inventar nível). */
export function keepKnownNumbers(text: string, r: ChartRead): string {
  const known = [r.price, r.atr, r.range.high, r.range.low, ...r.breaks.map((b) => b.price), ...r.liquidity.map((l) => l.price), ...r.fvgs.flatMap((f) => [f.top, f.bottom]), ...(r.idea ? [r.idea.entry, r.idea.stop, r.idea.target, r.idea.zone.top, r.idea.zone.bottom, (r.idea.zone.top + r.idea.zone.bottom) / 2, r.idea.trail] : []),
    ...[r.strong, r.weak, r.ema?.e20, r.ema?.e50, r.ema?.e200, ...(r.tfs ?? []).flatMap((x) => [x.strong, x.weak])].filter((v): v is number => typeof v === "number")];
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
  if (/\bbos\b|choch|\bmss\b|estrutura|tendenc/.test(s)) out.push("BOS é um fechamento além do último topo ou fundo, a favor do movimento. CHOCH é o primeiro rompimento contra ele: dentro de uma tendência maior, quase sempre é só o recuo (movimento micro).", ...get("Macro e micro", "Estrutura por tempo"));
  if (/macro|micro|tempo maior|tempos|diario|semanal|timeframe/.test(s) && !out.length) out.push(...get("Macro e micro", "Estrutura por tempo"));
  if (/media|\bema|\bmm\b|200/.test(s)) out.push(...get("Médias"));
  if (/wyckoff|spring|upthrust|volume|absor|acumul|distribu/.test(s)) out.push(...get("Volume e Wyckoff"));
  if (/stop/.test(s)) out.push(i ? `O stop está em ${f(i.stop)}, além do ${i.side === "long" ? "fundo" : "topo"} do recuo e com uma folga para o ruído normal das velas. Se o preço chegar lá, o motivo da entrada deixou de existir.` : "Não há stop porque não há trade: a leitura agora é aguardar.");
  if (/alvo|take|\btp\b|\brr\b|r:r|retorno/.test(s)) out.push(i ? `O objetivo está em ${f(i.target)}, ${i.goal === "extremo" ? "o extremo do movimento maior" : "uma projeção de 3 vezes o risco"}. O risco/retorno é de ${i.rr.toFixed(2).replace(".", ",")}. A saída do método é o stop móvel, a 3 oscilações médias do melhor preço.` : "Não há alvo porque não há trade: a leitura agora é aguardar.");
  if (/cancel|invalid|errad|risco|contra|perig/.test(s)) out.push(...get("Contra a tese", "Cenários", "Decisão"));
  if (/entrad|compr|vend|long|short|plano|trade|esper|aguard|agora|hora/.test(s) && !out.length) out.push(...get("Resumo", "Plano", "Decisão"));
  if (!out.length) out.push(...get("Resumo", "Macro e micro", "Cenários", "Plano"));
  return out.join("\n\n");
}
