import { NextResponse } from "next/server";
import { getSupabase } from "@/lib/supabase/server";
import { getEntitlements } from "@/services/subscription";
import { isAdmin } from "@/services/calls";
import { can } from "@/lib/plans";
import { isTradfi } from "@/lib/futures/market";
export const runtime = "nodejs";
export const dynamic = "force-dynamic";
/** Painel da IA 24h (ao vivo: MAX e admin; demais: histórico). O banco (RLS) também confere o plano. */
export async function GET() {
  const ent = await getEntitlements(); if (!ent) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  const live = can(ent.plan, "ai24_live") || (await isAdmin());   // ao vivo é do MAX; os outros planos veem só o histórico
  const sb = await getSupabase(); if (!sb) return NextResponse.json({ error: "unavailable" }, { status: 503 });
  const [open, closed, runs, state] = await Promise.all([
    sb.from("ai24_trades").select("*").eq("status", "open").order("opened_at", { ascending: false }).limit(100),
    sb.from("ai24_trades").select("*").neq("status", "open").order("closed_at", { ascending: false }).limit(300),
    sb.from("ai24_runs").select("*").order("ran_at", { ascending: false }).limit(36), sb.from("ai24_state").select("key,value")]);
  if (open.error || closed.error) return NextResponse.json({ error: "unavailable" }, { status: 503 });
  const st = Object.fromEntries(((state.data ?? []) as { key: string; value: unknown }[]).map((x) => [x.key, x.value]));
  // só a regra atual e só cripto: registros da regra antiga e de ações, de antes do filtro, ficam no banco mas fora do painel e das médias
  const now = (x: Record<string, unknown>[]) => x.filter((t) => (t.analysis as { exit?: string } | null)?.exit === "trail" && !isTradfi({ baseCoin: String(t.symbol).replace(/USDT$/, "") }));
  if (!live) return NextResponse.json({ locked: true, open: [], closed: now(closed.data), runs: [], market: null, watch: [], coins: [] }, { headers: { "cache-control": "no-store" } });
  return NextResponse.json({ open: now(open.data), closed: now(closed.data), runs: runs.data ?? [], market: st.market ?? null, watch: Object.values(st.watch ?? {}), coins: Object.values(st.coins ?? {}) }, { headers: { "cache-control": "no-store" } });
}
