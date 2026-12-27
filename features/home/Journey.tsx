import { getSupabase } from "@/lib/supabase/server";
import { listConnections } from "@/services/broker";
import { tfaEnabled } from "@/services/security";
import { JourneyBar } from "./JourneyBar";

/** Sua jornada: os primeiros passos com o estado de verdade (lido do banco), não marcados à mão. */
export async function Journey() {
  const sb = await getSupabase(); if (!sb) return null;
  const [conns, tfa, push, ord] = await Promise.all([listConnections().catch(() => null), tfaEnabled().catch(() => false), sb.from("push_subscriptions").select("id").limit(1), sb.from("broker_orders").select("id").limit(1)]);
  return <JourneyBar steps={[{ t: "Perfil criado", ok: true, href: "/perfil" }, { t: "Conta pronta", ok: !!conns?.length, href: "/corretora", todo: "Conectar ou usar a demo" }, { t: "Avisos ligados", ok: !!push.data?.length, href: "/notificacoes", todo: "Receber no celular" }, { t: "Conta protegida", ok: tfa, href: "/perfil#seguranca", todo: "Ligar o código 2FA" }, { t: "Primeiro trade", ok: !!ord.data?.length, href: "/trade", todo: "Treinar na demo" }]} />;
}
