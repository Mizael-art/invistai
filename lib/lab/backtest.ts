/** Motor de backtest do TRADEON. O mesmo cálculo serve ao backtest, ao otimizador, ao descobridor, ao scanner e ao acompanhamento ao vivo.
 *  Regras de honestidade: o sinal nasce no FECHAMENTO da vela e a entrada é na ABERTURA da vela seguinte; se stop e alvo cabem na mesma vela, conta stop;
 *  taxa e escorregão entram dos dois lados; só uma posição por vez; nenhum dado futuro é lido. */
import type { Candle } from "@/lib/futures/market";
import { atr14 } from "@/lib/chart/conds";
import { pivots } from "@/lib/chart/math";
import { DEF_EXIT, signals, type Dir, type Exit, type Signal, type Strategy } from "@/lib/chart/strategy";

export interface Cfg { capital: number; /** % da conta arriscada por trade */ risk: number; /** taxa por lado, % */ fee: number; /** escorregão por lado, % */ slip: number; /** alavancagem máxima */ lev: number; /** custo de funding a cada 8 h, % sobre a posição (pago por quem compra; quem vende recebe) */ funding: number; /** reinveste o lucro */ compound: boolean }
export const DEF_CFG: Cfg = { capital: 1000, risk: 1, fee: 0.055, slip: 0.02, lev: 10, funding: 0.01, compound: true };
export type Why = "stop" | "alvo" | "móvel" | "empate" | "tempo" | "sinal" | "aberta" | "liquidação";
export interface Trade { dir: Dir; i: number; o: number; t: number; e: number; x: number; to: number; stop: number; tp: number | null; r: number; pnl: number; pct: number; fees: number; bars: number; why: Why; mae: number; mfe: number; qty: number }
export interface Metrics { trades: number; wins: number; losses: number; winRate: number; net: number; netPct: number; gross: number; grossLoss: number; pf: number | null; maxDd: number; sharpe: number | null; sortino: number | null; expectancy: number; avgR: number; avgWin: number; avgLoss: number; rr: number | null; recovery: number | null; streakW: number; streakL: number; fees: number; exposure: number; avgBars: number; perMonth: number; /** estatística t do resultado em R */ tstat: number | null; buyHold: number }
export interface Result { trades: Trade[]; equity: { t: number; v: number; dd: number }[]; m: Metrics; open: Trade | null; from: number; to: number; bars: number; signals: number; skipped: number }
export interface Plan { sig: Signal[]; exit: Exit; /** fechamento pedido por script ou sinal: índice da vela → direção que sai (ou ambas) */ close?: Map<number, Dir | "both"> }

const clampCfg = (c: Partial<Cfg>): Cfg => { const x = { ...DEF_CFG, ...c }, k = (v: number, a: number, b: number, d: number) => (Number.isFinite(v) ? Math.min(b, Math.max(a, v)) : d); return { capital: k(x.capital, 1, 1e9, 1000), risk: k(x.risk, 0.01, 100, 1), fee: k(x.fee, 0, 5, 0.055), slip: k(x.slip, 0, 5, 0.02), lev: k(x.lev, 0.1, 125, 10), funding: k(x.funding, -1, 1, 0), compound: x.compound !== false }; };
export { clampCfg };
/** Último fundo (compra) ou topo (venda) já confirmado em cada vela. */
function lastPivots(d: Candle[]) { const lo = new Float64Array(d.length).fill(NaN), hi = new Float64Array(d.length).fill(NaN), pv = pivots(d.map((x) => x.h), d.map((x) => x.l), 5); let k = 0, a = NaN, b = NaN; for (let i = 0; i < d.length; i++) { for (; k < pv.length && pv[k].at <= i; k++) if (pv[k].k === "l") a = pv[k].p; else b = pv[k].p; lo[i] = a; hi[i] = b; } return { lo, hi }; }
const cache = new WeakMap<Candle[], { a: number[]; p: ReturnType<typeof lastPivots> }>();
const base = (d: Candle[]) => { let c = cache.get(d); if (!c) cache.set(d, (c = { a: atr14(d), p: lastPivots(d) })); return c; };

export function planOf(d: Candle[], s: Strategy): Plan { return { sig: signals(d, s), exit: s.exit ?? DEF_EXIT }; }
/** `from`/`to` limitam as ENTRADAS (índices); os indicadores usam as velas anteriores como aquecimento. */
export function backtest(d: Candle[], plan: Plan, cfg: Partial<Cfg> = {}, from = 0, to = d.length): Result {
  const c = clampCfg(cfg), { a, p } = base(d), x = plan.exit, step = d.length > 1 ? d[1].t - d[0].t : 36e5, bySig = new Map<number, Signal>(); for (const s of plan.sig) if (!bySig.has(s.i)) bySig.set(s.i, s);
  let eq = c.capital, peak = eq, maxDd = 0, skipped = 0, inBars = 0; const trades: Trade[] = [], equity: Result["equity"] = []; let pos: (Trade & { sg: 1 | -1; cur: number; left: number; best: number; risk0: number; partDone: boolean; be: boolean; moved: boolean; cash: number }) | null = null;
  const end = Math.min(to, d.length), first = Math.max(0, from);
  const settle = (px: number, i: number, why: Why) => { const q = pos!, out = px * (1 - (q.sg * c.slip) / 100), fee = (out * q.left * c.fee) / 100; q.cash += q.sg * (out - q.e) * q.left - fee; q.fees += fee; q.x = out; q.o = i; q.to = d[i].t; q.why = why; q.pnl = q.cash; q.r = q.risk0 > 0 ? q.pnl / q.risk0 : 0; q.pct = (q.pnl / Math.max(1e-9, eq)) * 100; q.bars = i - q.i; eq = Math.max(0, eq + q.pnl); const { sg: _a, cur: _b, left: _c, best: _d, risk0: _e, partDone: _f, be: _g, moved: _h, cash: _i, ...t } = q; trades.push(t); pos = null; };
  for (let i = first; i < end; i++) {
    const k = d[i];
    // 1) entrada pedida no fechamento da vela anterior
    const s = i > first ? bySig.get(i - 1) : undefined;
    if (pos && s && s.dir !== pos.dir) settle(k.o, i, "sinal"); else if (pos && plan.close?.has(i - 1)) { const w = plan.close.get(i - 1); if (w === "both" || w === pos.dir) settle(k.o, i, "sinal"); }
    if (!pos && s && eq > 0) {
      const sg: 1 | -1 = s.dir === "long" ? 1 : -1, e: number = k.o * (1 + (sg * c.slip) / 100), A = a[i - 1]; let st: number = s.stop ?? (x.stop.t === "pct" ? e * (1 - (sg * x.stop.v) / 100) : x.stop.t === "atr" ? e - sg * x.stop.v * A : (sg > 0 ? p.lo[i - 1] : p.hi[i - 1]) - sg * x.stop.v * A);
      if (x.stop.t === "swing" && s.stop === undefined && (!Number.isFinite(st) || sg * (e - st) <= 0.1 * A || sg * (e - st) > 8 * A)) st = e - sg * 1.5 * A;
      const dist: number = sg * (e - st);
      if (!(dist > 0) || !Number.isFinite(dist) || st <= 0) skipped++;
      else { const tp: number | null = s.tp !== undefined ? (sg * (s.tp - e) > 0 ? s.tp : null) : x.tp.t === "none" ? null : x.tp.t === "r" ? e + sg * x.tp.v * dist : x.tp.t === "pct" ? e * (1 + (sg * x.tp.v) / 100) : e + sg * x.tp.v * A, bk = c.compound ? eq : Math.min(eq, c.capital), qty = Math.min((bk * c.risk) / 100 / dist, (bk * c.lev) / e), fee = (e * qty * c.fee) / 100;
        pos = { dir: s.dir, i, o: i, t: k.t, e, x: e, to: k.t, stop: st, tp, r: 0, pnl: 0, pct: 0, fees: fee, bars: 0, why: "aberta", mae: 0, mfe: 0, qty, sg, cur: st, left: qty, best: e, risk0: dist * qty, partDone: false, be: false, moved: false, cash: -fee }; }
    }
    // 2) a vela anda: primeiro o pior caso
    if (pos) {
      const q: NonNullable<typeof pos> = pos, sg = q.sg, dist = Math.abs(q.e - q.stop); inBars++;
      if (c.funding && Math.floor((k.t + step) / 288e5) > Math.floor(k.t / 288e5)) q.cash -= (sg * k.c * q.left * c.funding * Math.max(1, Math.floor(step / 288e5))) / 100;
      const bad = sg > 0 ? k.l : k.h, good = sg > 0 ? k.h : k.l; q.mae = Math.min(q.mae, (sg * (bad - q.e)) / dist); q.mfe = Math.max(q.mfe, (sg * (good - q.e)) / dist);
      const liq = q.e * (1 - sg / c.lev);
      if (sg * (q.cur - liq) < 0 && sg * (bad - liq) <= 0) settle(liq, i, "liquidação");
      else if (sg * (bad - q.cur) <= 0) settle(sg * (k.o - q.cur) < 0 ? k.o : q.cur, i, q.moved ? "móvel" : q.be ? "empate" : "stop");
      else {
        if (x.part && !q.partDone && sg * (good - (q.e + sg * x.part.r * dist)) >= 0 && (q.tp === null || sg * (q.tp - (q.e + sg * x.part.r * dist)) > 0)) { const px = (q.e + sg * x.part.r * dist) * (1 - (sg * c.slip) / 100), n = (q.qty * x.part.pct) / 100, fee = (px * n * c.fee) / 100; q.cash += sg * (px - q.e) * n - fee; q.fees += fee; q.left -= n; q.partDone = true; }
        if (q.tp !== null && sg * (good - q.tp) >= 0) settle(q.tp, i, "alvo");
        else if (x.bars && i - q.i + 1 >= x.bars) settle(k.c, i, "tempo");
        else { // o stop só anda no fechamento: vale a partir da próxima vela
          if (sg * (good - q.best) > 0) q.best = good; if (x.be && !q.be && sg * (q.best - (q.e + sg * x.be * dist)) >= 0 && sg * (q.e - q.cur) > 0) { q.cur = q.e; q.be = true; }
          if (x.trail && a[i] > 0) { const n = q.best - sg * x.trail * a[i]; if (sg * (n - q.cur) > 0) { q.cur = n; q.moved = true; } } }
      }
    }
    const cur = pos as typeof pos, val = eq + (cur ? cur.cash + cur.sg * (k.c - cur.e) * cur.left : 0); peak = Math.max(peak, val); const dd = peak > 0 ? ((peak - val) / peak) * 100 : 0; maxDd = Math.max(maxDd, dd); equity.push({ t: k.t, v: val, dd });
  }
  let open: Trade | null = null; const left = pos as typeof pos; if (left && end > first) { const px = d[end - 1].c, pnl = left.cash + left.sg * (px - left.e) * left.left, { sg: _a, cur, left: _c, best: _d, risk0, partDone: _f, be: _g, moved: _h, cash: _i, ...t } = left; open = { ...t, stop: cur, x: px, o: end - 1, to: d[end - 1].t, pnl, r: risk0 > 0 ? pnl / risk0 : 0, pct: (pnl / eq) * 100, bars: end - 1 - t.i }; }
  return { trades, equity, m: metrics(trades, equity, c.capital, maxDd, inBars, d, first, end), open, from: d[first]?.t ?? 0, to: d[end - 1]?.t ?? 0, bars: Math.max(0, end - first), signals: plan.sig.filter((q) => q.i >= first && q.i < end).length, skipped };
}
const mean = (l: number[]) => (l.length ? l.reduce((a, b) => a + b, 0) / l.length : 0), sd = (l: number[]) => { if (l.length < 2) return 0; const m = mean(l); return Math.sqrt(l.reduce((a, b) => a + (b - m) ** 2, 0) / (l.length - 1)); };
function metrics(t: Trade[], eq: Result["equity"], cap: number, maxDd: number, inBars: number, d: Candle[], from: number, to: number): Metrics {
  const w = t.filter((x) => x.pnl > 0), l = t.filter((x) => x.pnl <= 0), g = w.reduce((a, x) => a + x.pnl, 0), gl = -l.reduce((a, x) => a + x.pnl, 0), net = t.reduce((a, x) => a + x.pnl, 0); let sw = 0, sl = 0, cw = 0, cl = 0; for (const x of t) { if (x.pnl > 0) { cw++; cl = 0; } else { cl++; cw = 0; } sw = Math.max(sw, cw); sl = Math.max(sl, cl); }
  // Sharpe e Sortino com o retorno de cada dia (UTC), anualizados por 365
  const days: number[] = []; let key = -1, prev = cap, last = cap; for (const x of eq) { const k = Math.floor(x.t / 864e5); if (k !== key) { if (key >= 0) { days.push(prev > 0 ? last / prev - 1 : 0); prev = last; } key = k; } last = x.v; } if (key >= 0) days.push(prev > 0 ? last / prev - 1 : 0);
  const s = sd(days), dn = Math.sqrt(mean(days.map((x) => Math.min(0, x) ** 2))), en = days.length >= 20, rs = t.map((x) => x.r), sr = sd(rs), months = Math.max(1 / 30, ((d[to - 1]?.t ?? 0) - (d[from]?.t ?? 0)) / 2592e6), aw = mean(w.map((x) => x.pnl)), al = -mean(l.map((x) => x.pnl)), worst = Math.max(0, ...eq.map(((pk) => (x: { v: number }) => { pk = Math.max(pk, x.v); return pk - x.v; })(cap)));
  return { trades: t.length, wins: w.length, losses: l.length, winRate: t.length ? (w.length / t.length) * 100 : 0, net, netPct: (net / cap) * 100, gross: g, grossLoss: gl, pf: gl > 0 ? g / gl : null, maxDd, sharpe: en && s > 0 ? (mean(days) / s) * Math.sqrt(365) : null, sortino: en && dn > 0 ? (mean(days) / dn) * Math.sqrt(365) : null, expectancy: t.length ? net / t.length : 0, avgR: mean(rs), avgWin: aw, avgLoss: al, rr: al > 0 && w.length ? aw / al : null, recovery: worst > 0 ? net / worst : null, streakW: sw, streakL: sl, fees: t.reduce((a, x) => a + x.fees, 0), exposure: to > from ? (inBars / (to - from)) * 100 : 0, avgBars: mean(t.map((x) => x.bars)), perMonth: t.length / months, tstat: t.length > 2 && sr > 0 ? (mean(rs) / sr) * Math.sqrt(t.length) : null, buyHold: d[from] && d[to - 1] ? (d[to - 1].c / d[from].o - 1) * 100 : 0 };
}
/** Quebra o resultado por mês, hora, dia da semana e direção (UTC). */
export function breakdown(t: Trade[]) {
  const g = (f: (x: Trade) => string) => { const m = new Map<string, { n: number; w: number; pnl: number; r: number }>(); for (const x of t) { const k = f(x), v = m.get(k) ?? { n: 0, w: 0, pnl: 0, r: 0 }; v.n++; if (x.pnl > 0) v.w++; v.pnl += x.pnl; v.r += x.r; m.set(k, v); } return [...m].map(([k, v]) => ({ k, ...v })); }, D = ["dom", "seg", "ter", "qua", "qui", "sex", "sáb"];
  return { month: g((x) => new Date(x.to).toISOString().slice(0, 7)).sort((a, b) => a.k.localeCompare(b.k)), hour: g((x) => String(new Date(x.t).getUTCHours()).padStart(2, "0")).sort((a, b) => a.k.localeCompare(b.k)), day: g((x) => D[new Date(x.t).getUTCDay()]).sort((a, b) => D.indexOf(a.k) - D.indexOf(b.k)), dir: g((x) => (x.dir === "long" ? "Compra" : "Venda")), why: g((x) => x.why) };
}
/** Qualidade das velas usadas: buracos, repetidas e valores impossíveis. */
export function quality(d: Candle[], ms: number) { let gaps = 0, missing = 0, bad = 0, dup = 0, zero = 0; d.forEach((x, i) => { if (!(x.h >= Math.max(x.o, x.c) - 1e-12 && x.l <= Math.min(x.o, x.c) + 1e-12 && x.l > 0)) bad++; if (x.v === 0) zero++; if (i) { const k = Math.round((x.t - d[i - 1].t) / ms); if (k <= 0) dup++; else if (k > 1 && ms < 2592e6) { gaps++; missing += k - 1; } } }); return { bars: d.length, gaps, missing, bad, dup, zero, cover: d.length ? (d.length / (d.length + missing)) * 100 : 0 }; }
