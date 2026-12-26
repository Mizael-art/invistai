import type { Metadata } from "next";
import { getSupabase } from "@/lib/supabase/server";
import { ClaudeDesk } from "@/features/claude/ClaudeDesk";
import type { Desk } from "@/features/claude/desk";

export const metadata: Metadata = { title: "Claude — TRADEON" };
export const dynamic = "force-dynamic";

/** Mesa simulada da Claude. O layout /admin já exige administrador; o banco confere de novo em agencia_app(). */
export default async function AdminClaude() {
  const sb = await getSupabase(); const r = sb ? await sb.rpc("agencia_app") : null;
  if (!r || r.error || !r.data) return <p className="note" role="alert">Não foi possível carregar a mesa da Claude agora. Tente de novo em um minuto.</p>;
  return <ClaudeDesk d={r.data as Desk} now={Date.now()} />;
}
