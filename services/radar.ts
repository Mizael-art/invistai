import { createClient, type Session, type SupabaseClient } from "@supabase/supabase-js";
import { getSupabaseEnv } from "@/lib/supabase/env";
import { can, isPlanId, minPlanFor, type PlanId } from "@/lib/plans";

/** TRADEON Radar — app de desktop (Windows) para assinantes MAX.
 *  O app de desktop NÃO usa cookies: entra com e-mail/senha nesta API, guarda o refresh token (cifrado no PC)
 *  e revalida o plano periodicamente. A autorização real é sempre do banco (my_plan / RLS / Storage). */
export interface Release { id: string; version: string; platform: string; storage_path: string; size_bytes: number | null; sha256: string | null; notes: string | null; created_at: string }
export const RELEASE_COLS = "id,version,platform,storage_path,size_bytes,sha256,notes,created_at";
export const CHECK_EVERY_S = 6 * 3600;            // o app revalida a assinatura a cada 6 h
export const OFFLINE_GRACE_S = 72 * 3600;          // e funciona até 72 h sem conseguir revalidar (sem internet)

/** Cliente sem cookies (sessão só em memória, nesta requisição). */
export function tokenClient(): SupabaseClient | null {
  const env = getSupabaseEnv(); if (!env) return null;
  return createClient(env.url, env.anonKey, { auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false } });
}

export async function latestRelease(sb: SupabaseClient): Promise<Release | null> {
  const { data } = await sb.from("app_releases").select(RELEASE_COLS).eq("app", "radar").eq("platform", "windows").eq("published", true)
    .order("created_at", { ascending: false }).limit(1).maybeSingle();
  return (data as Release | null) ?? null;
}

export const fileName = (r: Pick<Release, "version">) => `TRADEON-Radar-${r.version}-windows.zip`;

/** Resposta da API para o app de desktop (sem nenhum dado além do necessário). */
export async function licensePayload(sb: SupabaseClient, session: Session, base: string) {
  const { data } = await sb.rpc("my_plan");
  const plan: PlanId = isPlanId(data) ? data : "free";
  const rel = await latestRelease(sb).catch(() => null);
  return {
    ok: true, plan, allowed: can(plan, "radar"), required: minPlanFor("radar"),
    email: session.user.email ?? null,
    name: typeof session.user.user_metadata?.name === "string" ? session.user.user_metadata.name : null,
    access_token: session.access_token, refresh_token: session.refresh_token, expires_at: session.expires_at ?? null,
    check_every_s: CHECK_EVERY_S, offline_grace_s: OFFLINE_GRACE_S,
    latest: rel ? { version: rel.version, notes: rel.notes, size_bytes: rel.size_bytes, sha256: rel.sha256 } : null,
    links: { plans: `${base}/assinatura`, download: `${base}/vip/radar`, forgot: `${base}/recuperar-senha`, register: `${base}/cadastro` },
  };
}
