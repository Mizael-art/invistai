/** Texto de uma posição aberta para o "Seu dia", em português simples. */
export interface PosLite { symbol: string; side: "long" | "short"; entry: number; pnl: number | null; sl: number | null }
const px = (v: number) => v.toLocaleString("pt-BR", { maximumFractionDigits: v >= 100 ? 2 : v >= 1 ? 4 : 8 });
const usd = (v: number) => v.toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
export function positionLine(p: PosLite): { title: string; text: string } {
  const nm = `${p.symbol.replace(/USDT$/, "")} ${p.side === "long" ? "Long" : "Short"}`, v = p.pnl === null ? null : Math.round(p.pnl * 100) / 100;
  const stop = p.sl ? ` O stop está em ${px(p.sl)}.` : " Está sem stop.";
  if (v === null) return { title: `Seu ${nm} está aberto`, text: `Entrou a ${px(p.entry)}.${stop}` };
  return { title: `Seu ${nm} está ${v > 0 ? "ganhando" : v < 0 ? "perdendo" : "no zero a zero"}`, text: `Entrou a ${px(p.entry)}${v === 0 ? "." : ` e agora ${v > 0 ? "ganha" : "perde"} US$ ${usd(Math.abs(v))}.`}${stop}` };
}
/** Saudação pela hora de Brasília. */
export const greet = (h: number) => (h >= 5 && h < 12 ? "Bom dia" : h >= 12 && h < 18 ? "Boa tarde" : "Boa noite");
/** Velas pequenas para um desenho simples: posição e altura de cada uma, já na escala da caixa. */
export function miniCandles(cs: { o: number; h: number; l: number; c: number }[], W: number, H: number) {
  if (cs.length < 2) return []; const lo = Math.min(...cs.map((c) => c.l)), hi = Math.max(...cs.map((c) => c.h)), r = hi - lo || 1, y = (v: number) => +(H - ((v - lo) / r) * H).toFixed(1), w = W / cs.length;
  return cs.map((c, i) => ({ x: +(i * w + w / 2).toFixed(1), w: +(w * 0.62).toFixed(1), up: c.c >= c.o, t: y(c.h), b: y(c.l), y: y(Math.max(c.o, c.c)), h: Math.max(1.5, +Math.abs(y(c.o) - y(c.c)).toFixed(1)) }));
}
