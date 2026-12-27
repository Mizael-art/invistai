import { claudeCap, ClaudeError, claudeModel, type ClaudeResult } from "@/lib/ai/claude";
import { getSupabase } from "@/lib/supabase/server";

/** Claude Credits: reserva antes de chamar, confirma ou devolve depois. O banco faz a conta; aqui só se repassa. */
export interface Credits { day_limit: number; month_limit: number; day_left: number; month_left: number; left: number; chat: number; analysis: number }
export type Spend = { ok: true; id: string; credits: Credits } | { ok: false; reason: "day" | "month" | "cap" | "unavailable"; credits: Credits | null };
const secret = () => process.env.BILLING_DB_SECRET;
export async function claudeCredits(): Promise<Credits | null> { const sb = await getSupabase(); if (!sb) return null; const { data, error } = await sb.rpc("claude_credits"); return error ? null : (data as Credits); }
export async function claudeSpend(kind: "chat" | "analysis"): Promise<Spend> {
  const sb = await getSupabase(), s = secret(); if (!sb || !s) return { ok: false, reason: "unavailable", credits: null };
  const { data, error } = await sb.rpc("claude_spend", { secret: s, p_kind: kind, p_cap_usd: claudeCap() }); return error || !data ? { ok: false, reason: "unavailable", credits: null } : (data as Spend);
}
export async function claudeClaim(id: string): Promise<boolean> { const sb = await getSupabase(), s = secret(); if (!sb || !s) return false; const { data, error } = await sb.rpc("claude_claim", { secret: s, p_id: id }); return !error && data === true; }
async function settle(id: string, ok: boolean, r: { model: string; in: number; out: number; usd: number }): Promise<Credits | null> {
  const sb = await getSupabase(), s = secret(); if (!sb || !s) return null; const { data, error } = await sb.rpc("claude_settle", { secret: s, p_id: id, p_ok: ok, p_model: r.model, p_in: r.in, p_out: r.out, p_usd: r.usd }); return error ? null : (data as Credits);
}
export const claudeDone = (id: string, r: ClaudeResult) => settle(id, true, { model: r.model, in: r.inputTokens, out: r.outputTokens, usd: r.usd });
export const claudeRefund = (id: string, e?: unknown) => settle(id, false, e instanceof ClaudeError ? { model: claudeModel(), in: e.inTok, out: e.outTok, usd: e.usd } : { model: claudeModel(), in: 0, out: 0, usd: 0 });
