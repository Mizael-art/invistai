import { NextResponse } from "next/server";
import { activeAccount, listOrders } from "@/services/broker";
import { isAdmin } from "@/services/calls";
import { getEntitlements } from "@/services/subscription";

export const runtime = "nodejs";
/** Ordens enviadas pela TRADEON na conta em uso (real ou a demo escolhida), mais recentes primeiro. */
export async function GET() {
  const ent = await getEntitlements(); if (!ent) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  const data = await listOrders((await activeAccount(ent.plan, await isAdmin())).conns.map((c) => c.id), 100);
  return !data ? NextResponse.json({ error: "unavailable" }, { status: 503 }) : NextResponse.json({ orders: data }, { headers: { "cache-control": "no-store" } });
}
