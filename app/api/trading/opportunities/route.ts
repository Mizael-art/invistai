import { NextResponse } from "next/server";
import { recordCalls } from "@/services/aicalls";
import { z } from "zod";
import { sameOrigin } from "@/lib/originCheck";
import { rateLimit } from "@/lib/rateLimit";
import { aiCredits, getEntitlements, spendCredits } from "@/services/subscription";
import { isAdmin } from "@/services/calls";
import { can, COST } from "@/lib/plans";
import { EngineError } from "@/lib/engine/types";
import { DEFAULT_REQ, MODE_LEVERAGE, findOpportunities, parseRequest, type Request as OppReq } from "@/lib/trading/opportunities";
import { activeAccount, loadSnapshot } from "@/services/broker";

export const runtime = "nodejs";
export const maxDuration = 60;
const Body = z.object({
  text: z.string().trim().max(500).optional(),
  mode: z.enum(["scalp", "day", "swing", "hold"]).optional(), market: z.enum(["futures", "spot"]).optional(), allowFallback: z.boolean().optional(),
  symbols: z.array(z.string().trim().toUpperCase().regex(/^[A-Z0-9]{2,12}$/)).max(10).nullable().optional(),
  riskUsd: z.number().positive().max(100_000).optional(), capitalUsd: z.number().positive().max(100_000_000).nullable().optional(),
  maxLeverage: z.number().int().min(1).max(50).optional(), minRR: z.number().min(1).max(10).nullable().optional(),
}).strict();
/** IA de oportunidades: entende o pedido, varre o mercado e devolve até 3 setups com tamanho de posição. Não envia ordens. PRO/MAX. */
export async function POST(req: Request) {
  if (!sameOrigin(req)) return NextResponse.json({ error: "forbidden" }, { status: 403 });
  const ent = await getEntitlements(); if (!ent) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  const admin = await isAdmin(); if (!can(ent.plan, "finder") && !admin) return NextResponse.json({ error: "plan_required" }, { status: 403 });
  if (!rateLimit(`opp:${ent.user.id}`, Number(process.env.OPP_RATE_PER_MIN) || 8, 60_000)) return NextResponse.json({ error: "rate_limited" }, { status: 429 });
  const b = Body.safeParse(await req.json().catch(() => null)); if (!b.success) return NextResponse.json({ error: "invalid" }, { status: 400 });
  if (!admin) { const c = await aiCredits(); if (!c) return NextResponse.json({ error: "unavailable" }, { status: 503 }); if (c.left < COST.analysis) return NextResponse.json({ error: "analysis_quota", credits: c }, { status: 402 }); }
  const { text, ...form } = b.data;
  const base: OppReq = { ...DEFAULT_REQ, ...Object.fromEntries(Object.entries(form).filter(([, v]) => v !== undefined)) } as OppReq;
  const parsed = text ? parseRequest(text, base) : { ...base, understood: [] as string[] };
  const { understood, ...request } = parsed;
  // O usuário escolhe só o estilo: risco por trade e alavancagem são definidos aqui, dentro dos limites da corretora dele.
  const conn = (await activeAccount(ent.plan, await isAdmin())).conns.find((c) => c.status === "active" && c.trading_enabled) ?? null;
  const riscoDito = form.riskUsd !== undefined || /\d+(?:[.,]\d+)?\s*(?:usdt|usd|d[oó]lares|\$)/i.test(text ?? "");
  if (!riscoDito) request.riskUsd = conn ? Math.max(1, Math.floor(Number(conn.max_order_risk_usd) * 0.95 * 100) / 100) : 10;
  if (form.maxLeverage === undefined && !/\d+\s*x\b/i.test(text ?? "")) request.maxLeverage = Math.min(MODE_LEVERAGE[request.mode], conn?.max_leverage ?? 50);
  request.market = "futures"; request.allowFallback ??= true;   // pediu um trade, recebe um: sem setup aprovado, vem o melhor disponível, marcado
  if (request.mode === "hold") request.maxLeverage = 1;
  // Com corretora conectada, o saldo disponível vira o capital: a IA escolhe a menor alavancagem que cabe nele.
  if (conn && form.capitalUsd === undefined && !request.capitalUsd) { const snap = await loadSnapshot(ent.user.id, conn.id).catch(() => null); if (snap?.ok && snap.data.availableUsd && snap.data.availableUsd > 0) request.capitalUsd = snap.data.availableUsd; }
  // Risco automático: até 2% do saldo livre. O limite da corretora é teto, não sugestão (na demo ele é de US$ 1.000).
  if (conn && !riscoDito && request.capitalUsd) request.riskUsd = Math.max(1, Math.min(request.riskUsd, Math.floor(request.capitalUsd * 0.02 * 100) / 100));
  try {
    const r = await findOpportunities(request);
    const t = admin ? null : await spendCredits("analysis"); if (t && !t.ok) return NextResponse.json({ error: t.credits ? "analysis_quota" : "unavailable", credits: t.credits }, { status: t.credits ? 402 : 503 });
    await recordCalls(r.opportunities).catch(() => undefined);
    return NextResponse.json({ ...r, understood, credits: t?.credits ?? null }, { headers: { "cache-control": "no-store" } });
  } catch (e) {
    const code = e instanceof EngineError ? e.code : "unavailable";
    return NextResponse.json({ error: code }, { status: code === "rate_limited" ? 429 : 503 });
  }
}
