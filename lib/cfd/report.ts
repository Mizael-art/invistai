import type { Trade } from "./types";
export const costOf = (t: Trade) => t.spread + t.slip + t.comm + t.fees + t.swap + t.other;
/** Resumo de uma lista de operações fechadas, em ordem de fechamento. */
export function report(l: Trade[], initial: number) {
  let eq = initial, top = initial, dd = 0, ddPct = 0; const curve = [initial]; let gross = 0, net = 0, cost = 0, fees = 0, win = 0, gainGross = 0;
  for (const t of l) { eq += t.net; curve.push(eq); top = Math.max(top, eq); if (top - eq > dd) dd = top - eq; if (top > 0) ddPct = Math.max(ddPct, ((top - eq) / top) * 100); gross += t.gross; net += t.net; cost += costOf(t); fees += t.comm + t.fees; if (t.net > 0) win++; if (t.gross > 0) gainGross += t.gross; }
  return { n: l.length, gross, net, cost, fees, avgCost: l.length ? cost / l.length : null, win: l.length ? (win / l.length) * 100 : null, dd, ddPct, curve, gainGross, /** quanto do lucro bruto das vencedoras os custos levaram */ eaten: gainGross > 0 ? (cost / gainGross) * 100 : null, incomplete: l.filter((t) => !t.complete).length };
}
const n = (v: number, d = 2) => v.toFixed(d).replace(".", ","), iso = (t: number) => new Date(t).toISOString().slice(0, 19).replace("T", " ");
/** CSV no formato que o Excel em português abre direto. Texto que começaria uma fórmula é neutralizado. */
export function toCsv(l: Trade[], names: Record<string, string>): string {
  const q = (s: string) => `"${(/^[=+\-@\t\r]/.test(s) ? `'${s}` : s).replace(/"/g, '""')}"`, H = ["Abertura (UTC)", "Fechamento (UTC)", "Mercado", "Taxas da", "Lado", "Tamanho", "Entrada", "Saída", "Bruto", "Spread", "Slippage", "Comissão", "Taxas", "Noites", "Outros", "Custo total", "Líquido", "Saldo", "Motivo", "Fonte do preço", "Custo completo"];
  return "\uFEFF" + [H.map(q).join(";"), ...l.map((t) => [iso(t.t0), iso(t.t1), q(t.market), q(names[t.broker] ?? t.broker), t.side === "long" ? "Compra" : "Venda", n(t.qty), n(t.in, 5), n(t.out, 5), ...[t.gross, t.spread, t.slip, t.comm, t.fees, t.swap, t.other, costOf(t), t.net, t.balance].map((v) => n(v, 4)), q(t.reason), q(t.source), t.complete ? "Sim" : "Não"].join(";"))].join("\r\n");
}
