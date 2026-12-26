import { history, replay } from "@/lib/trading/chartHistory";
import { MIN_CANDLES, readChart, type ChartRead, type Setup, type Side } from "@/lib/trading/chartRead";
import { prep, trailStop } from "@/lib/trading/rule";
import type { Candle, IntervalKey, Ticker } from "@/lib/futures/market";

/** IA 24h — motor puro (sem rede nem banco). A sequência de etapas segue a ideia do projeto MIT "day-trader-skill" (Jake Schincariol):
 *  escanear → confirmar a entrada → definir saída → simular 10.000 cenários → checar risco → registrar → acompanhar. Implementação própria,
 *  adaptada para perpétuos de cripto 24h, compra e venda, e com os setups do Método TRADEON. Não envia ordens. */
export const TFS = ["60", "240"] as const;                      // 15m ficou de fora: foi o pior no teste em velas reais
export type Tf = (typeof TFS)[number];
export const TF_MS: Record<Tf, number> = { "60": 3600e3, "240": 14400e3 };
export const UNIVERSE = 40, MIN_TURNOVER = 20e6, MAX_BARS = 300, SIM_BARS = 72;
/** Só abre com a vela de confirmação recém-fechada: entrada atrasada é outro trade. */
export const FRESH_MS = 20 * 60e3;
/** Taxa taker + slippage por lado (iguais aos do teste no histórico). */
export const COST_SIDE = 0.00055 + 0.0003;
/** Limites do gerente de risco, fixados antes de começar a medir. R = o valor arriscado em um trade. */
/** Tempos que podem ser aprovados. 1h é registrado só para observação: ficou perto do zero no teste (docs/METODO_PESQUISA.md). */
export const APPROVABLE: readonly Tf[] = ["240"];
export const LIMITS = { maxOpen: 5, maxSameSide: 3, dailyLossR: 3 };

/** Conta da IA (demo), tratada como dinheiro de verdade: mesmo risco por trade, margem limitada e freio por perda. */
export const ACCOUNT = { start: 1000, goalPct: [3, 5] as const, riskPct: 0.4, reducedPct: 0.2, leverage: 5, maxMarginPct: 10, stopAt: -5 };
export interface Plan { equity: number; monthPct: number; riskPct: number; mode: "normal" | "meta batida" | "pausada"; note: string }
/** Quanto arriscar agora. A meta orienta, mas estar atrás dela NÃO aumenta o risco: é assim que se quebra uma conta. Sem medo = entra em todo trade aprovado. */
export function planFor(equity: number, monthPnl: number, stopped = false): Plan {
  const base = equity - monthPnl, m = base > 0 ? (monthPnl / base) * 100 : 0, A = ACCOUNT;
  if (stopped || m <= A.stopAt) return { equity, monthPct: m, riskPct: 0, mode: "pausada", note: `Perda de ${Math.abs(A.stopAt)}% no mês: a conta fechou tudo e volta a operar no mês que vem.` };
  if (m >= A.goalPct[1]) return { equity, monthPct: m, riskPct: A.reducedPct, mode: "meta batida", note: "Meta do mês batida: segue operando com metade do risco para proteger o lucro." };
  return { equity, monthPct: m, riskPct: A.riskPct, mode: "normal", note: m >= A.goalPct[0] ? "Dentro da meta do mês." : `Faltam ${(A.goalPct[0] - m).toFixed(1).replace(".", ",")} pontos para o começo da meta. O risco por trade continua o mesmo.` };
}
/** Stop de perda do mês: conta o resultado fechado e o aberto. Uma vez parado (`saved` = mês gravado), continua parado até o mês virar. Mês no horário de São Paulo, como no banco. */
export const monthId = (now: number) => new Date(now - 3 * 3600e3).toISOString().slice(0, 7);
export function monthStop(o: { equity: number; month: number; open: { side: Side; entry: number; stop: number; riskUsd: number; price: number | null }[]; saved?: string | null; now: number }): { stopped: boolean; id: string; pct: number } {
  const id = monthId(o.now), base = o.equity - o.month, live = o.open.reduce((s, t) => s + (t.price ? netR(t, t.price) * t.riskUsd : 0), 0), pct = base > 0 ? ((o.month + live) / base) * 100 : 0;
  return { stopped: o.saved === id || pct <= ACCOUNT.stopAt, id, pct };
}
/** Tamanho pelo risco: perde `riskPct` da conta se bater no stop, com margem de no máximo 10% (5x). */
export function sizeFor(p: Plan, entry: number, stop: number) { const want = (p.equity * p.riskPct) / 100, qty = Math.max(0, Math.min(want / Math.abs(entry - stop), (p.equity * ACCOUNT.maxMarginPct * ACCOUNT.leverage) / 100 / entry)); return { qty, risk: qty * Math.abs(entry - stop), margin: (qty * entry) / ACCOUNT.leverage }; }

/** Moedas mais negociadas, sem stablecoins nem contratos parados. */
const STABLE = /^(USDC|USDE|FDUSD|TUSD|DAI|USD1|PYUSD|RLUSD|XAUT|PAXG)USDT$/;
export const universe = (t: Ticker[], n = UNIVERSE) => t.filter((x) => /^[A-Z0-9]{2,20}USDT$/.test(x.symbol) && !STABLE.test(x.symbol) && x.last && (x.turnover24h ?? 0) >= MIN_TURNOVER).sort((a, b) => (b.turnover24h ?? 0) - (a.turnover24h ?? 0)).slice(0, n);

export interface Odds { replays: number; target: number; stop: number; neither: number; avgR: number; edge: number; verdict: string }
/** Máquina do tempo: reconstrói o futuro 10.000 vezes sorteando velas recentes do próprio ativo. Stop conta antes do alvo. Semente fixa: mesmo dado, mesmo resultado. */
export function simulate(c: Candle[], o: { side: Side; entry: number; stop: number; target: number }, bars = SIM_BARS, replays = 10_000, seed = 19): Odds {
  const P: number[] = []; for (let i = 1; i < c.length; i++) { const p = c[i - 1].c; if (p > 0) P.push(c[i].h / p, c[i].l / p, c[i].c / p); }
  const n = P.length / 3, L = o.side === "long", risk = Math.abs(o.entry - o.stop), rr = Math.abs(o.target - o.entry) / risk; let x = seed >>> 0, tg = 0, st = 0, sum = 0;
  for (let k = 0; k < replays; k++) {
    let p = o.entry, done = false;
    for (let b = 0; b < bars; b++) {
      x = (Math.imul(x, 1664525) + 1013904223) >>> 0; const i = Math.floor((x / 2 ** 32) * n) * 3, h = p * P[i], l = p * P[i + 1];
      if (L ? l <= o.stop : h >= o.stop) { st++; sum--; done = true; break; } if (L ? h >= o.target : l <= o.target) { tg++; sum += rr; done = true; break; } p *= P[i + 2];
    }
    if (!done) sum += ((p - o.entry) * (L ? 1 : -1)) / risk;
  }
  // de todos que bateram em um lado, quanto o alvo ficou acima (ou abaixo) do ponto de empate deste risco/retorno
  const share = tg + st ? tg / (tg + st) : 0, edge = share - 1 / (1 + rr), a = Math.abs(edge);
  const verdict = a < 0.05 ? "perto do empate" : `${a >= 0.15 ? "pende forte" : "pende"} para o ${edge > 0 ? "alvo" : "stop"}`;
  return { replays, target: tg / replays, stop: st / replays, neither: 1 - (tg + st) / replays, avgR: sum / replays, edge, verdict };
}

export interface OpenLite { symbol: string; side: Side; approved: boolean }
/** Gerente de risco: aprova ou bloqueia, sempre com o motivo. A simulação e o histórico da moeda ficam só como informação: no teste, bloquear por eles não separou trade bom de ruim. O trade bloqueado também é registrado e acompanhado, para medir se o filtro ajuda. */
export function riskCheck(r: ChartRead, ctx: { open: OpenLite[]; todayR: number; plan?: Plan }): string[] {
  const i = r.idea!, no: string[] = [], ap = ctx.open.filter((x) => x.approved);
  if (!APPROVABLE.includes(r.interval as Tf)) no.push("1h está só em observação: ficou perto do zero no teste com velas reais");
  if (ap.length >= LIMITS.maxOpen) no.push(`já há ${LIMITS.maxOpen} operações aprovadas abertas`);
  if (ap.filter((x) => x.side === i.side).length >= LIMITS.maxSameSide) no.push(`já há ${LIMITS.maxSameSide} operações aprovadas para o mesmo lado`);
  if (ctx.plan?.mode === "pausada") no.push(`conta pausada: perda de ${Math.abs(ACCOUNT.stopAt)}% no mês`);
  if (ctx.todayR <= -LIMITS.dailyLossR) no.push(`perda do dia chegou a ${LIMITS.dailyLossR}R`);
  return no;
}

/** Entrada confirmada na última vela fechada? Usa o preço de agora; recusa se ele já andou demais. `c`: última vela é a em formação. */
export function confirmedEntry(o: { symbol: string; tf: Tf; tick: number; c: Candle[]; htf: Candle[]; btc?: Candle[]; now: number }): { read: ChartRead; entry: number; barT: number } | { read: ChartRead | null; why: "sem dados" | "sem setup" | "esperando" | "atrasado" | "preço fugiu" } {
  if (o.c.length < MIN_CANDLES + 1) return { read: null, why: "sem dados" };
  const read = readChart({ symbol: o.symbol, interval: o.tf as IntervalKey, tick: o.tick, candles: o.c.slice(-600), htf: o.htf.slice(-600), btc: o.btc?.slice(-600), now: o.now }); if (!read) return { read: null, why: "sem dados" };
  const i = read.idea; if (!i) return { read, why: "sem setup" }; if (!i.confirmed) return { read, why: "esperando" };
  const barT = o.c[o.c.length - 2].t; if (i.age > 0 || o.now - (barT + TF_MS[o.tf]) > FRESH_MS) return { read, why: "atrasado" };
  const d = i.side === "long" ? 1 : -1, entry = read.price; if (d * (entry - i.stop) <= 0) return { read, why: "preço fugiu" };
  return { read, entry, barT };
}

/** `target` null = sem teto: sai pelo stop móvel (regra atual). Registros antigos têm alvo fixo. */
export interface Track { side: Side; entry: number; stop: number; target: number | null; risk?: number; openedAt: number; lastCheck: number; maxUntil: number }
export interface TrackResult { status: "open" | "target" | "stop" | "expired"; exit: number | null; r: number | null; at: number | null; best: number; worst: number }
/** Resultado em R já com taxas e slippage dos dois lados. */
export const netR = (t: Pick<Track, "side" | "entry" | "stop" | "risk">, exit: number) => { const risk = t.risk ?? Math.abs(t.entry - t.stop), d = t.side === "long" ? 1 : -1; return (d * (exit - t.entry) - COST_SIDE * (t.entry + exit)) / risk; };
/** Acompanha com velas de 5m desde a última checagem. Stop antes do alvo na mesma vela; a vela que já estava aberta na entrada só conta pelo fechamento. */
export function track(t: Track, m5: Candle[], now: number): TrackResult {
  const L = t.side === "long", risk = t.risk ?? Math.abs(t.entry - t.stop); let best = 0, worst = 0; const R = (p: number) => ((p - t.entry) * (L ? 1 : -1)) / risk;
  for (const x of m5) {
    if (x.t + 300e3 <= t.lastCheck || x.t < t.openedAt - 300e3) continue; const mid = x.t < t.openedAt, h = mid ? Math.max(t.entry, x.c) : x.h, l = mid ? Math.min(t.entry, x.c) : x.l; const at = Math.min(now, x.t + 300e3);
    best = Math.max(best, R(L ? h : l)); worst = Math.min(worst, R(L ? l : h));
    if (L ? l <= t.stop : h >= t.stop) { const px = mid ? t.stop : L ? Math.min(t.stop, x.o) : Math.max(t.stop, x.o); return { status: "stop", exit: px, r: netR(t, px), at, best, worst: Math.min(worst, R(px)) }; }
    if (t.target !== null && (L ? h >= t.target : l <= t.target)) return { status: "target", exit: t.target, r: netR(t, t.target), at, best, worst };
  }
  if (now >= t.maxUntil) { const px = m5.length ? m5[m5.length - 1].c : t.entry; return { status: "expired", exit: px, r: netR(t, px), at: now, best, worst }; }
  return { status: "open", exit: null, r: null, at: null, best, worst };
}

/** Stop móvel de uma operação aberta, recalculado das velas do próprio tempo gráfico (fechadas depois da entrada). `barT` = vela que confirmou. */
export function movingStop(o: { side: Side; stop: number; barT: number; c: Candle[] }): number {
  const c = o.c.slice(0, -1), i = c.findIndex((x) => x.t >= o.barT); if (i < 0 || c[i].t !== o.barT || c.length < 20) return o.stop; return trailStop(prep(c), i, o.side === "long" ? 1 : -1, o.stop);
}

/** Trade por movimento forte: o stop vai para a entrada quando uma vela de 4h já fechada mostrou ganho de 1x o risco. Vale a partir da vela seguinte. */
export function entryStop(o: { side: Side; entry: number; stop: number; barT: number; c: Candle[] }): number {
  const d = o.side === "long" ? 1 : -1, risk = Math.abs(o.entry - o.stop), done = o.c.slice(0, -1).some((x) => x.t > o.barT && d * ((d > 0 ? x.h : x.l) - o.entry) >= risk); return done ? o.entry : o.stop;
}
/** Sinais que chegam prontos do motor do dono: só moeda, lado, stop e nota. Confere tudo antes de usar. */
export interface ExtSignal { symbol: string; side: Side; stop: number; score: number; barT: number }
export const EXT_BARS = 96;
export function parseSignals(rows: unknown, now: number): ExtSignal[] {
  return (Array.isArray(rows) ? rows : []).map((r) => ({ symbol: String(r?.symbol ?? ""), side: r?.side as Side, stop: Number(r?.stop), score: Number(r?.score), barT: Number(r?.bar_ms) })).filter((s) => /^[A-Z0-9]{2,20}USDT$/.test(s.symbol) && (s.side === "long" || s.side === "short") && s.stop > 0 && s.score >= 4 && s.barT % TF_MS["240"] === 0 && now - (s.barT + TF_MS["240"]) >= 0 && now - (s.barT + TF_MS["240"]) <= FRESH_MS);
}
/** Limites da conta para um sinal pronto: os mesmos do gerente de risco. */
export function extCheck(s: ExtSignal, ctx: { open: OpenLite[]; todayR: number; plan: Plan }): string[] {
  const ap = ctx.open.filter((x) => x.approved), no: string[] = []; if (ap.length >= LIMITS.maxOpen) no.push(`já há ${LIMITS.maxOpen} operações aprovadas abertas`); if (ap.filter((x) => x.side === s.side).length >= LIMITS.maxSameSide) no.push(`já há ${LIMITS.maxSameSide} operações aprovadas para o mesmo lado`);
  if (ap.some((x) => x.symbol === s.symbol)) no.push("já há operação aberta nesta moeda"); if (ctx.plan.mode === "pausada") no.push(`conta pausada: perda de ${Math.abs(ACCOUNT.stopAt)}% no mês`); if (ctx.todayR <= -LIMITS.dailyLossR) no.push(`perda do dia chegou a ${LIMITS.dailyLossR}R`); return no;
}

export interface Overview { up: number; down: number; total: number; btc: string | null; btc24: number | null; eth24: number | null; funding: number | null; mood: "alta" | "baixa" | "misto"; hot: string[]; cold: string[] }
/** Retrato do mercado em geral, só com números da corretora. */
export function overview(list: Ticker[], btcTrend: "up" | "down" | "range" | null): Overview {
  const ch = list.filter((t) => t.change24hPct !== null), up = ch.filter((t) => t.change24hPct! > 0).length, down = ch.filter((t) => t.change24hPct! < 0).length, f = list.filter((t) => t.fundingRate !== null), g = (s: string) => list.find((t) => t.symbol === s)?.change24hPct ?? null;
  const srt = [...ch].sort((a, b) => b.change24hPct! - a.change24hPct!), sh = ch.length ? up / ch.length : 0.5;
  return { up, down, total: ch.length, btc: btcTrend && { up: "alta", down: "baixa", range: "lateral" }[btcTrend], btc24: g("BTCUSDT"), eth24: g("ETHUSDT"), funding: f.length ? f.reduce((s, t) => s + t.fundingRate!, 0) / f.length : null,
    mood: sh >= 0.65 ? "alta" : sh <= 0.35 ? "baixa" : "misto", hot: srt.slice(0, 3).map((t) => t.symbol), cold: srt.slice(-3).reverse().map((t) => t.symbol) };
}
export const pastTest = (o: { symbol: string; tf: Tf; tick: number; c: Candle[]; htf: Candle[]; setup: Setup; side: Side }) => history(replay({ symbol: o.symbol, interval: o.tf as IntervalKey, tick: o.tick, candles: o.c, htf: o.htf }), o.setup, o.side);
