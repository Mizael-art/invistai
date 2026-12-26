import { getSupabase } from "@/lib/supabase/server";
import { safeNotify } from "@/services/notify";

/** Avisos só para o dono (o banco escolhe o destinatário e marca como enviado na mesma chamada, então cada um sai uma vez). */
export async function runOwnerAlerts(): Promise<number> {
  const sb = await getSupabase(), secret = process.env.BILLING_DB_SECRET; if (!sb || !secret) return -1;
  const { data, error } = await sb.rpc("owner_alerts", { secret }); if (error) return -1;
  const rows = (data ?? []) as { user_id: string; title: string; message: string }[];
  for (const r of rows) await safeNotify(r.user_id, { kind: "bot_open", category: "account", title: r.title, message: r.message, target: "/bot" });
  return rows.length;
}
