import { getSupabase } from "@/lib/supabase/server";
import { accountSnapshot } from "@/lib/broker";
import { demoMarks, demoMutate } from "@/lib/broker/demo";
import type { Exchange } from "@/lib/broker/types";
import { decrypt } from "@/services/broker";
import { safeNotify, tradeNote } from "@/services/notify";
import { alertFires, diffPositions, type WPos } from "@/lib/notify/logic";

/** Tarefas do agendador (a cada minuto): conta demo (limites/stop/alvo com o app fechado), alertas de preço e vigia da conta real. */
const ctx = async () => { const sb = await getSupabase(); const secret = process.env.BILLING_DB_SECRET; return sb && secret ? { sb, secret } : null; };

export async function runDemoTick(budgetMs = 15_000): Promise<number> {
  const c = await ctx(); if (!c) return 0; const t0 = Date.now();
  const { data } = await c.sb.rpc("demo_active", { secret: c.secret }); let n = 0;
  for (const uid of (data ?? []) as string[]) { if (Date.now() - t0 > budgetMs) break; try { await demoMutate(uid, null); n++; } catch { /* próximo minuto */ } }
  return n;
}

const fmt = (v: number) => v.toLocaleString("pt-BR", { maximumFractionDigits: v >= 100 ? 2 : v >= 1 ? 4 : 8 });
export async function runAlerts(): Promise<number> {
  const c = await ctx(); if (!c) return 0;
  const { data } = await c.sb.rpc("alerts_active", { secret: c.secret }); const rows = (data ?? []) as { id: string; user_id: string; symbol: string; op: "above" | "below"; price: number; note: string | null; repeat: boolean; last_price: number | null }[];
  if (!rows.length) return 0;
  const marks = await demoMarks([...new Set(rows.map((r) => r.symbol))]); const ops: { id: string; last: number; fired: boolean }[] = []; let fired = 0;
  for (const a of rows) {
    const px = marks[a.symbol]; if (!px) continue; const f = alertFires(a.op, Number(a.price), px, a.last_price == null ? null : Number(a.last_price));
    ops.push({ id: a.id, last: px, fired: f });
    if (f) { fired++; await safeNotify(a.user_id, { kind: "price_alert", category: "market", title: `${a.symbol.replace("USDT", "")} ${a.op === "above" ? "acima de" : "abaixo de"} ${fmt(Number(a.price))}`,
      message: `${a.symbol} está em ${fmt(px)} (alerta: ${a.op === "above" ? "acima de" : "abaixo de"} ${fmt(Number(a.price))})${a.note ? ` · ${a.note}` : ""}.`, target: `/trade?s=${a.symbol}` }); }
  }
  await c.sb.rpc("alerts_update", { secret: c.secret, ops });
  return fired;
}

export async function runWatch(budgetMs = 20_000): Promise<number> {
  const c = await ctx(); if (!c) return 0; const t0 = Date.now();
  const { data } = await c.sb.rpc("watch_load", { secret: c.secret }); let n = 0;
  for (const w of (data ?? []) as { id: string; user_id: string; exchange: Exchange; env: "live" | "testnet"; key_enc: string; secret_enc: string; state: { positions?: WPos } }[]) {
    if (Date.now() - t0 > budgetMs) break;
    try {
      const snap = await accountSnapshot(w.exchange, decrypt(w.user_id, w));
      const cur: WPos = {}; for (const p of snap.positions) if (p.market !== "Spot" && p.size > 0) cur[p.symbol] = { side: p.side, size: p.size, entry: p.entry, sl: p.sl, tp: p.tp };
      if (w.state.positions) for (const e of diffPositions(w.state.positions, cur, snap.closedPnl)) await safeNotify(w.user_id, tradeNote(e, false));
      await c.sb.rpc("watch_save", { secret: c.secret, p_id: w.id, p_state: { positions: cur } }); n++;
    } catch { /* corretora fora: tenta no próximo minuto */ }
  }
  return n;
}
