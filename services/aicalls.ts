import "server-only";
import { getSupabase } from "@/lib/supabase/server";
import { klines } from "@/lib/futures/server";
import { BAR_FOR, resolveCall, type Call } from "@/lib/aiperf/resolve";
import type { Opportunity } from "@/lib/trading/opportunities";

/** Guarda as análises entregues (todas, boas e ruins) para o histórico público. Nunca quebra o pedido do usuário. */
export async function recordCalls(ops: Opportunity[]): Promise<void> {
  const sb = await getSupabase(); const secret = process.env.BILLING_DB_SECRET; if (!sb || !secret || !ops.length) return;
  const rows = ops.filter((o) => o.market === "futures" && o.targets.length).map((o) => ({ symbol: o.symbol, side: o.side, mode: o.mode, entry: o.entry, entry_type: o.entryType, stop: o.stop, target: o.targets[0], rr: o.rr1, quality: Math.round(o.quality), fallback: o.fallback, expires_at: o.validUntil }));
  await sb.rpc("ai_call_record", { secret, p_rows: rows }).then(() => undefined, () => undefined);
}

export async function runAiCalls(budgetMs = 10_000): Promise<number> {
  const sb = await getSupabase(); const secret = process.env.BILLING_DB_SECRET; if (!sb || !secret) return -1; const t0 = Date.now();
  const { data } = await sb.rpc("ai_calls_open", { secret }); const calls = (data ?? []) as (Call & { symbol: string })[]; const ops = [];
  for (const c of calls) {
    if (Date.now() - t0 > budgetMs) break;
    try {
      const iv = BAR_FOR[c.mode]; const dur = Number(iv) * 60e3; const since = Date.parse(c.filled_at ?? c.created_at);
      const cs = await klines("linear", c.symbol, iv as never, Math.min(1000, Math.ceil((Date.now() - since) / dur) + 2));
      const u = resolveCall(c, (cs as { t: number; h: number; l: number; c: number }[]).map((b) => ({ t: b.t, h: b.h, l: b.l, c: b.c, dur })));
      if (u && !(u.status === "filled" && c.status === "filled")) ops.push(u);
    } catch { /* tenta no próximo minuto */ }
  }
  if (ops.length) await sb.rpc("ai_calls_update", { secret, ops });
  return ops.length;
}

export async function aiPerf(): Promise<Record<string, unknown> | null> {
  const sb = await getSupabase(); if (!sb) return null; const { data, error } = await sb.rpc("ai_perf"); return error ? null : (data as Record<string, unknown>);
}
