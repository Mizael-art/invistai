import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { getSessionUser } from "@/services/session";
import { isAdmin } from "@/services/calls";
import { BotDashboard } from "@/features/bot/BotDashboard";
import research from "@/lib/bot/research.json";

export const metadata: Metadata = { title: "Bot simulado — TRADEON" };
export const dynamic = "force-dynamic";
/** Painel do bot SIMULADO (só o dono/admin). Nada aqui envia ordens. */
export default async function Bot() {
  if (!(await getSessionUser())) redirect("/login?next=%2Fbot");
  if (!(await isAdmin())) redirect("/");
  return (<>
    <div className="page-h"><div><span className="kicker">TRADEON · Laboratório</span><h1>Bot simulado</h1>
      <p className="mt" style={{ margin: "4px 0 0" }}>O bot opera 24h no servidor, só em simulação, com as mesmas regras do backtest. Nenhuma ordem vai para a corretora.</p></div></div>
    <BotDashboard research={research as never} />
  </>);
}
