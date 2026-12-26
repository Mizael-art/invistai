import { NextResponse } from "next/server";
import { z } from "zod";
import { sameOrigin } from "@/lib/originCheck";
import { rateLimit } from "@/lib/rateLimit";
import { getSessionUser } from "@/services/session";
import { cancelOrder, syncOrder } from "@/services/broker";

export const runtime = "nodejs";
/** Ações numa ordem: "sync" (reconciliar com a corretora) ou "cancel" (cancelar ordem aberta). */
export async function POST(req: Request, { params }: { params: Promise<{ oid: string }> }) {
  if (!sameOrigin(req)) return NextResponse.json({ error: "forbidden" }, { status: 403 });
  const u = await getSessionUser(); if (!u) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  const oid = (await params).oid; const b = z.object({ action: z.enum(["sync", "cancel"]) }).strict().safeParse(await req.json().catch(() => null));
  if (!/^[0-9a-f-]{36}$/i.test(oid) || !b.success) return NextResponse.json({ error: "invalid" }, { status: 400 });
  if (!rateLimit(`broker:oact:${u.id}`, 20, 60_000)) return NextResponse.json({ error: "rate_limited" }, { status: 429 });
  const r = b.data.action === "cancel" ? await cancelOrder(u.id, oid) : await syncOrder(u.id, oid);
  return r.ok ? NextResponse.json(r.data) : NextResponse.json({ error: r.code }, { status: r.code === "not_found" ? 404 : r.code === "unavailable" ? 503 : 400 });
}
