import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { getSupabase } from "@/lib/supabase/server";
import { getSessionUser } from "@/services/session";
import { autoOn } from "@/services/subscription";
import { isAdmin } from "@/services/calls";
import { ClaudeDesk } from "@/features/claude/ClaudeDesk";
import type { Desk } from "@/features/claude/desk";

export const metadata: Metadata = { title: "Claude — TRADEON" };
export const dynamic = "force-dynamic";
/** Mesa simulada da Claude para quem está logado. claude_mesa() devolve só a conta dela: sem o bot, sem sessões e sem erros internos. */
export default async function Claude() {
  if (!(await getSessionUser())) redirect("/login?next=%2Fclaude");
  const sb = await getSupabase(), [r, on, admin] = sb ? await Promise.all([sb.rpc("claude_mesa"), autoOn("claude"), isAdmin()]) : [null, null, false];
  if (!r || r.error || !r.data) return <p className="note" role="alert">Não foi possível carregar a mesa da Claude agora. Tente de novo em um minuto.</p>;
  return <ClaudeDesk d={r.data as Desk} now={Date.now()} on={on} admin={admin} />;
}
