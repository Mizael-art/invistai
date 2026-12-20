import { NextResponse } from "next/server";
import { z } from "zod";
import { sameOrigin } from "@/lib/originCheck";
import { rateLimit } from "@/lib/rateLimit";
import { getEntitlements } from "@/services/subscription";
import { isAdmin } from "@/services/calls";
import { can } from "@/lib/plans";
import { closeBrokerPosition } from "@/services/broker";

export const runtime = "nodejs";
export const maxDuration = 30;
const ID = /^[0-9a-f-]{36}$/i;
const Body = z.object({ action: z.literal("close"), symbol: z.string().regex(/^[A-Z0-9]{2,20}USDT$/), fraction: z.number().gt(0).lte(1), clientId: z.string().regex(/^[a-f0-9]{32}$/), confirmed: z.literal(true) }).strict();
/** Fecha posição (100%, 50%, 25%…) com ordem a mercado reduceOnly, após confirmação explícita. */
export async function POST(req: Request, { params }: { params: Promise<{ id: string }> }) {
  if (!sameOrigin(req)) return NextResponse.json({ error: "forbidden" }, { status: 403 });
  const ent = await getEntitlements(); if (!ent) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  if (!can(ent.plan, "broker_api") && !(await isAdmin())) return NextResponse.json({ error: "plan_required" }, { status: 403 });
  const id = (await params).id; const b = Body.safeParse(await req.json().catch(() => null));
  if (!ID.test(id) || !b.success) return NextResponse.json({ error: "invalid" }, { status: 400 });
  if (!rateLimit(`broker:order:${ent.user.id}`, Number(process.env.ORDER_RATE_PER_MIN) || 10, 60_000)) return NextResponse.json({ error: "rate_limited" }, { status: 429 });
  const r = await closeBrokerPosition(ent.user.id, id, b.data.symbol, b.data.fraction, b.data.clientId);
  return r.ok ? NextResponse.json(r.data, { headers: { "cache-control": "no-store" } }) : NextResponse.json({ error: r.code }, { status: r.code === "unavailable" ? 503 : r.code === "not_found" ? 404 : 400 });
}
