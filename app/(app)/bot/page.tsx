import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { getSupabase } from "@/lib/supabase/server";
import { getSessionUser } from "@/services/session";
import { autoOn } from "@/services/subscription";
import { isAdmin } from "@/services/calls";
import { BotDesk } from "@/features/bot/BotDesk";
import type { Desk } from "@/features/claude/desk";

export const metadata: Metadata = { title: "Bot — TRADEON" };
export const dynamic = "force-dynamic";
/** Painel do Bot em conta simulada. O dono usa a leitura completa; os clientes usam bot_mesa(), que só entrega os trades (abertos só para o MAX). Nada aqui envia ordens. */
export default async function Bot() {
  if (!(await getSessionUser())) redirect("/login?next=%2Fbot");
  const owner = await isAdmin();
  const sb = await getSupabase(), [r, on] = sb ? await Promise.all([sb.rpc(owner ? "agencia_app" : "bot_mesa"), autoOn("bot")]) : [null, null];
  if (!r || r.error || !r.data) return <p className="note" role="alert">Não foi possível carregar o bot agora. Tente de novo em um minuto.</p>;
  return <BotDesk d={r.data as Desk} now={Date.now()} owner={owner} on={on} />;
}
