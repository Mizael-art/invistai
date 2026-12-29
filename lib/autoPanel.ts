/** Painel Automático (sem rede): calcula o tamanho da cópia. */
import { autoSize, COST, type AutoCall, type Size } from "@/lib/vipAuto";
import type { SymbolRules } from "@/lib/broker/types";
export type Strategy = "vip" | "bot" | "claude" | "ia24";
export const STRATEGIES: Strategy[] = ["vip", "bot", "claude", "ia24"];
export const STRATEGY_NAME: Record<Strategy, string> = { vip: "Calls VIP", bot: "Bot", claude: "Claude", ia24: "IA 24h" };
/** Regra do dono: cada trade usa como margem a % que o método usou (1% a 5%), sobre o total da conta. Menos de US$ 5 vira US$ 5; até quanto a menor ordem da moeda pode passar disso. */
export const FIXED_USD = 5, FIXED_MAX = 7.5, PCT_PADRAO = 3;
export interface Split { n: number; capital: number | null }
/** Total que o cliente deixou usar: o capital escolhido, nunca mais que o saldo. */
export const totalOf = (equity: number, s?: Split | null) => Math.max(0, Math.min(s?.capital ?? equity, equity));
/** Conta em que o painel abre: a que tem mais métodos ligados; empate ou nada ligado, a demo. */
export const panelStart = (a: { demo: boolean; on: unknown[] }[]) => a.reduce((m, x, i) => (x.on.length > a[m].on.length || (x.on.length === a[m].on.length && x.demo && !a[m].demo) ? i : m), 0);
const usd = (v: number) => `US$ ${v.toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
const tidy = (v: number) => Number(v.toPrecision(12)), down = (v: number, st: number) => tidy(Math.floor(v / st + 1e-9) * st), up = (v: number, st: number) => tidy(Math.ceil(v / st - 1e-9) * st);
export interface SizeInput { call: AutoCall & { frac?: number | null; margin_pct?: number | null }; mark: number; equity: number; available: number | null; split?: Split | null; /** teto de perda no stop, em US$: só diminui o trade */ maxRisk?: number | null; rules: Pick<SymbolRules, "qtyStep" | "minQty" | "minNotional" | "maxLeverage">; maxDrift?: number }
/** % de margem do trade: a gravada na call ou a do método de origem (posição ÷ alavancagem), sempre entre 1% e 5%. */
export const pctOf = (c: SizeInput["call"]) => Math.min(5, Math.max(1, c.margin_pct || (c.frac && c.leverage ? (100 * c.frac) / c.leverage : 0) || PCT_PADRAO));
/** Tamanho da cópia = margem × alavancagem. */
export function marginSize(i: SizeInput): (Size & { ok: true; fixed: boolean; margin: number }) | { ok: false; reason: string } {
  if (i.equity < FIXED_USD) return { ok: false, reason: `Sua conta tem ${usd(i.equity)}, menos que os US$ 5 necessários para abrir um trade. Coloque saldo para voltar a copiar.` };
  const b = autoSize({ call: i.call, mark: i.mark, available: null, maxRisk: 1, maxLeverage: i.rules.maxLeverage, maxDrift: i.maxDrift }); if (!b.ok) return b;
  const alvo = (totalOf(i.equity, i.split) * pctOf(i.call)) / 100, fixed = alvo < FIXED_USD, quer = Math.max(alvo, FIXED_USD), st = i.rules.qtyStep || 1e-8, perda = Math.abs(i.mark - i.call.stop) + i.mark * COST;
  let qty = down((quer * b.leverage) / i.mark, st); if (i.maxRisk) qty = Math.min(qty, down((i.maxRisk * 0.97) / perda, st));
  const menor = Math.max(up(((i.rules.minNotional || 0) * 1.01) / i.mark, st), i.rules.minQty);
  if (qty < menor) {
    const m = (menor * i.mark) / b.leverage; if (m > Math.max(quer, FIXED_MAX)) return { ok: false, reason: `A menor ordem desta moeda usa ${usd(m)} de margem, acima dos ${usd(quer)} deste trade na sua conta.` };
    if (i.maxRisk && menor * perda > i.maxRisk) return { ok: false, reason: "A menor ordem desta moeda passa da sua perda máxima por trade." }; qty = menor;
  }
  const margin = (qty * i.mark) / b.leverage; if (margin > (i.available ?? i.equity) * 0.95) return { ok: false, reason: `Saldo livre insuficiente: este trade precisa de ${usd(margin)} de margem.` };
  return { ...b, qty, fixed, margin };
}
