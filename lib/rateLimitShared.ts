import { createHash } from "node:crypto";
import { rateLimit } from "@/lib/rateLimit";
import { getSupabase } from "@/lib/supabase/server";

type Rule = [key: string, max: number, windowMs: number];
/** Limite que vale em todos os servidores (contado no banco). A memória local barra primeiro, sem custo.
 *  Se o banco falhar ou demorar, vale só a memória: um limite nunca derruba o login. A chave vai embaralhada, sem e-mail nem IP. */
export async function allow(...rules: Rule[]): Promise<boolean> {
  for (const [k, m, w] of rules) if (!rateLimit(k, m, w)) return false;
  const secret = process.env.BILLING_DB_SECRET; if (!secret) return true;
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    const sb = await getSupabase(); if (!sb) return true;
    const all = Promise.all(rules.map(async ([k, m, w]) => { const { data, error } = await sb.rpc("rate_hit", { secret, p_key: createHash("sha256").update(`${secret}:${k}`).digest("hex"), p_max: m, p_secs: Math.ceil(w / 1000) }); return !!error || data !== false; }));
    const late = new Promise<boolean[]>((r) => { timer = setTimeout(() => r([true]), 1500); });
    return (await Promise.race([all, late])).every(Boolean);
  } catch { return true; } finally { clearTimeout(timer); }
}
