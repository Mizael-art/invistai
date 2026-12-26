import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { getSupabase } from "@/lib/supabase/server";
import { getSessionUser } from "@/services/session";
import { isAdmin } from "@/services/calls";
import { BotDesk } from "@/features/bot/BotDesk";
import type { Desk } from "@/features/claude/desk";

export const metadata: Metadata = { title: "Bot — TRADEON" };
export const dynamic = "force-dynamic";
/** Painel do bot em conta simulada (só o administrador; o banco confere de novo). Nada aqui envia ordens. */
export default async function Bot() {
  if (!(await getSessionUser())) redirect("/login?next=%2Fbot");
  if (!(await isAdmin())) redirect("/");
  const sb = await getSupabase(), r = sb ? await sb.rpc("agencia_app") : null;
  if (!r || r.error || !r.data) return <p className="note" role="alert">Não foi possível carregar o bot agora. Tente de novo em um minuto.</p>;
  return <BotDesk d={r.data as Desk} now={Date.now()} />;
}
