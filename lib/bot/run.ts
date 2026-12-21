import "server-only";
import { randomUUID } from "node:crypto";
import { getSupabase } from "@/lib/supabase/server";
import { fetchKlines, fetchTickers, type Candle, type IntervalKey } from "@/lib/futures/market";
import { PUBLIC_BASE } from "@/lib/futures/server";
import { BOT_SYMBOLS } from "./config";
import { step, type Loaded } from "./engine";

const retry = async <T>(f: () => Promise<T>, n = 3): Promise<T> => { let e: unknown; for (let i = 0; i < n; i++) { try { return await f(); } catch (x) { e = x; await new Promise((r) => setTimeout(r, 400 * (i + 1))); } } throw e; };
/** Busca com no máximo `n` pedidos ao mesmo tempo (30 moedas sem estourar o limite da Bybit). */
async function pool<T, R>(xs: T[], n: number, f: (x: T) => Promise<R>): Promise<R[]> { const out: R[] = new Array(xs.length); let i = 0; await Promise.all(Array.from({ length: n }, async () => { while (i < xs.length) { const k = i++; out[k] = await f(xs[k]); } })); return out; }
async function h1History(sym: string, bars = 1600): Promise<Candle[]> {
  const out = new Map<number, Candle>(); let end: number | undefined;
  for (let i = 0; i < 2; i++) { const p = await retry(() => fetchKlines(PUBLIC_BASE(), "linear", sym, "60" as IntervalKey, 1000, end, { cache: "no-store" })); if (!p.length) break; for (const c of p) out.set(c.t, c); end = p[0].t - 1; }
  const now = Date.now(); return [...out.values()].filter((c) => c.t + 3600e3 <= now).sort((a, b) => a.t - b.t).slice(-bars);
}
/** Executa um passo do bot simulado: lê o estado, busca dados públicos da Bybit, calcula e grava. Idempotente por vela avaliada. */
export async function runTick(now = Date.now()): Promise<{ ok: true; opened: number; closed: number; evaluated: boolean; errors: string[] } | { ok: false; error: string }> {
  const sb = await getSupabase(); const secret = process.env.BILLING_DB_SECRET; if (!sb || !secret) return { ok: false, error: "unavailable" };
  const { data, error } = await sb.rpc("bot_load", { secret }); if (error || !data) return { ok: false, error: "db_load" };
  const db = data as Loaded; const errors: string[] = [];
  const lastEval = Date.parse(String(db.state["meta:last_eval"] ?? "")) || 0;
  const needH1 = Math.floor(lastEval / 3600e3) < Math.floor(now / 3600e3);
  const [tick, h1] = await Promise.all([
    retry(() => fetchTickers(PUBLIC_BASE(), "linear", { cache: "no-store" })).catch((e) => { errors.push(`tickers:${(e as Error).message}`); return []; }),
    needH1 ? pool(BOT_SYMBOLS, 6, async (s) => [s, await h1History(s).catch((e) => { errors.push(`${s}:${(e as Error).message}`); return [] as Candle[]; })] as const) : Promise.resolve(null),
  ]);
  const price = Object.fromEntries(tick.filter((t) => BOT_SYMBOLS.includes(t.symbol) && t.last).map((t) => [t.symbol, t.last as number]));
  const openSyms = [...new Set(db.open.map((p) => p.symbol))];
  const m5 = Object.fromEntries(await Promise.all(openSyms.map(async (s) => [s, await retry(() => fetchKlines(PUBLIC_BASE(), "linear", s, "5" as IntervalKey, 200, undefined, { cache: "no-store" })).catch(() => [] as Candle[])] as const)));
  const ops = step(now, db, { h1: h1 ? Object.fromEntries(h1.filter(([, c]) => c.length)) : null, m5, price }, randomUUID);
  if (errors.length) ops.events.push({ account_id: null, kind: "warn", message: `Dados indisponíveis em parte: ${errors.slice(0, 4).join("; ")}` });
  const w = await sb.rpc("bot_apply", { secret, ops }); if (w.error) return { ok: false, error: "db_apply" };
  return { ok: true, opened: ops.open.length, closed: ops.update.filter((u) => u.status === "closed").length, evaluated: !!h1, errors };
}
