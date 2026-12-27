/** Painel Automático (sem rede): divide o capital entre os métodos ligados e calcula o tamanho da cópia. */
import { autoSize, COST, type AutoCall, type Size } from "@/lib/vipAuto";
import type { SymbolRules } from "@/lib/broker/types";
export type Strategy = "vip" | "bot" | "claude" | "ia24";
export const STRATEGIES: Strategy[] = ["vip", "bot", "claude", "ia24"];
export const STRATEGY_NAME: Record<Strategy, string> = { vip: "Calls VIP", bot: "Bot", claude: "Claude", ia24: "IA 24h" };
/** Valor fixo da ordem quando a % do trade não alcança o mínimo da corretora, e até quanto o arredondamento da moeda pode passar disso. */
export const FIXED_USD = 5, FIXED_MAX = 7.5, VIP_RISK = 0.01;
export interface Split { n: number; capital: number | null }
/** Parte de cada método: o capital escolhido (nunca mais que o saldo) em partes iguais. */
export const shareOf = (equity: number, s: Split) => Math.max(0, Math.min(s.capital ?? equity, equity)) / Math.max(1, s.n);
/** Conta em que o painel abre: a que tem mais métodos ligados; empate ou nada ligado, a demo. */
export const panelStart = (a: { demo: boolean; on: unknown[] }[]) => a.reduce((m, x, i) => (x.on.length > a[m].on.length || (x.on.length === a[m].on.length && x.demo && !a[m].demo) ? i : m), 0);
const usd = (v: number) => `US$ ${v.toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
const tidy = (v: number) => Number(v.toPrecision(12)), down = (v: number, st: number) => tidy(Math.floor(v / st + 1e-9) * st), up = (v: number, st: number) => tidy(Math.ceil(v / st - 1e-9) * st);
export interface SplitIn { call: AutoCall & { frac?: number | null }; mark: number; equity: number; available: number | null; split: Split; rules: Pick<SymbolRules, "qtyStep" | "minQty" | "minNotional" | "maxLeverage">; maxDrift?: number }
/** Bot, Claude e IA 24h: mesma proporção da conta de origem (`frac`). Calls VIP: 1% da parte no stop. Não alcançou o mínimo: ordem fixa de US$ 5. Conta abaixo de US$ 5: não abre. */
export function splitSize(i: SplitIn): (Size & { ok: true; fixed: boolean }) | { ok: false; reason: string } {
  if (i.equity < FIXED_USD) return { ok: false, reason: `Sua conta tem ${usd(i.equity)}, menos que os US$ 5 necessários para abrir um trade. Coloque saldo para voltar a copiar.` };
  const b = autoSize({ call: i.call, mark: i.mark, available: null, maxRisk: 1, maxLeverage: i.rules.maxLeverage, maxDrift: i.maxDrift }); if (!b.ok) return b;
  const share = shareOf(i.equity, i.split), st = i.rules.qtyStep || 1e-8, left = Math.abs(i.mark - i.call.stop), free = (i.available ?? i.equity) * 0.9 * b.leverage;
  const want = i.call.frac ? (share * i.call.frac) / i.mark : (share * VIP_RISK * 0.97) / (left + i.mark * COST), qty = down(Math.min(want, (share * 0.9 * b.leverage) / i.mark, free / i.mark), st), min = Math.max(i.rules.minNotional || 0, FIXED_USD);
  if (qty >= i.rules.minQty && qty * i.mark >= min) return { ...b, qty, fixed: false };
  const small = Math.max(up((min * 1.01) / i.mark, st), i.rules.minQty), value = small * i.mark;
  if (value > FIXED_MAX) return { ok: false, reason: `A menor ordem desta moeda é de ${usd(value)}, acima dos US$ 5 fixos para contas pequenas.` };
  if (value > free) return { ok: false, reason: "Saldo livre insuficiente para uma ordem de US$ 5." };
  return { ...b, qty: small, fixed: true };
}
