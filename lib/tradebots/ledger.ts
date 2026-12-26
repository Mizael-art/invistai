import type { BotFill } from "@/lib/broker/bots";
/** Livro-caixa REAL do robô: aplica as execuções da corretora (só as do robô, pelo prefixo do ID) e calcula o P&L realizado e as taxas cobradas.
 *  Usado no lugar da estimativa quando a corretora informa as execuções com o ID do cliente (Bybit e demo). */
export interface Book { q: number; avg: number; realized: number; fees: number }
export interface Ledger { books: Record<string, Book>; last: number; seen: string[] }
export const emptyLedger = (since: number): Ledger => ({ books: {}, last: since, seen: [] });
export function applyFills(L: Ledger, symbol: string, fills: BotFill[], prefix: string): { realized: number; fees: number } {
  const b = (L.books[symbol] ||= { q: 0, avg: 0, realized: 0, fees: 0 }); let realized = 0, fees = 0;
  for (const f of [...fills].sort((x, y) => x.time - y.time)) {
    if (!f.clientId.startsWith(prefix) || L.seen.includes(f.id) || !(f.qty > 0)) continue;
    L.seen.push(f.id); fees += f.fee; b.fees += f.fee; L.last = Math.max(L.last, f.time);
    const q = f.side === "buy" ? f.qty : -f.qty;
    if (b.q === 0 || Math.sign(b.q) === Math.sign(q)) { b.avg = (b.avg * Math.abs(b.q) + f.price * Math.abs(q)) / (Math.abs(b.q) + Math.abs(q)); b.q += q; continue; }
    const close = Math.min(Math.abs(b.q), Math.abs(q)); const pnl = close * (f.price - b.avg) * Math.sign(b.q); realized += pnl; b.realized += pnl;
    const nq = b.q + q; if (Math.abs(nq) < 1e-12) { b.q = 0; b.avg = 0; } else if (Math.sign(nq) !== Math.sign(b.q)) { b.q = nq; b.avg = f.price; } else b.q = nq;
  }
  if (L.seen.length > 400) L.seen = L.seen.slice(-400);
  return { realized, fees };
}
/** Curva de resultado (1 ponto por hora, até 30 dias) e a pior queda a partir de um topo, em % do capital. */
export function pushCurve(curve: { t: number; v: number }[] | undefined, pnl: number, now = Date.now()): { t: number; v: number }[] {
  const c = [...(curve ?? [])]; const h = Math.floor(now / 3600e3) * 3600e3;
  if (c.length && c[c.length - 1].t === h) c[c.length - 1].v = pnl; else c.push({ t: h, v: pnl });
  return c.slice(-720);
}
export function maxDrawdownPct(curve: { v: number }[], investment: number): number {
  let peak = investment, dd = 0; for (const p of curve) { const eq = investment + p.v; peak = Math.max(peak, eq); dd = Math.max(dd, peak > 0 ? (peak - eq) / peak : 0); } return Math.round(dd * 10000) / 100;
}
