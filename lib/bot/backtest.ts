import type { C } from "./ind";
import type { Side, Strategy } from "./strategies";

/** Custos conservadores de futuros perpétuos (Bybit): taxa taker nos dois lados, slippage em entradas e stops, funding sempre contra. */
export const COSTS = { fee: 0.00055, slip: 0.0003, fundingPer8h: 0.0001 };
export interface Trade { side: Side; entryT: number; exitT: number; entry: number; exit: number; qty: number; pnl: number; r: number; reason: "stop" | "target" | "exit" | "time" | "end"; bars: number }
export interface Stats { trades: number; wins: number; winRate: number; pf: number; expR: number; retPct: number; maxDD: number; avgBars: number }
export interface Opts { start?: number; end?: number; equity?: number; riskPct?: number; maxLev?: number; marginPct?: number }

/** Simulação vela a vela de UM ativo: sinal no fechamento → entrada na abertura seguinte; stop antes do alvo quando os dois cabem na mesma vela. */
export function simulate(c: C[], strat: Strategy, p: Record<string, number>, o: Opts = {}): { trades: Trade[]; equity: number[] } {
  const ctx = strat.prepare(c, p); const riskPct = o.riskPct ?? 0.01, maxLev = o.maxLev ?? 5; let eq = o.equity ?? 1000;
  const start = Math.max(ctx.warmup, o.start ?? 0), end = Math.min(c.length, o.end ?? c.length);
  const trades: Trade[] = []; const curve: number[] = [];
  let pos: { side: Side; entry: number; stop: number; target: number | null; trail: number | null; qty: number; risk: number; i0: number; maxBars: number } | null = null;
  const close = (i: number, px: number, reason: Trade["reason"]) => {
    const pp = pos!; const dir = pp.side === "long" ? 1 : -1; const hours = ((c[i].t - c[pp.i0].t) / 3600e3) + 1;
    const gross = pp.qty * (px - pp.entry) * dir; const fees = pp.qty * (pp.entry + px) * COSTS.fee; const fund = pp.qty * pp.entry * COSTS.fundingPer8h * (hours / 8);
    const pnl = gross - fees - fund; eq += pnl; trades.push({ side: pp.side, entryT: c[pp.i0].t, exitT: c[i].t, entry: pp.entry, exit: px, qty: pp.qty, pnl, r: pnl / pp.risk, reason, bars: i - pp.i0 + 1 }); pos = null;
  };
  for (let i = start; i < end; i++) {
    const x = c[i];
    if (pos) {
      const L = pos.side === "long";
      // 1) stop (com gap: executa no pior entre stop e abertura) 2) alvo
      if (L ? x.l <= pos.stop : x.h >= pos.stop) close(i, (L ? Math.min(pos.stop, x.o) : Math.max(pos.stop, x.o)) * (L ? 1 - COSTS.slip : 1 + COSTS.slip), "stop");
      else if (pos.target !== null && (L ? x.h >= pos.target : x.l <= pos.target)) close(i, L ? Math.max(pos.target, x.o) : Math.min(pos.target, x.o), "target");
      else if (ctx.exit?.(i, pos.side)) close(i, x.c * (L ? 1 - COSTS.slip : 1 + COSTS.slip), "exit");
      else if (i - pos.i0 + 1 >= pos.maxBars) close(i, x.c * (L ? 1 - COSTS.slip : 1 + COSTS.slip), "time");
      else if (pos.trail && Number.isFinite(ctx.atr[i])) pos.stop = L ? Math.max(pos.stop, x.c - pos.trail * ctx.atr[i]) : Math.min(pos.stop, x.c + pos.trail * ctx.atr[i]);
    }
    if (!pos && i + 1 < end) {
      const s = ctx.signal(i);
      if (s) {
        const L = s.side === "long"; const entry = c[i + 1].o * (L ? 1 + COSTS.slip : 1 - COSTS.slip); const dist = L ? entry - s.stop : s.stop - entry;
        if (dist > 0 && dist / entry > 0.001 && (s.target === null || (L ? s.target > entry : s.target < entry))) {
          const risk = eq * riskPct; const qty = Math.min(risk / dist, (eq * (o.marginPct ?? 1) * maxLev) / entry);
          pos = { side: s.side, entry, stop: s.stop, target: s.target, trail: s.trailAtr, qty, risk: qty * dist, i0: i + 1, maxBars: s.maxBars };
          // a vela de entrada também pode bater o stop/alvo: avalia já na i+1 (próxima iteração começa em i+1)
        }
      }
    }
    curve.push(eq);
  }
  if (pos) close(end - 1, c[end - 1].c, "end");
  return { trades, equity: curve };
}

export function stats(trades: Trade[], curve: number[], start = 1000): Stats {
  const wins = trades.filter((t) => t.pnl > 0); const gw = wins.reduce((s, t) => s + t.pnl, 0), gl = -trades.filter((t) => t.pnl <= 0).reduce((s, t) => s + t.pnl, 0);
  let peak = start, dd = 0; for (const e of curve) { peak = Math.max(peak, e); dd = Math.max(dd, (peak - e) / peak); }
  const endEq = curve.length ? curve[curve.length - 1] : start;
  return { trades: trades.length, wins: wins.length, winRate: trades.length ? wins.length / trades.length : 0, pf: gl > 0 ? gw / gl : gw > 0 ? 99 : 0,
    expR: trades.length ? trades.reduce((s, t) => s + t.r, 0) / trades.length : 0, retPct: (endEq / start - 1) * 100, maxDD: dd * 100, avgBars: trades.length ? trades.reduce((s, t) => s + t.bars, 0) / trades.length : 0 };
}
