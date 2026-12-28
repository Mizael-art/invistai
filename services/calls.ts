import { cache } from "react";
import { getSupabase } from "@/lib/supabase/server";
import { CALL_COLS, normalizeCall, type CallEvent, type CallFiltersT, type VipCall } from "@/lib/calls";

/** Leituras com a sessão do usuário: o banco (RLS) só devolve calls publicadas a PRO/MAX, e tudo a administradores. */
export const isAdmin = cache(async (): Promise<boolean> => {
  const sb = await getSupabase(); if (!sb) return false;
  const { data, error } = await sb.rpc("am_admin"); return !error && data === true;
});
export async function listCalls(f: Partial<CallFiltersT> & { statuses?: string[]; limit?: number } = {}): Promise<VipCall[] | null> {
  const sb = await getSupabase(); if (!sb) return null;
  let q = sb.from("vip_calls").select(CALL_COLS);
  if (f.statuses?.length) q = q.in("status", f.statuses);
  if (f.symbol) q = q.ilike("symbol", `%${f.symbol.replace(/^([A-Z0-9]+?)(USDT|USDC|USD|BRL)$/, "$1%$2")}%`);
  if (f.market) q = q.eq("market", f.market);
  if (f.period) q = q.gte("published_at", new Date(Date.now() - Number(f.period) * 86_400_000).toISOString());
  const { data, error } = await q.order("published_at", { ascending: false, nullsFirst: true }).order("created_at", { ascending: false }).limit(f.limit ?? 200);
  if (error) return null;
  return (data ?? []).map((r) => normalizeCall(r as Record<string, unknown>));
}
export async function getCall(id: string): Promise<{ call: VipCall; events: CallEvent[] } | null> {
  if (!/^[0-9a-f-]{36}$/i.test(id)) return null;
  const sb = await getSupabase(); if (!sb) return null;
  const { data } = await sb.from("vip_calls").select(CALL_COLS).eq("id", id).maybeSingle(); if (!data) return null;
  const { data: ev } = await sb.from("vip_call_events").select("id,type,tp_index,price,note,created_at").eq("call_id", id).order("created_at", { ascending: true });
  return { call: normalizeCall(data as Record<string, unknown>), events: ((ev ?? []) as CallEvent[]).map((e) => ({ ...e, price: e.price === null ? null : Number(e.price) })) };
}
export async function adminOverview(): Promise<Record<string, unknown> | null> {
  const sb = await getSupabase(); if (!sb) return null; const { data, error } = await sb.rpc("admin_overview"); return error ? null : (data as Record<string, unknown>);
}
export interface AdminUser { id: string; email: string; name: string | null; created_at: string; plan: string; sub_status: string | null; period_end: string | null; ai_used: number; is_admin: boolean; sub_plan: string | null; grant_plan: "pro" | "max" | null; grant_expires: string | null }
export async function adminListUsers(search = "", offset = 0): Promise<AdminUser[] | null> {
  const sb = await getSupabase(); if (!sb) return null; const { data, error } = await sb.rpc("admin_list_users", { p_search: search || null, p_limit: 50, p_offset: offset }); return error ? null : (data as AdminUser[]);
}
export interface AutoCount { open: number; closing: number; closed: number; fail: number }
export interface AdminDesk { auto: { real: number; demo: number }; calls: Record<string, AutoCount>; problems: { email: string; symbol: string; status: string; reason: string | null; at: string }[] }
export async function adminDesk(): Promise<AdminDesk | null> { const sb = await getSupabase(); if (!sb) return null; const { data, error } = await sb.rpc("admin_desk"); return error ? null : (data as AdminDesk); }
export interface AiReview { id: number; grupo: string; em: string; estado: "fila" | "publicada" | "recusada" | "erro"; moeda: string | null; lado: string | null; nota: number | null; motivo: string | null; mensagem: number | null }
export async function adminAnalises(): Promise<AiReview[] | null> { const sb = await getSupabase(); if (!sb) return null; const { data, error } = await sb.rpc("analises_admin"); return error ? null : (data as AiReview[]); }
export interface CancelFeedback { n: number; score: number | null; reasons: Record<string, number>; items: { id: string; email: string; plan: string; reason: string | null; score: number | null; detail: string | null; message: string | null; at: string }[] }
export async function adminCancelFeedback(): Promise<CancelFeedback | null> { const sb = await getSupabase(); if (!sb) return null; const { data, error } = await sb.rpc("admin_cancel_feedback"); return error ? null : (data as CancelFeedback); }
export async function adminAudit(limit = 30): Promise<{ id: string; action: string; target_type: string | null; target_id: string | null; created_at: string; details: unknown }[] | null> {
  const sb = await getSupabase(); if (!sb) return null; const { data, error } = await sb.rpc("admin_audit", { p_limit: limit }); return error ? null : (data as never);
}
export interface AdminTraining { instructions: string; instructions_updated_at: string | null; docs: { id: string; title: string; source: string | null; active: boolean; chars: number; chunks: number; created_at: string }[]; examples: { id: string; question: string; answer: string; active: boolean; created_at: string }[] }
export async function adminTraining(): Promise<AdminTraining | null> {
  const sb = await getSupabase(); if (!sb) return null; const { data, error } = await sb.rpc("admin_ai_training"); return error ? null : (data as AdminTraining);
}
