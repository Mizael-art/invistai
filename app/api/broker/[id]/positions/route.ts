import { NextResponse } from "next/server";
import { z } from "zod";
import { sameOrigin } from "@/lib/originCheck";
import { rateLimit } from "@/lib/rateLimit";
import { getEntitlements } from "@/services/subscription";
import { isAdmin } from "@/services/calls";
import { closeBrokerPosition, brokerAllowed, protectPosition, ORDER_ERR, connAccount } from "@/services/broker";
import { logAction, stepUp } from "@/services/security";

export const runtime = "nodejs";
export const maxDuration = 30;
const ID = /^[0-9a-f-]{36}$/i;
const SYM = z.string().regex(/^[A-Z0-9]{2,20}USDT$/); const PX = z.number().positive().finite().nullable();
const Body = z.discriminatedUnion("action", [
  z.object({ action: z.literal("close"), symbol: SYM, fraction: z.number().gt(0).lte(1), clientId: z.string().regex(/^[a-f0-9]{32}$/), price: PX.optional(), confirmed: z.literal(true) }).strict(),
  z.object({ action: z.literal("tpsl"), symbol: SYM, tp: PX, sl: PX, confirmed: z.literal(true) }).strict(),
  z.object({ action: z.literal("trailing"), symbol: SYM, distance: PX, activation: PX.optional(), confirmed: z.literal(true) }).strict(),
  z.object({ action: z.literal("leverage"), symbol: SYM, leverage: z.number().int().min(1).max(125), confirmed: z.literal(true) }).strict(),
  z.object({ action: z.literal("margin"), symbol: SYM, amount: z.number().finite().refine((v) => v !== 0), confirmed: z.literal(true) }).strict(),
  z.object({ action: z.literal("partial"), symbol: SYM, tp: PX, sl: PX, fraction: z.number().gt(0).lte(1), clientId: z.string().regex(/^[a-f0-9]{32}$/), confirmed: z.literal(true) }).strict(),
]);
/** Posição aberta: fechar (mercado ou limite, reduceOnly), definir TP/SL e trailing stop — sempre após confirmação explícita. */
export async function POST(req: Request, { params }: { params: Promise<{ id: string }> }) {
  if (!sameOrigin(req)) return NextResponse.json({ error: "forbidden" }, { status: 403 });
  const ent = await getEntitlements(); if (!ent) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  const id = (await params).id; if (!(await brokerAllowed(ent.plan, isAdmin, id))) return NextResponse.json({ error: "plan_required" }, { status: 403 });
  const b = Body.safeParse(await req.json().catch(() => null));
  if (!ID.test(id) || !b.success) return NextResponse.json({ error: "invalid" }, { status: 400 });
  if (!rateLimit(`broker:order:${ent.user.id}`, Number(process.env.ORDER_RATE_PER_MIN) || 10, 60_000)) return NextResponse.json({ error: "rate_limited" }, { status: 429 });
  const d = b.data;
  const acct = await connAccount(id);
  if (d.action !== "close") {
    const reduces = d.action === "margin" && d.amount > 0;   // adicionar margem só reduz risco
    if (!reduces) { const gate = await stepUp(ent.user.id, acct ?? "real"); if (gate) return gate; }
    const act = d.action === "tpsl" ? { kind: "tpsl" as const, tp: d.tp, sl: d.sl } : d.action === "trailing" ? { kind: "trailing" as const, dist: d.distance, activation: d.activation ?? null }
      : d.action === "leverage" ? { kind: "leverage" as const, leverage: d.leverage } : d.action === "margin" ? { kind: "margin" as const, amount: d.amount }
      : { kind: "partial" as const, tp: d.tp, sl: d.sl, fraction: d.fraction, clientId: d.clientId };
    const r = await protectPosition(ent.user.id, id, d.symbol, act);
    await logAction(ent.user.id, d.action, { ok: r.ok, account: acct, symbol: d.symbol, detail: d.action === "tpsl" ? `TP ${d.tp ?? "—"} · SL ${d.sl ?? "—"}` : d.action === "trailing" ? `distância ${d.distance ?? "removido"}${d.activation ? ` · ativação ${d.activation}` : ""}`
      : d.action === "leverage" ? `alavancagem ${d.leverage}x` : d.action === "margin" ? `margem ${d.amount > 0 ? "+" : ""}${d.amount} USDT` : `parcial ${Math.round(d.fraction * 100)}% · TP ${d.tp ?? "—"} · SL ${d.sl ?? "—"}` });
    return r.ok ? NextResponse.json({ ok: true }) : NextResponse.json({ error: r.code, message: ORDER_ERR[r.code] ?? r.code }, { status: r.code === "unavailable" ? 503 : 400 });
  }
  const r = await closeBrokerPosition(ent.user.id, id, d.symbol, d.fraction, d.clientId, d.price ?? null);
  await logAction(ent.user.id, "close", { ok: r.ok, account: acct, symbol: d.symbol, detail: `${Math.round(d.fraction * 100)}% ${d.price ? `limite ${d.price}` : "a mercado"}${r.ok ? ` · ${r.data.status}` : ` · ${r.code}`}` });
  return r.ok ? NextResponse.json(r.data, { headers: { "cache-control": "no-store" } }) : NextResponse.json({ error: r.code }, { status: r.code === "unavailable" ? 503 : r.code === "not_found" ? 404 : 400 });
}
