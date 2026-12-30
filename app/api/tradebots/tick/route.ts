import { NextResponse } from "next/server";
import { timingSafeEqual } from "node:crypto";
import { runBotsTick } from "@/services/tradebots";
import { runAlerts, runDemoTick, runWatch } from "@/services/watch";
import { runVipAuto } from "@/services/vipAuto";
import { runCallStops } from "@/services/callStops";
import { runAiCalls } from "@/services/aicalls";
import { runStrategyAlerts } from "@/services/strategyAlerts";
import { runOwnerAlerts } from "@/services/ownerAlerts";
export const runtime = "nodejs";
export const maxDuration = 60;
const ok = (s: string | null) => { const k = process.env.BOT_SECRET; if (!k || !s || s.length !== k.length) return false; return timingSafeEqual(Buffer.from(s), Buffer.from(k)); };
/** Ciclo dos robôs REAIS, chamado pelo agendador do banco a cada minuto. */
async function handle(req: Request) {
  const u = new URL(req.url); if (!ok(u.searchParams.get("k") ?? req.headers.get("x-bot-key"))) return NextResponse.json({ error: "forbidden" }, { status: 403 });
  // alertas e conta demo primeiro (rápidos), depois robôs e o vigia da conta real, dentro de ~55 s
  const [alerts, stAlerts, demo, owner] = await Promise.all([runAlerts().catch(() => -1), runStrategyAlerts().catch(() => -1), runDemoTick().catch(() => -1), runOwnerAlerts().catch(() => -1)]);
  const stops = await runCallStops().catch(() => -1);   // antes das automáticas: a call que bateu no stop já fecha as posições neste mesmo ciclo
  const [vip, auto] = await Promise.all([runVipAuto(12_000).catch(() => -1), runVipAuto(12_000, "auto").catch(() => -1)]);   // calls VIP automáticas: repete o que faltou
  const r = await runBotsTick(vip ? 22_000 : 30_000); const watched = await runWatch(12_000).catch(() => -1); const aiCalls = await runAiCalls(8_000).catch(() => -1);
  // falhou algo? avisa os administradores (no máximo 1 aviso por tipo a cada hora)
  const bad = [!r.ok && `robôs: ${r.error ?? "falha"}`, alerts === -1 && "alertas de preço", stAlerts === -1 && "alertas de estratégia", demo === -1 && "conta demo", watched === -1 && "vigia da conta real", aiCalls === -1 && "histórico da IA", vip === -1 && "calls automáticas", auto === -1 && "painel automático", stops === -1 && "stop das calls VIP", owner === -1 && "aviso do bot"].filter(Boolean) as string[];
  if (bad.length) { const { getSupabase } = await import("@/lib/supabase/server"); const sb = await getSupabase(); const secret = process.env.BILLING_DB_SECRET;
    if (sb && secret) await sb.rpc("admin_alert", { secret, p_kind: "tick", p_title: "Falha no agendador do TRADEON", p_message: `O ciclo de 1 minuto falhou em: ${bad.join(", ")}. Confira os logs da Vercel.` }); }
  return NextResponse.json({ ...r, alerts, stAlerts, demo, watched, aiCalls, vip, auto, owner, stops }, { status: r.ok ? 200 : 503, headers: { "cache-control": "no-store" } });
}
export const GET = handle; export const POST = handle;
