import { NextResponse } from "next/server";
import { z } from "zod";
import { sameOrigin } from "@/lib/originCheck";
import { rateLimit } from "@/lib/rateLimit";
import { getEntitlements } from "@/services/subscription";
import { isAdmin } from "@/services/calls";
import { getSupabase } from "@/lib/supabase/server";
import { createBot, TB_ERR } from "@/services/tradebots";
import { activeAccount, botsAllowed, connAccount } from "@/services/broker";
import { logAction, stepUp } from "@/services/security";

export const runtime = "nodejs";
export const maxDuration = 30;
const SYM = z.string().regex(/^[A-Z0-9]{2,20}USDT$/);
const pos = z.number().finite().positive();
const Grid = z.object({ lower: pos, upper: pos, grids: z.number().int().min(2).max(50), mode: z.enum(["arith", "geo"]), direction: z.enum(["long", "short", "neutral"]), stopLoss: pos, stopLossUpper: pos.nullable().optional(), takeProfit: pos.nullable().optional() }).strict();
const Dca = z.object({ side: z.enum(["long", "short"]), baseUsd: pos, safetyCount: z.number().int().min(0).max(12), stepPct: pos, stepScale: pos, volScale: pos, tpPct: pos, slPct: pos, cycles: z.number().int().min(0).max(1000) }).strict();
const Combo = z.object({ legs: z.array(z.object({ symbol: SYM, side: z.enum(["long", "short"]), weight: pos }).strict()).min(2).max(5), slPct: pos, tpPct: pos.nullable().optional(), rebalancePct: pos }).strict();
const Body = z.discriminatedUnion("type", [
  z.object({ type: z.literal("grid"), params: Grid }), z.object({ type: z.literal("dca"), params: Dca }), z.object({ type: z.literal("combo"), params: Combo }),
].map((s) => s.extend({ connection_id: z.string().uuid(), symbol: SYM, investment: z.number().finite().min(5).max(1_000_000), leverage: z.number().int().min(1).max(125),
  title: z.string().max(60).optional(), public: z.boolean().optional(), copied_from: z.string().uuid().nullable().optional(), confirm: z.literal("ATIVAR") }).strict()) as [never, never, never]);

/** Meus robôs na conta em uso. `others` conta os que seguem rodando em outra conta, para ninguém esquecer deles. */
export async function GET() {
  const ent = await getEntitlements(); if (!ent) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  const sb = await getSupabase(); if (!sb) return NextResponse.json({ error: "unavailable" }, { status: 503 });
  const { data, error } = await sb.rpc("tb_mine"); if (error) return NextResponse.json({ error: "unavailable" }, { status: 503 });
  const uses = new Set((await activeAccount(ent.plan, await isAdmin())).conns.map((c) => c.id)), all = (data ?? []) as { bot: { connection_id: string; status: string } }[], others = all.filter((x) => !uses.has(x.bot.connection_id) && ["starting", "running", "stopping", "error"].includes(x.bot.status)).length;
  return NextResponse.json({ bots: all.filter((x) => uses.has(x.bot.connection_id)), others, plan: ent.plan }, { headers: { "cache-control": "no-store" } });
}
/** Cria (ou copia) um robô na conta real. Exige digitar ATIVAR, conexão com envio ligado e plano com corretora. */
export async function POST(req: Request) {
  if (!sameOrigin(req)) return NextResponse.json({ error: "forbidden" }, { status: 403 });
  const ent = await getEntitlements(); if (!ent) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  const b = Body.safeParse(await req.json().catch(() => null)); if (!b.success) return NextResponse.json({ error: "invalid", message: "Dados do robô inválidos." }, { status: 400 });
  if (!(await botsAllowed(ent.plan, isAdmin, (b.data as { connection_id: string }).connection_id))) return NextResponse.json({ error: "plan_required", message: "Robôs na conta real são dos planos Pro e Max. Na conta demo, todos podem usar." }, { status: 403 });
  if (!rateLimit(`tb:create:${ent.user.id}`, 6, 60_000)) return NextResponse.json({ error: "rate_limited" }, { status: 429 });
  const { confirm: _c, ...input } = b.data as unknown as Parameters<typeof createBot>[1] & { confirm: string }; void _c;
  const acct = await connAccount(input.connection_id); const gate = await stepUp(ent.user.id, acct ?? "real"); if (gate) return gate;
  const r = await createBot(ent.user.id, input);
  await logAction(ent.user.id, "bot_create", { ok: r.ok, account: acct, symbol: input.symbol, detail: `${input.type} · ${input.investment} USDT · ${input.leverage}x${r.ok ? "" : ` · ${r.code}`}` });
  return r.ok ? NextResponse.json(r.data, { status: 201 }) : NextResponse.json({ error: r.code, message: r.detail ?? TB_ERR[r.code] ?? TB_ERR.unavailable }, { status: r.code === "unavailable" ? 503 : r.code === "not_found" ? 404 : 400 });
}
