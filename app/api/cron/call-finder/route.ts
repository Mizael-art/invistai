import { NextResponse } from "next/server";
import { timingSafeEqual } from "node:crypto";
import { runFinder } from "@/services/finder";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

/** Disparado a cada 5 min pelo agendador do banco (pg_cron + pg_net) com "Authorization: Bearer CRON_SECRET". */
function authorized(req: Request) {
  const s = process.env.CRON_SECRET; const h = req.headers.get("authorization") ?? "";
  if (!s || s.length < 32 || !h.startsWith("Bearer ")) return false;
  const a = Buffer.from(h.slice(7)), b = Buffer.from(s); return a.length === b.length && timingSafeEqual(a, b);
}
async function handle(req: Request) {
  if (!authorized(req)) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  const r = await runFinder();
  return NextResponse.json(r, { status: r.error === "not_configured" ? 503 : 200, headers: { "cache-control": "no-store" } });
}
export const POST = handle;
export const GET = handle;
