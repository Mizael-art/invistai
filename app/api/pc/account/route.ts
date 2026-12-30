import { NextResponse } from "next/server";
import { rateLimit } from "@/lib/rateLimit";
import { activeAccount, loadClosed, loadSnapshot } from "@/services/broker";
import { isAdmin } from "@/services/calls";
import { getEntitlements } from "@/services/subscription";
export const runtime = "nodejs";
/** Conta ativa da pessoa (a mesma escolhida em Trading), só leitura. `?closed=90` traz também os trades fechados, para diário e risco. */
export async function GET(req: Request) {
  const ent = await getEntitlements(); if (!ent) return NextResponse.json({ error: "unauthorized" }, { status: 401 }); if (!rateLimit(`pcacct:${ent.user.id}`, 12, 60_000)) return NextResponse.json({ error: "rate_limited" }, { status: 429 });
  const a = await activeAccount(ent.plan, await isAdmin()), c = a.conns.find((x) => x.status === "active"); if (!c) return NextResponse.json({ mode: null, label: null, snap: null }); const days = Math.min(180, Math.max(0, Number(new URL(req.url).searchParams.get("closed")) || 0));
  const [r, closed] = await Promise.all([loadSnapshot(ent.user.id, c.id), days ? loadClosed(ent.user.id, c.id, days) : null]); if (!r.ok) return NextResponse.json({ error: r.code }, { status: 502 });
  return NextResponse.json({ mode: a.mode === "demo" ? "demo" : c.env === "testnet" ? "testnet" : "live", label: c.label || c.exchange, snap: r.data, ...(days ? { closed } : {}) }, { headers: { "cache-control": "no-store" } });
}
