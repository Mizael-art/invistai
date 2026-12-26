"use client";
/** fetch para ações da conta real: se o servidor pedir a verificação em duas etapas, abre a janela do código e repete a ação uma vez. */
export type StepUpKind = "2fa_required" | "2fa_setup_required";
type Waiter = (kind: StepUpKind) => Promise<boolean>;
let ask: Waiter | null = null;
export const registerStepUp = (w: Waiter | null) => { ask = w; };
export async function secureFetch(url: string, init: RequestInit): Promise<Response> {
  const r = await fetch(url, init); if (r.status !== 403 || !ask) return r;
  const j = await r.clone().json().catch(() => null) as { error?: string } | null;
  if (j?.error !== "2fa_required" && j?.error !== "2fa_setup_required") return r;
  const ok = await ask(j.error); return ok ? fetch(url, init) : r;
}
