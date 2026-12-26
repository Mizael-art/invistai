/** Acompanha cada análise entregue pela IA com os candles reais seguintes, sem olhar o futuro:
 *  ordem limite só conta se o preço tocou a entrada antes de vencer; depois disso vale o que vier primeiro, stop ou alvo 1.
 *  Se stop e alvo caem no mesmo candle, conta como STOP (conservador). Sem nenhum dos dois até o prazo, fecha no preço do momento. */
export interface Call { id: string; side: "long" | "short"; mode: "scalp" | "day" | "swing" | "hold"; entry: number; entry_type: "mercado" | "limite"; stop: number; target: number; created_at: string; expires_at: string; status: string; filled_at: string | null }
export interface Bar { t: number; h: number; l: number; c: number; dur: number }
export interface Update { id: string; status: "filled" | "target" | "stop" | "expired" | "not_filled"; filled_at?: string; exit?: number; r?: number }
export const HOLD_MS: Record<Call["mode"], number> = { scalp: 24 * 3600e3, day: 3 * 86400e3, swing: 14 * 86400e3, hold: 60 * 86400e3 };
export const BAR_FOR: Record<Call["mode"], "5" | "15" | "60" | "240"> = { scalp: "5", day: "15", swing: "60", hold: "240" };
const rOf = (c: Call, exit: number) => { const risk = Math.abs(c.entry - c.stop); return risk > 0 ? Math.round((((exit - c.entry) * (c.side === "long" ? 1 : -1)) / risk) * 1000) / 1000 : 0; };

export function resolveCall(c: Call, bars: Bar[], now = Date.now()): Update | null {
  const created = Date.parse(c.created_at), exp = Date.parse(c.expires_at); const long = c.side === "long";
  // Só candles que começaram DEPOIS da análise (o candle em andamento tem máxima/mínima de antes dela).
  const after = bars.filter((b) => b.t >= created && b.t + b.dur <= now).sort((a, b) => a.t - b.t);
  let filledAt = c.filled_at ? Date.parse(c.filled_at) : c.entry_type === "mercado" ? created : null; let out: Update | null = null;
  if (filledAt == null) {
    const hit = after.find((b) => b.t <= exp && b.l <= c.entry && b.h >= c.entry);
    if (!hit) return now > exp ? { id: c.id, status: "not_filled" } : null;
    filledAt = hit.t; out = { id: c.id, status: "filled", filled_at: new Date(hit.t).toISOString() };
  }
  for (const b of after) {
    if (b.t < filledAt) continue;
    const stopHit = long ? b.l <= c.stop : b.h >= c.stop; const tgtHit = long ? b.h >= c.target : b.l <= c.target;
    // No candle em que a limite foi executada não sabemos a ordem; só o stop conta ali (conservador).
    if (stopHit) return { ...out, id: c.id, status: "stop", exit: c.stop, r: rOf(c, c.stop) };
    if (tgtHit && !(out && b.t === filledAt)) return { ...out, id: c.id, status: "target", exit: c.target, r: rOf(c, c.target) };
  }
  if (now > filledAt + HOLD_MS[c.mode] && after.length) { const last = after.filter((b) => b.t + b.dur <= filledAt! + HOLD_MS[c.mode]).at(-1) ?? after.at(-1)!; return { ...out, id: c.id, status: "expired", exit: last.c, r: rOf(c, last.c) }; }
  return out;
}
