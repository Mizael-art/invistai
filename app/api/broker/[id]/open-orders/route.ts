import { NextResponse } from "next/server";
import { z } from "zod";
import { sameOrigin } from "@/lib/originCheck";
import { rateLimit } from "@/lib/rateLimit";
import { getEntitlements } from "@/services/subscription";
import { isAdmin } from "@/services/calls";
import { cancelExchangeOrder, brokerAllowed, connAccount } from "@/services/broker";
import { logAction } from "@/services/security";

export const runtime = "nodejs";
const ID = /^[0-9a-f-]{36}$/i;
const Body = z.object({ action: z.literal("cancel"), symbol: z.string().regex(/^[A-Z0-9]{2,20}USDT$/), orderId: z.string().regex(/^[A-Za-z0-9-]{1,64}$/) }).strict();
/** Cancela uma ordem aberta na corretora pelo ID dela. */
export async function POST(req: Request, { params }: { params: Promise<{ id: string }> }) {
  if (!sameOrigin(req)) return NextResponse.json({ error: "forbidden" }, { status: 403 });
  const ent = await getEntitlements(); if (!ent) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  const id = (await params).id; if (!(await brokerAllowed(ent.plan, isAdmin, id))) return NextResponse.json({ error: "plan_required" }, { status: 403 });
  const b = Body.safeParse(await req.json().catch(() => null));
  if (!ID.test(id) || !b.success) return NextResponse.json({ error: "invalid" }, { status: 400 });
  if (!rateLimit(`broker:cancel:${ent.user.id}`, 30, 60_000)) return NextResponse.json({ error: "rate_limited" }, { status: 429 });
  const r = await cancelExchangeOrder(ent.user.id, id, b.data.symbol, b.data.orderId);
  await logAction(ent.user.id, "cancel", { ok: r.ok, account: await connAccount(id), symbol: b.data.symbol, detail: `ordem ${b.data.orderId}` });
  return r.ok ? NextResponse.json({ ok: true }) : NextResponse.json({ error: r.code }, { status: r.code === "unavailable" ? 503 : 400 });
}
