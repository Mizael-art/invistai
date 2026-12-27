"use client";
import { secureFetch } from "@/features/security/secureFetch";
/** Chamada às ações da Academy (POST /api/academy). */
export async function acPost<T = Record<string, unknown>>(body: Record<string, unknown>, url = "/api/academy"): Promise<{ ok: true; data: T } | { ok: false; error: string; status: number }> {
  try {
    const r = await secureFetch(url, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) });
    const j = await r.json().catch(() => ({}));
    if (!r.ok) return { ok: false, error: (j as { error?: string }).error ?? "unavailable", status: r.status };
    return { ok: true, data: j as T };
  } catch { return { ok: false, error: "network", status: 0 }; }
}
export const ERR: Record<string, string> = {
  unauthenticated: "Entre na sua conta para salvar o progresso.", rate_limited: "Muitas ações em pouco tempo. Aguarde um instante.", not_found: "Conteúdo não encontrado.",
  already_submitted: "Esta tentativa já foi enviada.", expired: "A tentativa expirou. Comece de novo.", network: "Sem conexão. Tente novamente.", unavailable: "Não foi possível concluir agora. Tente novamente.",
  invalid_input: "Dados inválidos.", forbidden: "Ação não permitida.",
};
export const errMsg = (e: string) => ERR[e] ?? ERR.unavailable;
export const num = (s: string) => { const v = Number(String(s).replace(/\s/g, "").replace(/\.(?=\d{3}(\D|$))/g, "").replace(",", ".")); return Number.isFinite(v) ? v : NaN; };
