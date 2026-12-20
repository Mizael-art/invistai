import { NextResponse } from "next/server";
import { timingSafeEqual } from "node:crypto";
import { runTick } from "@/lib/bot/run";
export const runtime = "nodejs";
export const maxDuration = 60;
const ok = (s: string | null) => { const k = process.env.BOT_SECRET; if (!k || !s || s.length !== k.length) return false; return timingSafeEqual(Buffer.from(s), Buffer.from(k)); };
/** Passo do bot SIMULADO, chamado pelo agendador do banco (pg_cron) a cada 5 minutos. Não envia ordens. */
async function handle(req: Request) {
  const u = new URL(req.url); if (!ok(u.searchParams.get("k") ?? req.headers.get("x-bot-key"))) return NextResponse.json({ error: "forbidden" }, { status: 403 });
  const r = await runTick(); return NextResponse.json(r, { status: r.ok ? 200 : 503, headers: { "cache-control": "no-store" } });
}
export const GET = handle; export const POST = handle;
