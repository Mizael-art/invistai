import { NextResponse } from "next/server";
import { headers } from "next/headers";
import { z } from "zod";
import { sameOrigin } from "@/lib/originCheck";
import { rateLimit } from "@/lib/rateLimit";
import { getEntitlements } from "@/services/subscription";
import { isAdmin } from "@/services/calls";
import { placeOrder, brokerAllowed, connAccount } from "@/services/broker";
import { logAction, stepUp } from "@/services/security";

export const runtime = "nodejs";
export const maxDuration = 30;
const ID = /^[0-9a-f-]{36}$/i;
const Body = z.object({
  clientId: z.string().regex(/^[a-f0-9]{32}$/), symbol: z.string().regex(/^[A-Z0-9]{2,20}USDT$/), side: z.enum(["long", "short"]), type: z.enum(["market", "limit", "conditional"]),
  qty: z.number().positive().finite(), price: z.number().positive().finite().nullable().optional(), stopLoss: z.number().positive().finite().nullable().optional(), takeProfit: z.number().positive().finite().nullable().optional(),
  leverage: z.number().int().min(1).max(50), confirmed: z.literal(true),
}).strict();
/** Envia UMA ordem à corretora após a confirmação explícita do usuário (confirmed: true vem do botão do ticket).
 *  O servidor revalida tudo com dados ao vivo da corretora e os limites do dono antes de enviar. Idempotente por clientId. */
export async function POST(req: Request, { params }: { params: Promise<{ id: string }> }) {
  if (!sameOrigin(req)) return NextResponse.json({ error: "forbidden" }, { status: 403 });
  const ent = await getEntitlements(); if (!ent) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  const id = (await params).id; if (!ID.test(id)) return NextResponse.json({ error: "invalid" }, { status: 400 });
  if (!(await brokerAllowed(ent.plan, isAdmin, id))) return NextResponse.json({ error: "plan_required" }, { status: 403 });
  const b = Body.safeParse(await req.json().catch(() => null)); if (!b.success) return NextResponse.json({ error: "invalid" }, { status: 400 });
  if (b.data.type !== "market" && !b.data.price) return NextResponse.json({ error: "invalid" }, { status: 400 });
  if (b.data.type === "conditional" && (b.data.stopLoss || b.data.takeProfit)) return NextResponse.json({ error: "conditional_no_tpsl", message: "Na ordem condicional, defina TP/SL na posição depois que ela abrir." }, { status: 400 });
  if (!rateLimit(`broker:order:${ent.user.id}`, Number(process.env.ORDER_RATE_PER_MIN) || 10, 60_000)) return NextResponse.json({ error: "rate_limited" }, { status: 429 });
  const source = /^Bearer /.test((await headers()).get("authorization") ?? "") ? "radar" : "site";
  const acct = await connAccount(id); const gate = await stepUp(ent.user.id, acct ?? "real"); if (gate) return gate;
  const r = await placeOrder(ent.user.id, id, { clientId: b.data.clientId, symbol: b.data.symbol, side: b.data.side, type: b.data.type, qty: b.data.qty, price: b.data.price ?? null,
    stopLoss: b.data.stopLoss ?? null, takeProfit: b.data.takeProfit ?? null, leverage: b.data.leverage }, source);
  await logAction(ent.user.id, "order", { ok: r.ok && r.data.status !== "rejected", account: acct, symbol: b.data.symbol,
    detail: `${b.data.side === "long" ? "Long" : "Short"} ${b.data.type === "market" ? "mercado" : b.data.type === "conditional" ? `condicional gatilho ${b.data.price}` : `limite ${b.data.price}`} ${b.data.qty} · ${b.data.leverage}x${b.data.stopLoss ? ` · SL ${b.data.stopLoss}` : " · sem stop"}${r.ok ? ` · ${r.data.status}` : ` · ${r.code}`}` });
  if (!r.ok) return NextResponse.json({ error: r.code }, { status: ["unavailable", "rate_limited"].includes(r.code) ? 503 : r.code === "not_found" ? 404 : 400 });
  return NextResponse.json(r.data, { status: r.data.existing ? 200 : 201, headers: { "cache-control": "no-store" } });
}
