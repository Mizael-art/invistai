import { curStop, movePct, type VipCall } from "@/lib/calls";

type C = Pick<VipCall, "direction" | "entry" | "stop" | "leverage"> & { trail?: number | null };
/** Menor folga entre o stop novo e o preço de agora: mais perto que isso ele dispara na hora. */
export const FOLGA = 0.001;
/** Por que este stop não pode ser usado agora; null = pode. A mesma conta vale na tela e no servidor. */
export function stopIssue(c: C, to: number | null, now: number | null): string | null {
  const up = c.direction === "long"; if (to === null || !(to > 0)) return "Escolha ou digite o novo stop.";
  if (!now) return "Sem preço ao vivo agora. Tente de novo em instantes.";
  if (up ? to < c.stop : to > c.stop) return "O stop não pode ficar pior que o inicial da call.";
  if (to === curStop(c)) return "O stop já está nesse preço.";
  if (up ? to > now * (1 - FOLGA) : to < now * (1 + FOLGA)) return "Esse stop está no preço de agora ou já passou dele. A call fecharia na hora.";
  return null;
}
/** Atalhos: na entrada e travando parte do lucro de agora. Só aparecem os que podem ser usados. */
export function stopPresets(c: C, now: number | null): { label: string; to: number }[] {
  if (!now) return []; const g = now - c.entry, lucro = c.direction === "long" ? g > 0 : g < 0, ar = (v: number) => Number(v.toPrecision(Math.max(4, String(c.entry).replace(/^0\.0*|\./g, "").length)));
  return [{ label: "Na entrada", to: c.entry }, ...(lucro ? [{ label: "Travar 25% do lucro", to: ar(c.entry + g * 0.25) }, { label: "Travar 50% do lucro", to: ar(c.entry + g * 0.5) }] : [])].filter((x) => stopIssue(c, x.to, now) === null);
}
/** Resultado da call, em % com alavancagem, se o preço voltar até o stop. */
export const stopResult = (c: C, to: number) => movePct(c, to) * (c.leverage ?? 1);
