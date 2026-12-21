import { NextResponse } from "next/server";
import { timingSafeEqual } from "node:crypto";
import { runBotsTick } from "@/services/tradebots";
import { runAlerts, runDemoTick, runWatch } from "@/services/watch";
export const runtime = "nodejs";
export const maxDuration = 60;
const ok = (s: string | null) => { const k = process.env.BOT_SECRET; if (!k || !s || s.length !== k.length) return false; return timingSafeEqual(Buffer.from(s), Buffer.from(k)); };
/** Ciclo dos robôs REAIS, chamado pelo agendador do banco a cada minuto. */
async function handle(req: Request) {
  const u = new URL(req.url); if (!ok(u.searchParams.get("k") ?? req.headers.get("x-bot-key"))) return NextResponse.json({ error: "forbidden" }, { status: 403 });
  // alertas e conta demo primeiro (rápidos), depois robôs e o vigia da conta real, dentro de ~55 s
  const [alerts, demo] = await Promise.all([runAlerts().catch(() => -1), runDemoTick().catch(() => -1)]);
  const r = await runBotsTick(30_000); const watched = await runWatch(12_000).catch(() => -1);
  return NextResponse.json({ ...r, alerts, demo, watched }, { status: r.ok ? 200 : 503, headers: { "cache-control": "no-store" } });
}
export const GET = handle; export const POST = handle;
