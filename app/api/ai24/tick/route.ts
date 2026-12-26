import { NextResponse } from "next/server";
import { timingSafeEqual } from "node:crypto";
import { runAi24 } from "@/services/ai24";
export const runtime = "nodejs";
export const maxDuration = 60;
const ok = (s: string | null) => { const k = process.env.BOT_SECRET; if (!k || !s || s.length !== k.length) return false; return timingSafeEqual(Buffer.from(s), Buffer.from(k)); };
/** Ciclo da IA 24h (simulação), chamado pelo agendador do banco (pg_cron) a cada 5 minutos. Não envia ordens. */
async function handle(req: Request) {
  const u = new URL(req.url); if (!ok(u.searchParams.get("k") ?? req.headers.get("x-bot-key"))) return NextResponse.json({ error: "forbidden" }, { status: 403 });
  const t = process.env.AI24_TEST === "1" ? Number(u.searchParams.get("now")) : 0;           // relógio dos testes; em produção a variável não existe
  const r = await runAi24(t || Date.now()); return NextResponse.json(r, { status: r.ok ? 200 : 503, headers: { "cache-control": "no-store" } });
}
export const GET = handle; export const POST = handle;
