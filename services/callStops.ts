import { callContract } from "@/lib/callView";
import type { CallMarket } from "@/lib/calls";
import { stopTouched } from "@/lib/callStop";
import { klines } from "@/lib/futures/server";
import { getSupabase } from "@/lib/supabase/server";

/** A cada minuto: segue os métodos nas calls que vieram deles e encerra as calls VIP de cripto que tocaram no stop. Quem está no automático é fechado logo em seguida por runVipAuto. Devolve quantas fechou, ou -1 se não deu para conferir. */
export async function runCallStops(): Promise<number> {
  const sb = await getSupabase(), secret = process.env.BILLING_DB_SECRET; if (!sb || !secret) return -1;
  // calls que vieram de um método: leva o stop móvel e o fechamento dele para a call
  const o = await sb.rpc("vip_source_sync", { secret }), lost = !!o.error || (o.data as { lost?: number } | null)?.lost;
  const { data, error } = await sb.rpc("vip_stop_load", { secret }); if (error) return -1; let n = 0, bad = false;
  await Promise.all(((data ?? []) as { id: string; symbol: string; market: CallMarket; direction: "long" | "short"; stop: number | string; since: string }[]).map(async (c) => {
    const s = callContract(c); if (!s) return;
    try {
      const old = Date.now() - Date.parse(c.since) > 15 * 36e5, l = await Promise.all([klines("linear", s, "1", 1000), ...(old ? [klines("linear", s, "60", 1000)] : [])]), at = stopTouched({ ...c, stop: Number(c.stop) }, l.flat()); if (at === null) return;
      const r = await sb.rpc("vip_stop_close", { secret, p_id: c.id, p_stop: c.stop, p_at: new Date(at).toISOString() }); if (r.error) bad = true; else if (r.data === true) n++;
    } catch { bad = true; }
  })); return (bad || lost) && !n ? -1 : n;
}
