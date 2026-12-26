import { createHash } from "node:crypto";
import { analyzeTf, consolidate } from "@/lib/engine/analyze";
import { cryptoBook, cryptoProvider, cryptoUniverse } from "@/lib/engine/providers";
import { DAY_PROFILE, explainSetup, SETUP_NAMES, type SetupProfile, type SetupSignal } from "@/lib/engine/setups";
import { TF_MS, type Candle, type Timeframe } from "@/lib/engine/types";
import * as I from "@/lib/engine/indicators";
import { linearInstruments, linearTickers } from "./bybitPublic";
import { sizePosition, type InstrumentRules, type SizingOut } from "./risk";

/** Descobridor de oportunidades da IA TRADEON.
 *  1) entende o pedido (modo, ativos, mercado, risco, alavancagem, R:R);  2) examina o mercado com velas FECHADAS;
 *  3) filtra (liquidez, spread, dados, stop × volatilidade, R:R, quantidade mínima, risco, custos);
 *  4) escolhe até 3 setups distintos e detalha cada um;  5) revalida contra o preço atual antes de marcar como pronto.
 *  Nada aqui envia ordem. Pontuação = critérios transparentes, não probabilidade de acerto. */
export type Mode = "scalp" | "day" | "swing" | "hold";
export type Market = "futures" | "spot";
export interface Request { mode: Mode; market: Market; symbols: string[] | null; riskUsd: number; capitalUsd: number | null; maxLeverage: number; minRR: number | null; universe?: number; allowFallback?: boolean }
interface ModeCfg { label: string; horizon: string; profile: SetupProfile | null; minVolUsd: number; maxSpreadPct: number; slipPct: number; universe: number; validForMs: number; feeFut: number; feeSpot: number }
export const MODES: Record<Mode, ModeCfg> = {
  scalp: { label: "Scalp", horizon: "minutos a poucas horas", profile: { tf: ["1h", "15m", "5m"], stopPct: [0.15, 1.5], minRR: 1.5, triggerAgeMs: 12 * 60_000, minQuality: 55 }, minVolUsd: 150e6, maxSpreadPct: 0.03, slipPct: 0.05, universe: 20, validForMs: 90 * 60_000, feeFut: 0.00055, feeSpot: 0.001 },
  day: { label: "Day trade", horizon: "dentro do dia (até ~24h)", profile: DAY_PROFILE, minVolUsd: 40e6, maxSpreadPct: 0.06, slipPct: 0.03, universe: 30, validForMs: 6 * 3600_000, feeFut: 0.00055, feeSpot: 0.001 },
  swing: { label: "Swing trade", horizon: "dias a algumas semanas", profile: { tf: ["1d", "4h", "1h"], stopPct: [1, 12], minRR: 2, triggerAgeMs: 100 * 60_000, minQuality: 55 }, minVolUsd: 20e6, maxSpreadPct: 0.1, slipPct: 0.02, universe: 30, validForMs: 48 * 3600_000, feeFut: 0.00055, feeSpot: 0.001 },
  hold: { label: "Hold", horizon: "semanas a meses (futuros 1x, só compra)", profile: null, minVolUsd: 20e6, maxSpreadPct: 0.15, slipPct: 0.02, universe: 25, validForMs: 7 * 86_400_000, feeFut: 0.00055, feeSpot: 0.001 },
};
/** Alavancagem que a IA usa por estilo (sempre limitada pelo limite da conexão e pelo risco). */
export const MODE_LEVERAGE: Record<Mode, number> = { scalp: 10, day: 5, swing: 3, hold: 1 };
export const DEFAULT_REQ: Request = { mode: "day", market: "futures", symbols: null, riskUsd: 10, capitalUsd: null, maxLeverage: 5, minRR: null };

export interface Opportunity {
  id: string; rank: number; mode: Mode; modeLabel: string; horizon: string; market: Market; symbol: string; display: string; side: "long" | "short";
  setup: string; entry: number; entryType: "mercado" | "limite"; trigger: string; stop: number; targets: number[]; rr: number; rr1: number;
  quality: number; score: number; scoreParts: { label: string; value: number; weight: number }[];
  sizing: SizingOut; riskUsd: number; feeRate: number; slipPct: number; spreadPct: number | null; quoteVolume: number;
  funding: { rate: number | null; next: string | null; note: string } | null;
  evidence: string[]; risks: string[]; invalidation: string[]; alternative: string;
  status: "pronta" | "aguardando_entrada"; statusNote: string; price: number | null;
  analyzedAt: string; candlesClosedAt: string; validUntil: string; source: string; rulesVerified: boolean; tf: [Timeframe, Timeframe, Timeframe];
  /** true = nenhum setup passou nos critérios; este é o melhor trade disponível (mais fraco), entregue porque todo pedido recebe ao menos um. */
  fallback: boolean;
}
export interface Result {
  request: Request; opportunities: Opportunity[]; scanned: number; eligible: number; discarded: Record<string, number>; generatedAt: string; source: string;
  warnings: string[]; disclaimer: string;
}
export const DISCLAIMER = "Análise técnica automatizada com dados públicos. Não é recomendação nem garantia de resultado: a pontuação mede critérios (qualidade do setup, liquidez, custos e R:R), não a chance de lucro. Você decide e executa.";

const sig = (n: number) => Number(n.toPrecision(6));
const br = (n: number) => sig(n).toLocaleString("pt-BR", { maximumFractionDigits: 8 });
const roundTick = (p: number, t: number) => (t > 0 ? Number((Math.round(p / t) * t).toFixed(Math.max(0, Math.round(-Math.log10(t))))) : sig(p));
const closed = (cs: Candle[], tf: Timeframe, now: number) => (cs.length && cs[cs.length - 1].t + TF_MS[tf] > now ? cs.slice(0, -1) : cs);

/** Entende um pedido em linguagem natural ("quero um scalp com risco de 10 USDT em BTC e ETH, 2:1"). O que não for dito fica no padrão. */
export function parseRequest(text: string, base: Request = DEFAULT_REQ): Request & { understood: string[] } {
  const t = ` ${text.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "")} `; const u: string[] = []; const r: Request = { ...base, symbols: base.symbols ? [...base.symbols] : null };
  if (/scalp|escalp/.test(t)) { r.mode = "scalp"; u.push("modo scalp"); }
  else if (/day ?trade|intraday|hoje|agora/.test(t)) { r.mode = "day"; u.push("modo day trade"); }
  else if (/swing|semana|dias/.test(t)) { r.mode = "swing"; u.push("modo swing"); }
  else if (/hold|longo prazo|segurar|carregar|investir/.test(t)) { r.mode = "hold"; u.push("modo hold"); }
  // Nesta versão só há FUTUROS. Pedido de spot vira futuros 1x só de compra (exposição equivalente, com funding).
  r.market = "futures"; if (/\bspot\b|a vista/.test(t)) { r.maxLeverage = 1; u.push("spot ainda não disponível — usando futuros 1x"); } else if (/futur|perpet|alavanc/.test(t)) u.push("futuros perpétuos");
  const risk = t.match(/risco(?: maximo)?(?: de)?\s*(\d+(?:[.,]\d+)?)\s*(usdt|usd|dolares|\$)?/) ?? t.match(/(\d+(?:[.,]\d+)?)\s*(usdt|usd|dolares)\s*(?:de )?risco/);
  if (risk) { r.riskUsd = +risk[1].replace(",", "."); u.push(`risco máximo ${r.riskUsd} USDT`); }
  const cap = t.match(/(?:capital|banca|saldo)(?: de)?\s*(\d+(?:[.,]\d+)?)/); if (cap) { r.capitalUsd = +cap[1].replace(",", "."); u.push(`capital ${r.capitalUsd} USDT`); }
  const rr = t.match(/(\d+(?:[.,]\d+)?)\s*(?::|x|para)\s*1\b/) ?? t.match(/\brr\s*(?:de|minimo)?\s*(\d+(?:[.,]\d+)?)/); if (rr) { r.minRR = +rr[1].replace(",", "."); u.push(`R:R mínimo ${r.minRR}`); }
  const lev = t.match(/(?:alavancagem(?: maxima)?(?: de)?\s*)(\d+)\s*x?/) ?? t.match(/\b(\d{1,3})x\b/); if (lev) { r.maxLeverage = Math.max(1, Math.min(50, +lev[1])); u.push(`alavancagem máxima ${r.maxLeverage}x`); }
  if (/conservador|seguro|baixo risco/.test(t)) { r.maxLeverage = Math.min(r.maxLeverage, 3); r.minRR = Math.max(r.minRR ?? 0, 2.5); u.push("perfil conservador (até 3x, R:R ≥ 2,5)"); }
  const syms = [...t.toUpperCase().matchAll(/\b([A-Z]{2,10})(?:\/?USDT)?\b/g)].map((m) => m[1]).filter((s) => KNOWN.has(s));
  if (syms.length) { r.symbols = [...new Set(syms)].slice(0, 10); u.push(`ativos: ${r.symbols.join(", ")}`); }
  return { ...r, understood: u };
}
const KNOWN = new Set(["BTC", "ETH", "SOL", "BNB", "XRP", "DOGE", "ADA", "AVAX", "LINK", "TON", "TRX", "DOT", "LTC", "BCH", "NEAR", "APT", "SUI", "ARB", "OP", "PEPE", "SHIB", "WIF", "INJ", "TIA", "ATOM", "FIL", "RNDR", "RENDER", "FET", "UNI", "AAVE", "XLM", "HBAR", "ICP", "TAO", "ENA", "ONDO", "JUP", "WLD", "POL", "HYPE", "TRUMP", "BONK", "FLOKI", "STX", "KAS", "ALGO", "VET", "SAND", "MANA", "AXS", "GALA", "CRV", "LDO", "MKR", "RUNE", "ORDI", "PENDLE", "JTO", "PYTH", "STRK", "ZK", "NOT", "PNUT", "XMR", "ZEC"]);

/** Hold: tendência estrutural no semanal + diário, entrada no preço atual ou num recuo até suporte/EMA 50 diária, stop abaixo do fundo semanal. */
function holdSetup(w: Candle[], d: Candle[], now: number): { sg: SetupSignal | null; why: string } {
  const sw = { symbol: "", tf: "1w" as const, candles: w, closeOnly: false, hasVolume: true, source: "", fetchedAt: "" };
  const sd = { ...sw, tf: "1d" as const, candles: d };
  const aw = analyzeTf(sw, now), ad = analyzeTf(sd, now); if (!aw || !ad) return { sg: null, why: "histórico semanal/diário insuficiente" };
  const m = consolidate({ "1w": aw, "1d": ad }, { expected: ["1w", "1d"] });
  if (aw.structure.trend === "down" || aw.bias < 15) return { sg: null, why: `semanal sem tendência de alta (viés ${aw.bias})` };
  if (ad.structure.trend === "down") return { sg: null, why: "diário em estrutura de baixa (esperar)" };
  const px = ad.price, e50d = ad.ema.e50 ?? px; const wk = closed(w, "1w", now);
  const atrW = I.lastFinite(I.atr(wk.map((c) => c.h), wk.map((c) => c.l), wk.map((c) => c.c)));
  const sup = [...(ad.structure.supports.filter((x): x is number => x !== null && x < px)), e50d < px ? e50d : NaN].filter(Number.isFinite).sort((a, b) => b - a)[0];
  const entry = sup && (px - sup) / px > 0.05 ? sup : px;
  const wLows = aw.structure.supports.filter((x): x is number => x !== null && x < entry).sort((a, b) => b - a);
  const stopBase = wLows.find((x) => (entry - x) / entry >= 0.08) ?? (entry - 2.5 * atrW);
  const stop = stopBase - 0.3 * atrW; const riskPct = ((entry - stop) / entry) * 100;
  if (!(riskPct > 0) || riskPct > 40) return { sg: null, why: `stop estrutural muito distante (${riskPct.toFixed(0)}%)` };
  const res = aw.structure.resistances.filter((x): x is number => x !== null && x > entry).sort((a, b) => a - b);
  const risk = entry - stop; const tg = res.filter((x) => x >= entry + risk); const final = tg.find((x) => x >= entry + 2 * risk) ?? entry + 2.5 * risk;
  const targets = [...tg.filter((x) => x < final).slice(0, 2), final].map(sig);
  const quality = Math.max(0, Math.min(100, Math.round(m.score)));
  return { sg: { side: "long", setup: "bos_pullback", htfTrend: aw.structure.trend, counterTrend: false, entry: sig(entry), stop: sig(stop), targets, rr: Number(((final - entry) / risk).toFixed(2)),
    riskPct: Number(riskPct.toFixed(2)), quality, confirmAt: ad.lastClosedAt, evidence: [...m.evidence.favor.slice(0, 4).map((e) => `${e.tf}: ${e.text}`), entry < px ? `Entrada em recuo até ${br(entry)} (suporte/EMA 50 diária)` : "Entrada no preço atual (perto do suporte/EMA 50 diária)"] }, why: "" };
}

/** Trade "melhor disponível": usado só quando nenhum setup passa nos critérios. Direção pela EMA 50 do tempo maior,
 *  entrada no preço atual, stop além da mínima/máxima recente (ajustado à faixa de stop do estilo) e alvos por R:R. */
export function fallbackSetup(hi: Candle[], mid: Candle[], tfs: [Timeframe, Timeframe, Timeframe], mode: Mode, market: Market, now: number): (SetupSignal & { strength: number }) | null {
  const H = closed(hi, tfs[0], now), M = closed(mid, tfs[1], now); if (H.length < 60 || M.length < 30) return null;
  const hc = H.map((c) => c.c), e50 = I.lastFinite(I.ema(hc, 50)), atrH = I.lastFinite(I.atr(H.map((c) => c.h), H.map((c) => c.l), hc));
  const px = M[M.length - 1].c; const atrM = I.lastFinite(I.atr(M.map((c) => c.h), M.map((c) => c.l), M.map((c) => c.c)));
  if (!(px > 0) || !(atrM > 0) || !(atrH > 0) || !Number.isFinite(e50)) return null;
  const strength = (hc[hc.length - 1] - e50) / atrH; const trendUp = strength >= 0;
  const side: "long" | "short" = market === "spot" || mode === "hold" ? "long" : trendUp ? "long" : "short";
  const range = mode === "hold" ? [8, 30] : MODES[mode].profile!.stopPct; const minRR = mode === "hold" ? 2 : MODES[mode].profile!.minRR;
  const recent = M.slice(-12); const swing = side === "long" ? Math.min(...recent.map((c) => c.l)) - 0.25 * atrM : Math.max(...recent.map((c) => c.h)) + 0.25 * atrM;
  let dPct = (Math.abs(px - swing) / px) * 100; dPct = Math.max(range[0], Math.min(range[1], dPct));
  const d = (px * dPct) / 100; const stop = side === "long" ? px - d : px + d;
  const k = side === "long" ? 1 : -1; const targets = [1, minRR, minRR + 1].map((r) => sig(px + k * d * r));
  const counter = side === "long" ? !trendUp : trendUp;
  const quality = Math.max(15, Math.min(50, Math.round(30 + (counter ? -15 : Math.min(20, Math.abs(strength) * 8)))));
  return { side, setup: "bos_pullback", htfTrend: trendUp ? "up" : "down", counterTrend: counter, entry: sig(px), stop: sig(stop), targets, rr: minRR + 1, riskPct: Number(dPct.toFixed(2)), quality,
    confirmAt: new Date(now).toISOString(), strength: Math.abs(strength) * (counter ? -1 : 1),
    evidence: [`${tfs[0]}: preço ${trendUp ? "acima" : "abaixo"} da EMA 50 (${Math.abs(strength).toFixed(1)} ATR) — direção ${trendUp ? "de alta" : "de baixa"}.`,
      `Stop além da ${side === "long" ? "mínima" : "máxima"} recente do ${tfs[1]} (${dPct.toFixed(2)}% da entrada).`, `Alvos por R:R: 1, ${minRR} e ${minRR + 1}.`,
      ...(counter ? ["Spot só permite compra: operação contra a tendência do tempo maior."] : [])] };
}

/** Valida o setup contra o preço de agora: pronto (perto da entrada), aguardando (limite na entrada) ou descartado. */
function revalidate(sg: SetupSignal, px: number | null): { status: Opportunity["status"]; note: string } | null {
  if (px === null) return { status: "aguardando_entrada", note: "Preço atual indisponível — envie como ordem limitada na entrada." };
  const long = sg.side === "long", risk = Math.abs(sg.entry - sg.stop);
  if (long ? px <= sg.stop : px >= sg.stop) return null;                                         // já invalidou
  if (long ? px >= sg.targets[0] : px <= sg.targets[0]) return null;                             // já andou até o 1º alvo (não persegue)
  const away = (long ? px - sg.entry : sg.entry - px) / risk;
  if (away <= 0.3 && away >= -0.5) return { status: "pronta", note: `Preço atual ${br(px)} dentro da condição de entrada.` };
  return { status: "aguardando_entrada", note: away > 0 ? `Preço ${br(px)} já se afastou ${away.toFixed(1)}R da entrada — use ordem limitada em ${br(sg.entry)} (não perseguir).` : `Preço ${br(px)} abaixo da entrada — aguarde nova confirmação ou use limite.` };
}

export async function findOpportunities(req0: Request, now = Date.now()): Promise<Result> {
  const req: Request = { ...req0, market: "futures", riskUsd: Math.max(0.5, Math.min(100_000, req0.riskUsd || 10)), maxLeverage: req0.mode === "hold" ? 1 : Math.max(1, Math.min(50, req0.maxLeverage || 1)) };
  const cfg = MODES[req.mode]; const minRR = Math.max(1, req.minRR ?? cfg.profile?.minRR ?? 2);
  const warnings: string[] = []; const discarded: Record<string, number> = {}; const drop = (k: string) => { discarded[k] = (discarded[k] ?? 0) + 1; };
  const all = await cryptoUniverse(Math.max(60, cfg.universe));
  let uni = req.symbols?.length ? all.filter((u) => req.symbols!.includes(u.symbol.replace(/USDT$/, ""))) : all.slice(0, req0.universe ?? cfg.universe);
  if (req.symbols?.length) { const missing = req.symbols.filter((s) => !uni.some((u) => u.symbol === `${s}USDT`)); if (missing.length) warnings.push(`Sem par em USDT com liquidez para: ${missing.join(", ")}.`); }
  uni = uni.filter((u) => { if (u.quoteVolume < cfg.minVolUsd) { drop("liquidez abaixo do mínimo do modo"); return false; } return true; });
  const [book, rules, tickers] = await Promise.all([cryptoBook(uni.map((u) => u.symbol)).catch(() => null), req.market === "futures" ? linearInstruments() : Promise.resolve(null), req.market === "futures" ? linearTickers() : Promise.resolve(null)]);
  if (!book) warnings.push("Spread não verificado agora (livro de ofertas indisponível).");
  if (req.market === "futures" && !rules) warnings.push("Regras de contrato da Bybit indisponíveis agora — tamanhos aproximados, sem verificação de mínimo/passo.");
  if (req.market === "futures" && !tickers) warnings.push("Funding indisponível agora.");
  const tfs: [Timeframe, Timeframe, Timeframe] = cfg.profile ? cfg.profile.tf : ["1w", "1d", "4h"];
  const found: { u: (typeof uni)[number]; sg: SetupSignal; closedAt: string }[] = []; let eligible = 0;
  for (let i = 0; i < uni.length; i += 6) {
    const res = await Promise.allSettled(uni.slice(i, i + 6).map(async (u) => {
      const b = book?.get(u.symbol); if (b && Number.isFinite(b.spreadPct) && b.spreadPct > cfg.maxSpreadPct) { drop("spread excessivo"); return; }
      if (req.market === "futures" && rules && !rules.has(u.symbol)) { drop("sem contrato perpétuo na Bybit"); return; }
      const sym = cryptoProvider.resolve(u.symbol)!; eligible++;
      if (req.mode === "hold") {
        const [w, d] = await Promise.all([cryptoProvider.candles(sym, "1w", 200), cryptoProvider.candles(sym, "1d", 300)]);
        const h = holdSetup(w.candles, d.candles, now); if (!h.sg) { drop(h.why.startsWith("histórico") ? "dados insuficientes" : "sem tendência estrutural"); return; }
        found.push({ u, sg: h.sg, closedAt: new Date(closed(d.candles, "1d", now).slice(-1)[0].t + TF_MS["1d"]).toISOString() }); return;
      }
      const [a, bb, c] = await Promise.all(tfs.map((tf) => cryptoProvider.candles(sym, tf, tf === tfs[2] ? 200 : 300, { fresh: true })));
      const e = explainSetup({ c4: a.candles, c1: bb.candles, c15: c.candles, now, profile: { ...cfg.profile!, minRR } });
      if (!e.signal) { drop([...e.long, ...e.short].some((x) => /insuficiente/.test(x)) ? "dados insuficientes" : "sem setup confirmado agora"); return; }
      if (req.market === "spot" && e.signal.side === "short") { drop("short não disponível no spot"); return; }
      found.push({ u, sg: e.signal, closedAt: new Date(closed(c.candles, tfs[2], now).slice(-1)[0].t + TF_MS[tfs[2]]).toISOString() });
    }));
    res.forEach((r) => { if (r.status === "rejected") drop("falha ao ler dados"); });
  }
  const build = (u: (typeof uni)[number], sg: SetupSignal, closedAt: string, fb: boolean): Opportunity | null => {
    const b = book?.get(u.symbol) ?? null; const px = b ? b.mid : null;
    const v = fb ? { status: "pronta" as const, note: "Entrada no preço atual (melhor trade disponível)." } : revalidate(sg, px); if (!v) { drop("preço já invalidou ou passou do alvo"); return null; }
    const rr = Math.abs(sg.targets[sg.targets.length - 1] - sg.entry) / Math.abs(sg.entry - sg.stop); if (!fb && rr < minRR) { drop("R:R abaixo do mínimo"); return null; }
    const r: InstrumentRules | null = req.market === "futures" ? rules?.get(u.symbol) ?? null : null;
    const t = r?.tickSize ?? 0; const entry = roundTick(sg.entry, t), stop = roundTick(sg.stop, t), targets = sg.targets.map((x) => roundTick(x, t));
    const feeRate = req.market === "futures" ? cfg.feeFut : cfg.feeSpot;
    const sizing = sizePosition({ side: sg.side, entry, stop, riskUsd: req.riskUsd, capitalUsd: req.capitalUsd, maxLeverage: req.market === "futures" ? req.maxLeverage : 1, feeRate, slipPct: cfg.slipPct, rules: r, market: req.market });
    if (!sizing.ok) { drop("quantidade/risco incompatível com as regras"); return null; }
    if (sizing.marginExceeds && !fb) { drop("margem maior que o capital"); return null; }
    const reward = Math.abs(targets[targets.length - 1] - entry) * sizing.qty; const costs = sizing.feesEst + sizing.slipEst + (b && Number.isFinite(b.spreadPct) ? sizing.notional * b.spreadPct / 100 : 0);
    if (reward <= 0 || (!fb && costs / reward > 0.25)) { drop("custos eliminam a vantagem"); return null; }
    const tk = tickers?.get(u.symbol) ?? null;
    const funding = req.market === "futures" ? { rate: tk?.fundingRate ?? null, next: tk?.nextFundingTime ?? null, note: tk?.fundingRate === null || !tk ? "Funding indisponível." : `${(tk.fundingRate! * 100).toFixed(4)}% a cada 8h — ${(sg.side === "long") === (tk.fundingRate! > 0) ? "esta posição PAGA" : "esta posição RECEBE"} (~${Math.abs(tk.fundingRate! * sizing.notional).toFixed(2)} USDT por período).` } : null;
    const liq = Math.max(0, Math.min(100, (Math.log10(u.quoteVolume) - 7) / 3 * 100));
    const costScore = Math.max(0, 100 * (1 - Math.min(1, (costs / reward) * 4)));
    const rrScore = Math.max(0, Math.min(100, ((rr - 1) / 3) * 100));
    const parts = [{ label: "Qualidade do setup", value: sg.quality, weight: 0.5 }, { label: "Liquidez (volume 24h)", value: Math.round(liq), weight: 0.2 }, { label: "Custos vs. ganho", value: Math.round(costScore), weight: 0.2 }, { label: "Relação risco/retorno", value: Math.round(rrScore), weight: 0.1 }];
    const score = Math.round(parts.reduce((a, p) => a + p.value * p.weight, 0));
    const risks = [...(sg.counterTrend ? [`Contra a tendência do ${tfs[0]}.`] : []), ...sg.evidence.filter((x) => /esticado|reduzida/.test(x)),
      ...(funding?.rate !== null && funding?.rate !== undefined && (sg.side === "long") === (funding.rate > 0) && Math.abs(funding.rate) > 0.0003 ? ["Funding alto contra a posição."] : []),
      ...(b && b.spreadPct > cfg.maxSpreadPct / 2 ? [`Spread de ${b.spreadPct.toFixed(3)}%.`] : []), ...sizing.notes,
      ...(req.market === "futures" ? ["Alavancagem acelera perdas; a liquidação é aproximada."] : [])];
    if (fb) risks.unshift("Melhor trade disponível agora, abaixo dos critérios normais do estilo: nenhum setup confirmado passou nos filtros. Considere reduzir o risco.");
    const dir = sg.side === "long" ? "alta" : "baixa";
    return ({ id: createHash("sha1").update(`${req.mode}|${u.symbol}|${sg.side}|${entry}|${stop}|${sg.confirmAt}`).digest("hex").slice(0, 16), rank: 0, mode: req.mode, modeLabel: cfg.label, horizon: cfg.horizon,
      market: req.market, symbol: u.symbol, display: `${u.symbol.replace(/USDT$/, "")}/USDT`, side: sg.side, setup: fb ? `Melhor disponível (tendência do ${tfs[0]})` : req.mode === "hold" ? "Tendência estrutural (semanal + diário)" : SETUP_NAMES[sg.setup],
      entry, entryType: v.status === "pronta" ? "mercado" : "limite", trigger: fb ? "Entrada a mercado agora (sem gatilho confirmado)" : req.mode === "hold" ? "Compra em futuros 1x no preço de entrada (limite)" : `Confirmado no fechamento do ${tfs[2]} (${new Date(sg.confirmAt).toLocaleString("pt-BR", { timeZone: "America/Sao_Paulo", hour: "2-digit", minute: "2-digit", day: "2-digit", month: "2-digit" })})`,
      stop, targets, rr: Number(rr.toFixed(2)), rr1: Number((Math.abs(targets[0] - entry) / Math.abs(entry - stop)).toFixed(2)), quality: sg.quality, score, scoreParts: parts,
      sizing, riskUsd: req.riskUsd, feeRate, slipPct: cfg.slipPct, spreadPct: b && Number.isFinite(b.spreadPct) ? Number(b.spreadPct.toFixed(4)) : null, quoteVolume: u.quoteVolume, funding,
      evidence: sg.evidence, risks, invalidation: [`Fechamento além do stop ${stop} (${tfs[1]}).`, `Estrutura de ${dir} perdida no ${tfs[1]} antes da entrada.`, `Sem entrada até ${new Date(Date.parse(sg.confirmAt) + cfg.validForMs).toLocaleString("pt-BR", { timeZone: "America/Sao_Paulo", hour: "2-digit", minute: "2-digit", day: "2-digit", month: "2-digit" })} — o setup expira.`],
      alternative: `Se o preço perder ${stop}, o cenário de ${dir} fica invalidado e o mais provável passa a ser a continuação contrária até a próxima liquidez; não reentrar sem novo sinal.`,
      status: v.status, statusNote: v.note, price: px !== null ? sig(px) : null, analyzedAt: new Date(now).toISOString(), candlesClosedAt: closedAt, validUntil: new Date(Date.parse(sg.confirmAt) + cfg.validForMs).toISOString(),
      source: "Binance (velas e livro públicos)" + (req.market === "futures" ? " · Bybit (contrato e funding)" : ""), rulesVerified: !!r?.verified, tf: tfs, fallback: fb });
  };
  const ops: Opportunity[] = found.map(({ u, sg, closedAt }) => build(u, sg, closedAt, false)).filter((o): o is Opportunity => o !== null);
  // ranking transparente; um setup por ativo; no máximo 3
  const seen = new Set<string>(); const top = ops.sort((a, b) => b.score - a.score).filter((o) => (seen.has(o.symbol) ? false : (seen.add(o.symbol), true))).slice(0, 3).map((o, i) => ({ ...o, rank: i + 1 }));
  // Sem setup aprovado: por padrão recomenda AGUARDAR. Só com allowFallback (o usuário pediu "ver mesmo assim")
  // entrega o melhor disponível entre os mais líquidos, marcado como abaixo dos critérios.
  if (!top.length && !req.allowFallback) warnings.unshift("Nenhuma oportunidade atende aos critérios mínimos agora. Recomendação: aguardar um setup melhor.");
  if (!top.length && req.allowFallback) {
    const pool = (req.symbols?.length ? all.filter((u) => req.symbols!.includes(u.symbol.replace(/USDT$/, ""))) : all).filter((u) => !(req.market === "futures" && rules && !rules.has(u.symbol))).slice(0, 8);
    const tf3: [Timeframe, Timeframe, Timeframe] = req.mode === "hold" ? ["1w", "1d", "4h"] : tfs;
    const cand = (await Promise.allSettled(pool.map(async (u) => {
      const sym = cryptoProvider.resolve(u.symbol)!; const [h, m] = await Promise.all([cryptoProvider.candles(sym, tf3[0], 200), cryptoProvider.candles(sym, tf3[1], 200, { fresh: true })]);
      const sg = fallbackSetup(h.candles, m.candles, tf3, req.mode, req.market, now); return sg ? { u, sg, closedAt: new Date(closed(m.candles, tf3[1], now).slice(-1)[0].t + TF_MS[tf3[1]]).toISOString() } : null;
    }))).flatMap((r) => (r.status === "fulfilled" && r.value ? [r.value] : [])).sort((a, b) => b.sg.strength - a.sg.strength || b.u.quoteVolume - a.u.quoteVolume);
    for (const c of cand) { const o = build(c.u, c.sg, c.closedAt, true); if (o) { top.push({ ...o, rank: 1 }); break; } }
    if (top.length) warnings.unshift("Nenhum setup confirmado passou nos critérios agora. Abaixo está o melhor trade disponível para este estilo — mais fraco que o normal.");
  }
  if (req.mode === "hold" && top.length) warnings.push("Hold em futuros: a posição paga ou recebe funding a cada 8h. Confira a taxa no terminal antes de entrar.");
  return { request: req, opportunities: top, scanned: uni.length, eligible, discarded, generatedAt: new Date(now).toISOString(), source: "Binance (dados públicos)", warnings, disclaimer: DISCLAIMER };
}
