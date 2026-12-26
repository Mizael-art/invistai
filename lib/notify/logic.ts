/** Regras puras dos avisos (testáveis sem servidor). */
/** Alerta dispara quando o preço CRUZA o nível (ou já está além dele na primeira checagem). Repetido: só de novo depois de voltar ao outro lado. */
export function alertFires(op: "above" | "below", level: number, price: number, last: number | null): boolean {
  const beyond = op === "above" ? price >= level : price <= level; if (!beyond) return false;
  if (last == null) return true; return op === "above" ? last < level : last > level;
}
export type WPos = Record<string, { side: "long" | "short"; size: number; entry: number; sl: number | null; tp: number | null }>;
/** Compara a conta real com o minuto anterior: posição nova/aumentada = ordem executada; posição que sumiu = fechada (alvo/stop pelo preço de saída). */
export function diffPositions(prev: WPos, cur: WPos, closed: { symbol: string; exit: number | null; pnl: number; time: string }[]) {
  const ev: { kind: string; symbol: string; side: string; qty: number; price: number; pnl?: number | null }[] = [];
  for (const [s, p] of Object.entries(cur)) { const o = prev[s]; if (!o || o.side !== p.side) ev.push({ kind: "filled", symbol: s, side: p.side, qty: p.size, price: p.entry }); else if (p.size > o.size * 1.0001) ev.push({ kind: "filled", symbol: s, side: p.side, qty: p.size - o.size, price: p.entry }); }
  for (const [s, o] of Object.entries(prev)) {
    if (cur[s] && cur[s].side === o.side) continue;
    const c = closed.find((x) => x.symbol === s); const exit = c?.exit ?? null; const near = (a: number | null) => a != null && exit != null && Math.abs(exit - a) / a < 0.004;
    ev.push({ kind: near(o.tp) ? "tp" : near(o.sl) ? "sl" : "closed", symbol: s, side: o.side, qty: o.size, price: exit ?? o.entry, pnl: c?.pnl ?? null });
  }
  return ev;
}
