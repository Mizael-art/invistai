import { NextResponse } from "next/server";
import { z } from "zod";
import { sameOrigin } from "@/lib/originCheck";
import { rateLimit } from "@/lib/rateLimit";
import { botIdea } from "@/services/botIdea";
import { isAdmin } from "@/services/calls";
import { getEntitlements } from "@/services/subscription";

export const runtime = "nodejs";
export const maxDuration = 60;
const Body = z.object({ connection_id: z.string().uuid().optional(), method: z.enum(["dca", "mart", "grid", "combo"]).nullable().optional(), symbol: z.string().regex(/^[A-Z0-9]{2,20}USDT$/).nullable().optional(), side: z.enum(["long", "short"]).nullable().optional() }).strict();
/** A IA monta um robô: moeda, lado, método e configuração (Pro e Max). Só sugere: criar é outra ação, em /api/tradebots. */
export async function POST(req: Request) {
  if (!sameOrigin(req)) return NextResponse.json({ error: "forbidden" }, { status: 403 });
  const ent = await getEntitlements(); if (!ent) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  const b = Body.safeParse(await req.json().catch(() => null)); if (!b.success) return NextResponse.json({ error: "invalid", message: "Confira os valores." }, { status: 400 });
  if (!rateLimit(`tb:idea:${ent.user.id}`, Number(process.env.IDEA_RATE_PER_MIN) || 6, 60_000)) return NextResponse.json({ error: "rate_limited", message: "Muitos pedidos seguidos. Aguarde um minuto." }, { status: 429 });
  const r = await botIdea({ id: ent.user.id, plan: ent.plan, admin: await isAdmin() }, b.data);
  if (r.ok) return NextResponse.json({ ...r.data, credits: r.credits }, { headers: { "cache-control": "no-store" } });
  return NextResponse.json({ error: r.code, message: r.message, credits: r.credits ?? null }, { status: r.code === "plan_required" ? 403 : r.code === "analysis_quota" ? 402 : r.code === "unavailable" ? 503 : 422 });
}
