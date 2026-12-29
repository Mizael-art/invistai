import type { Candle, IntervalKey } from "@/lib/futures/market";

/** Trade para desenhar no gráfico: caixa verde (ganho) e vermelha (perda), da vela em que abriu até a que fechou. Horários em ms. */
export interface TradeBox { side: "long" | "short"; entry: number; stop: number; target: number | null; openedAt: number; exit: number | null; closedAt: number | null; /** stop que já andou, só em trade aberto */ trail: number | null }
/** De quem é o trade: nome que aparece no fundo da caixa. */
export const METHODS = { claude: "Claude", bot: "Bot TRADEON", ia24: "IA 24h", vip: "Call VIP" } as const;
export type Method = keyof typeof METHODS;
export const isMethod = (v: unknown): v is Method => typeof v === "string" && Object.hasOwn(METHODS, v);
const T0 = Date.UTC(2020, 0, 1), num = (v: string | undefined) => { const n = Number(v); return v && v !== "-" && Number.isFinite(n) && n > 0 ? n : null; };
const ms = (v: string | number | null | undefined) => (v == null ? null : typeof v === "number" ? v : Date.parse(v));

/** Escreve o trade em um parâmetro curto do endereço. */
export function boxParam(t: { side: "long" | "short"; entry: number | string; stop: number | string; target?: number | string | null; openedAt: string | number; exit?: number | string | null; closedAt?: string | number | null; trail?: number | string | null }): string {
  const n = (v: number | string | null | undefined) => (v == null || !(Number(v) > 0) ? "-" : String(Number(Number(v).toPrecision(9)))); return [t.side === "long" ? "L" : "S", n(t.entry), n(t.stop), n(t.target), ms(t.openedAt) ?? "-", n(t.exit), ms(t.closedAt) ?? "-", n(t.trail)].join("~");
}
/** Lê o parâmetro; se algo não fizer sentido, ignora tudo. */
export function readBox(raw: string | null, now = Date.now()): TradeBox | null {
  const p = (raw ?? "").split("~"); if (p.length !== 8 || (p[0] !== "L" && p[0] !== "S")) return null;
  const side = p[0] === "L" ? "long" as const : "short" as const, d = side === "long" ? 1 : -1, entry = num(p[1]), stop = num(p[2]), target = num(p[3]), openedAt = num(p[4]), exit = num(p[5]), closedAt = num(p[6]), trail = num(p[7]);
  if (!entry || !stop || !openedAt || openedAt < T0 || openedAt > now + 6e4 || d * (entry - stop) <= 0 || (target && d * (target - entry) <= 0)) return null; if ((exit === null) !== (closedAt === null) || (closedAt && (closedAt < openedAt || closedAt > now + 6e4))) return null;
  return { side, entry, stop, target, openedAt, exit, closedAt, trail: exit ? null : trail };
}
/** Tempo gráfico em que o trade ocupa um pedaço bom da tela. */
export function boxInterval(openedAt: string | number, closedAt?: string | number | null, now = Date.now()): IntervalKey { const h = ((ms(closedAt) ?? now) - ms(openedAt)!) / 36e5; return h <= 6 ? "5" : h <= 20 ? "15" : h <= 90 ? "60" : h <= 720 ? "240" : "D"; }
export const boxHref = (symbol: string, t: Parameters<typeof boxParam>[0], tf?: string, m?: Method) => `/trade?${new URLSearchParams({ s: symbol, tf: tf ?? boxInterval(t.openedAt, t.closedAt), v: "chart", tr: boxParam(t), ...(m ? { m } : {}) })}`;
/** Nova call já com o stop, o alvo e a alavancagem do trade; o administrador confere e publica. */
export const callHref = (symbol: string, t: { stop?: number | null; target?: number | null; lev?: number | null; /** de onde veio: esse método cuida da saída */ from?: { m: Exclude<Method, "vip">; ref: string | number } }) => `/admin/calls/nova?${new URLSearchParams({ s: symbol, ...(t.stop && t.stop > 0 ? { sl: String(t.stop) } : {}), ...(t.target && t.target > 0 ? { tp: String(t.target) } : {}), ...(t.lev ? { lev: String(Math.round(t.lev)) } : {}), ...(t.from ? { m: t.from.m, ref: String(t.from.ref) } : {}) })}`;
export const barMs = (i: IntervalKey) => (i === "D" ? 864e5 : Number(i) * 6e4);
/** Posição da vela que contém o horário. Antes do histórico carregado devolve um número negativo, para a caixa sair pela borda certa. */
export function boxIndex(c: Candle[], t: number, bar: number): number { if (!c.length) return 0; if (t < c[0].t) return Math.floor((t - c[0].t) / bar); let a = 0, b = c.length - 1; while (a < b) { const m = (a + b + 1) >> 1; if (c[m].t <= t) a = m; else b = m - 1; } return a; }
/** Ganho em % do preço, já com o lado do trade. */
export const gain = (t: Pick<TradeBox, "side" | "entry">, price: number) => ((price - t.entry) / t.entry) * 100 * (t.side === "long" ? 1 : -1);
