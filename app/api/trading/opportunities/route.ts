import { NextResponse } from "next/server";
import { z } from "zod";
import { sameOrigin } from "@/lib/originCheck";
import { rateLimit } from "@/lib/rateLimit";
import { getEntitlements } from "@/services/subscription";
import { isAdmin } from "@/services/calls";
import { can } from "@/lib/plans";
import { EngineError } from "@/lib/engine/types";
import { DEFAULT_REQ, findOpportunities, parseRequest, type Request as OppReq } from "@/lib/trading/opportunities";

export const runtime = "nodejs";
export const maxDuration = 60;
const Body = z.object({
  text: z.string().trim().max(500).optional(),
  mode: z.enum(["scalp", "day", "swing", "hold"]).optional(), market: z.enum(["futures", "spot"]).optional(),
  symbols: z.array(z.string().trim().toUpperCase().regex(/^[A-Z0-9]{2,12}$/)).max(10).nullable().optional(),
  riskUsd: z.number().positive().max(100_000).optional(), capitalUsd: z.number().positive().max(100_000_000).nullable().optional(),
  maxLeverage: z.number().int().min(1).max(50).optional(), minRR: z.number().min(1).max(10).nullable().optional(),
}).strict();
/** IA de oportunidades: entende o pedido, varre o mercado e devolve até 3 setups com tamanho de posição. Não envia ordens. PRO/MAX. */
export async function POST(req: Request) {
  if (!sameOrigin(req)) return NextResponse.json({ error: "forbidden" }, { status: 403 });
  const ent = await getEntitlements(); if (!ent) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  if (!can(ent.plan, "calls") && !(await isAdmin())) return NextResponse.json({ error: "plan_required" }, { status: 403 });
  if (!rateLimit(`opp:${ent.user.id}`, 8, 60_000)) return NextResponse.json({ error: "rate_limited" }, { status: 429 });
  const b = Body.safeParse(await req.json().catch(() => null)); if (!b.success) return NextResponse.json({ error: "invalid" }, { status: 400 });
  const { text, ...form } = b.data;
  const base: OppReq = { ...DEFAULT_REQ, ...Object.fromEntries(Object.entries(form).filter(([, v]) => v !== undefined)) } as OppReq;
  const parsed = text ? parseRequest(text, base) : { ...base, understood: [] as string[] };
  const { understood, ...request } = parsed;
  try {
    const r = await findOpportunities(request);
    return NextResponse.json({ ...r, understood }, { headers: { "cache-control": "no-store" } });
  } catch (e) {
    const code = e instanceof EngineError ? e.code : "unavailable";
    return NextResponse.json({ error: code }, { status: code === "rate_limited" ? 429 : 503 });
  }
}
