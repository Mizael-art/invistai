import { NextResponse } from "next/server";
import { getSupabase } from "@/lib/supabase/server";
import { getEntitlements } from "@/services/subscription";
import { isAdmin } from "@/services/calls";
import { can } from "@/lib/plans";
export const runtime = "nodejs";
export const dynamic = "force-dynamic";
/** Painel da IA 24h (PRO/MAX e admin). O banco (RLS) também confere o plano. */
export async function GET() {
  const ent = await getEntitlements(); if (!ent) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  if (!can(ent.plan, "calls") && !(await isAdmin())) return NextResponse.json({ error: "plan_required" }, { status: 403 });
  const sb = await getSupabase(); if (!sb) return NextResponse.json({ error: "unavailable" }, { status: 503 });
  const [open, closed, runs, state] = await Promise.all([
    sb.from("ai24_trades").select("*").eq("status", "open").order("opened_at", { ascending: false }).limit(100),
    sb.from("ai24_trades").select("*").neq("status", "open").order("closed_at", { ascending: false }).limit(300),
    sb.from("ai24_runs").select("*").order("ran_at", { ascending: false }).limit(36), sb.from("ai24_state").select("key,value")]);
  if (open.error || closed.error) return NextResponse.json({ error: "unavailable" }, { status: 503 });
  const st = Object.fromEntries(((state.data ?? []) as { key: string; value: unknown }[]).map((x) => [x.key, x.value]));
  return NextResponse.json({ open: open.data, closed: closed.data, runs: runs.data ?? [], market: st.market ?? null, watch: Object.values(st.watch ?? {}), coins: Object.values(st.coins ?? {}) }, { headers: { "cache-control": "no-store" } });
}
