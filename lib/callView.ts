import { boxHref } from "@/lib/tradeBox";
import { curStop, type VipCall } from "@/lib/calls";
type C = Pick<VipCall, "direction" | "entry" | "stop" | "leverage"> & { tps: number[]; trail?: number | null };
export interface CallNow { entryAt: number; tpsAt: number[]; nowAt: number | null; move: number | null; state: "for" | "against" | "entry" | "stop" | null }
/** Posições (0–100%) na régua stop → último alvo e a situação do preço em relação à entrada (sem alavancagem). */
export function callNow(c: C, now: number | null): CallNow {
  const cut = curStop(c), end = c.tps[c.tps.length - 1] ?? c.entry + 3 * (c.entry - c.stop);   // sem alvo, a régua vai até 3 vezes o risco
   const span = end - c.stop || 1; const at = (v: number) => Math.min(100, Math.max(0, ((v - c.stop) / span) * 100));
  const move = now === null ? null : ((c.direction === "long" ? 1 : -1) * (now - c.entry)) / c.entry * 100;
  const past = now !== null && (c.direction === "long" ? now <= cut : now >= cut);
  return { entryAt: at(c.entry), tpsAt: c.tps.map(at), nowAt: now === null ? null : at(now), move, state: move === null ? null : past ? "stop" : Math.abs(move) < 0.05 ? "entry" : move > 0 ? "for" : "against" };
}
/** Contrato de futuros da Bybit correspondente ("ETH/USDT" → "ETHUSDT"); null quando a call é de outro mercado. */
export const callContract = (c: Pick<VipCall, "symbol" | "market">): string | null => { const s = c.symbol.replace("/", ""); return c.market.startsWith("crypto") && /^[A-Z0-9]{2,20}USDT$/.test(s) ? s : null; };
/** Link do Operar já preenchido com a call (o usuário ainda escolhe a quantidade e confirma). */
export function tradeHref(c: Pick<VipCall, "symbol" | "market" | "direction" | "entry" | "stop" | "tp1" | "leverage"> & { trail?: number | null }): string | null {
  const s = callContract(c), stop = curStop(c); if (!s || c.market !== "crypto_futures" || (c.direction === "long" ? stop >= c.entry : stop <= c.entry)) return null;   // stop já no lucro: não há mais entrada para copiar
  return `/trade?${new URLSearchParams({ s, lado: c.direction, en: String(c.entry), sl: String(stop), ...(c.tp1 ? { tp: String(c.tp1) } : {}), ...(c.leverage ? { lev: String(c.leverage) } : {}) })}`;
}
/** Gráfico com a caixa da call: da publicação até o fechamento, com o último alvo. */
export function callBoxHref(c: Pick<VipCall, "symbol" | "market" | "direction" | "entry" | "stop" | "tp1" | "tp2" | "tp3" | "tp4" | "status" | "exit_price" | "published_at" | "created_at" | "closed_at"> & { trail?: number | null }): string | null {
  const s = callContract(c); if (!s || c.market !== "crypto_futures" || (c.status !== "active" && c.status !== "closed")) return null; const closed = c.status === "closed"; if (closed && (!c.exit_price || !c.closed_at)) return null;
  return boxHref(s, { side: c.direction, entry: c.entry, stop: c.stop, target: c.tp4 ?? c.tp3 ?? c.tp2 ?? c.tp1, openedAt: c.published_at ?? c.created_at, exit: closed ? c.exit_price : null, closedAt: closed ? c.closed_at : null, trail: closed ? null : c.trail }, undefined, "vip");
}
/** Lê o preenchimento vindo do link; ignora tudo se algum nível for inválido. */
export function readTradePrefill(get: (k: string) => string | null) {
  const n = (k: string) => { const v = Number(get(k)); return Number.isFinite(v) && v > 0 ? v : null; }; const side = get("lado"), price = n("en"), stop = n("sl"), target = n("tp");
  if ((side !== "long" && side !== "short") || !price || !stop) return null; const up = side === "long";
  if (up ? stop >= price : stop <= price) return null; if (target && (up ? target <= price : target >= price)) return null;
  return { side: side as "long" | "short", type: "limit" as const, price, stop, target, leverage: Math.min(125, Math.max(1, Math.round(n("lev") ?? 5))), key: "call", from: "call" as const };
}
