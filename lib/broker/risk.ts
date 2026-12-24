/** Maior perda possível de uma ordem SEM stop, antes de taxas. O servidor (que decide) e o formulário (que mostra) usam esta mesma conta.
 *  Isolada: a corretora liquida só a posição, então a perda para na margem.
 *  Cruzada, ou modo desconhecido: o saldo inteiro sustenta a posição. Comprado perde no máximo o valor da posição; vendido não tem teto. Os dois param no patrimônio. */
export function worstLossNoStop(x: { side: "long" | "short"; notional: number; leverage: number; isolated: boolean; equity: number | null }): number {
  if (x.isolated) return x.notional / x.leverage;
  const equity = x.equity != null && x.equity > 0 ? x.equity : Infinity;
  return x.side === "long" ? Math.min(x.notional, equity) : equity;
}
/** A conta usa margem isolada neste contrato? true = conta inteira isolada; lista = só esses contratos. Sem informação, assume cruzada. */
export const isIsolated = (v: boolean | string[] | null | undefined, symbol: string) => (Array.isArray(v) ? v.includes(symbol) : v === true);
