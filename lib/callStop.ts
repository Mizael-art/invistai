/** O preço tocou no stop desde a publicação (ou desde a última edição)? Só velas que começaram depois disso contam. Devolve o horário da primeira. */
export function stopTouched(c: { direction: "long" | "short"; stop: number; since: string }, candles: { t: number; h: number; l: number }[]): number | null {
  const s = Date.parse(c.since); if (!Number.isFinite(s) || !(c.stop > 0)) return null; let first: number | null = null;
  for (const k of candles) if (k.t >= s && (c.direction === "long" ? k.l > 0 && k.l <= c.stop : k.h >= c.stop) && (first === null || k.t < first)) first = k.t; return first;
}
