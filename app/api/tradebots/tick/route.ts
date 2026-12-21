import { NextResponse } from "next/server";
import { timingSafeEqual } from "node:crypto";
import { runBotsTick } from "@/services/tradebots";
export const runtime = "nodejs";
export const maxDuration = 60;
const ok = (s: string | null) => { const k = process.env.BOT_SECRET; if (!k || !s || s.length !== k.length) return false; return timingSafeEqual(Buffer.from(s), Buffer.from(k)); };
/** Ciclo dos robôs REAIS, chamado pelo agendador do banco a cada minuto. */
async function handle(req: Request) {
  const u = new URL(req.url); if (!ok(u.searchParams.get("k") ?? req.headers.get("x-bot-key"))) return NextResponse.json({ error: "forbidden" }, { status: 403 });
  const r = await runBotsTick(); return NextResponse.json(r, { status: r.ok ? 200 : 503, headers: { "cache-control": "no-store" } });
}
export const GET = handle; export const POST = handle;
