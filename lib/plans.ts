/** Planos e permissões do TRADEON — fonte única usada pelo servidor (APIs/páginas) e pela interface.
 *  A interface apenas reflete; toda liberação é verificada no backend (gate()) e no banco (RLS/funções). */
export const PLAN_IDS = ["free", "pro", "max"] as const;
export type PlanId = (typeof PLAN_IDS)[number];
export const FEATURES = ["calls", "calls_history", "finder", "broker_api", "bots", "auto", "ai24_live", "radar"] as const;
export type Feature = (typeof FEATURES)[number];

/** Créditos de IA. O banco é quem conta (ai_spend); aqui é o espelho para a interface. Dia vira à meia-noite e a semana na segunda-feira (Brasília). week null = sem teto semanal. */
export const COST = { message: 10, analysis: 30, bot: 50 } as const;
export type SpendKind = keyof typeof COST;
export const CREDITS: Record<PlanId, { day: number; week: number | null }> = { free: { day: 50, week: null }, pro: { day: 400, week: 1600 }, max: { day: 800, week: 4000 } };
export interface Credits { plan: PlanId; dayUsed: number; dayMax: number; dayLeft: number; weekUsed: number; weekMax: number | null; weekLeft: number | null; left: number; /** Reset Coins guardadas */ coins: number }
/** Por que não deu para gastar, em uma frase: diz o que falta e quando volta. */
export function creditsOut(c: Pick<Credits, "left" | "dayLeft" | "weekLeft">, kind: SpendKind, en = false): string {
  const week = c.weekLeft !== null && c.weekLeft < COST[kind] && c.weekLeft <= c.dayLeft;
  if (en) return `${c.left ? `This costs ${COST[kind]} credits and you have ${c.left}.` : week ? "You used all your credits for this week." : "You used all your credits for today."} ${week ? "They renew on Monday." : "They renew at midnight."}`;
  return `${c.left ? `Isto custa ${COST[kind]} créditos e você tem ${c.left}.` : week ? "Seus créditos da semana acabaram." : "Seus créditos de hoje acabaram."} ${week ? "Eles voltam na segunda-feira." : "Eles voltam à meia-noite."}`;
}
/** Preço mensal e anual (anual com desconto: Pro R$ 299 e Max R$ 599 por ano, ~37% a menos que 12 mensalidades). */
export const PLANS: Record<PlanId, { name: string; priceCents: number; yearCents: number; rank: number; features: Record<Feature, boolean> }> = {
  free: { name: "Free", priceCents: 0, yearCents: 0, rank: 0, features: { calls: false, calls_history: false, finder: false, broker_api: false, bots: false, auto: false, ai24_live: false, radar: false } },
  pro: { name: "Pro", priceCents: 3990, yearCents: 29900, rank: 1, features: { calls: false, calls_history: true, finder: true, broker_api: true, bots: true, auto: false, ai24_live: false, radar: false } },
  max: { name: "Max", priceCents: 7990, yearCents: 59900, rank: 2, features: { calls: true, calls_history: true, finder: true, broker_api: true, bots: true, auto: true, ai24_live: true, radar: true } },
};
/** Quantas contas demo cada plano pode ter. O banco confere de novo em demo_add (admin: 5). */
export const DEMO_MAX: Record<PlanId, number> = { free: 1, pro: 3, max: 5 };
export const isPlanId = (v: unknown): v is PlanId => typeof v === "string" && (PLAN_IDS as readonly string[]).includes(v);
export const can = (plan: PlanId, f: Feature) => PLANS[plan].features[f];
/** Menor plano que libera o recurso (para a tela de upgrade). */
export const minPlanFor = (f: Feature): PlanId => PLAN_IDS.find((p) => PLANS[p].features[f]) ?? "max";

export type SubStatus = "none" | "incomplete" | "active" | "trialing" | "past_due" | "canceled" | "unpaid" | "expired";
/** Plano efetivo — MESMA regra de public.current_plan no banco: pago/ativo e dentro do período. */
export function effectivePlan(s: { plan_id: string; status: string; current_period_end: string | null } | null, now = Date.now()): PlanId {
  if (!s || !isPlanId(s.plan_id) || s.plan_id === "free") return "free";
  if (!["active", "trialing", "past_due"].includes(s.status)) return "free";
  if (s.current_period_end && Date.parse(s.current_period_end) <= now) return "free";
  return s.plan_id;
}
export const brl = (cents: number) => (cents / 100).toLocaleString("pt-BR", { style: "currency", currency: "BRL", minimumFractionDigits: cents % 100 ? 2 : 0 });
