import type { Acc, Closed, Desk, Pos } from "@/features/claude/desk";
/** Conta do bot como o motor grava. Sem rede. */
export type BotAcc = Omit<Acc, "abertas" | "fechadas"> & { abertas: (Pos & { margem?: number; alav?: number })[]; fechadas: Closed[]; mes?: { id: string; inicio: number; parado: boolean; por?: string } };
export const monthPct = (a: BotAcc, eq: number) => (a.mes?.inicio ? (eq / a.mes.inicio - 1) * 100 : 0);
/** Situação só do bot: problema na chamada da Claude não interessa aqui. */
export function botHealth(d: Desk, now: number): { ok: boolean; text: string } {
  const min = d.atualizado ? Math.floor((now - Date.parse(d.atualizado)) / 6e4) : null;
  if (min === null || min > 15) return { ok: false, text: min === null ? "O bot ainda não rodou." : `O bot está sem atualizar há ${min} min.` };
  if (d.parada) return { ok: false, text: "Botão de emergência ligado: nenhuma entrada nova." };
  const bad = d.saude?.falhas?.find((f) => /^bot:|modelo do bot/.test(f)); if (bad) return { ok: false, text: `O bot está rodando, mas com um problema: ${bad}.` };
  return { ok: true, text: `Bot ligado. Última conferência ${min < 1 ? "agora mesmo" : `há ${min} min`}.` };
}
