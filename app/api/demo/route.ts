import { randomUUID } from "node:crypto";
import { NextResponse } from "next/server";
import { z } from "zod";
import { sameOrigin } from "@/lib/originCheck";
import { rateLimit } from "@/lib/rateLimit";
import { getSupabase } from "@/lib/supabase/server";
import { getEntitlements } from "@/services/subscription";
import { seal, vaultReady } from "@/lib/broker/vault";
import { newState } from "@/lib/demo/engine";
import { DEMO_MAX } from "@/lib/plans";
import { aad, listConnections } from "@/services/broker";
import { logAction } from "@/services/security";

export const runtime = "nodejs";
const Body = z.object({ balance: z.number().finite().min(10).max(10_000_000), id: z.string().uuid().optional(), create: z.boolean().optional(), label: z.string().trim().max(24).optional() }).strict();
/** Conta demo com o saldo escolhido (todos os planos). Sem `create`, liga ou REINICIA a conta `id` (ou a primeira): zera posições, ordens e histórico e para os robôs dela.
 *  Com `create`, abre mais uma, até o limite do plano (Free 1, Pro 3, Max 5), conferido no banco. */
export async function POST(req: Request) {
  if (!sameOrigin(req)) return NextResponse.json({ error: "forbidden" }, { status: 403 });
  const ent = await getEntitlements(); if (!ent) return NextResponse.json({ error: "unauthorized" }, { status: 401 }); const u = ent.user;
  const b = Body.safeParse(await req.json().catch(() => null)); if (!b.success) return NextResponse.json({ error: "invalid", message: "Saldo entre 10 e 10.000.000 USDT." }, { status: 400 });
  if (!rateLimit(`demo:${u.id}`, 10, 60_000)) return NextResponse.json({ error: "rate_limited" }, { status: 429 });
  const sb = await getSupabase(); const secret = process.env.BILLING_DB_SECRET; if (!sb || !secret || !vaultReady()) return NextResponse.json({ error: "unavailable" }, { status: 503 });
  const k = aad(u.id, "demo"), state = newState(Math.round(b.data.balance * 100) / 100), demos = ((await listConnections()) ?? []).filter((c) => c.exchange === "demo"), pick = b.data.id ? demos.find((c) => c.id === b.data.id) : demos.find((c) => c.key_hint === "DEMO"); let id: string | null = null, code = "";
  if (b.data.id && !pick) return NextResponse.json({ error: "not_found", message: "Conta demo não encontrada." }, { status: 404 });
  if (b.data.create && demos.length) { const nid = randomUUID(), r = await sb.rpc("demo_add", { secret, p_id: nid, p_label: b.data.label ?? "", p_key_enc: seal(nid, k), p_secret_enc: seal("demo", k), p_state: state }); id = (r.data as string | null) ?? null; code = r.error?.message ?? ""; }
  else if (pick && pick.key_hint !== "DEMO") { const r = await sb.rpc("demo_extra_reset", { secret, p_id: pick.id, p_state: state }); id = r.data === true ? pick.id : null; code = r.error?.message ?? ""; }
  else { const r = await sb.rpc("demo_enable", { secret, p_key_enc: seal(u.id, k), p_secret_enc: seal("demo", k), p_state: state }); id = (r.data as string | null) ?? null; code = r.error?.message ?? ""; }
  if (code.includes("demo_limit")) return NextResponse.json({ error: "demo_limit", message: ent.plan === "max" ? `O limite é de ${DEMO_MAX.max} contas demo.` : `O plano ${ent.plan === "pro" ? "Pro" : "Free"} permite ${DEMO_MAX[ent.plan]} ${DEMO_MAX[ent.plan] === 1 ? "conta demo. O Pro permite 3 e o Max, 5." : "contas demo. O Max permite 5."}` }, { status: 403 });
  if (!id) return NextResponse.json({ error: "unavailable", message: "Não foi possível criar a conta demo agora." }, { status: 503 });
  await logAction(u.id, "demo_reset", { account: "demo", detail: `${b.data.create && demos.length ? "nova conta, " : ""}saldo ${b.data.balance} USDT` });
  const res = NextResponse.json({ id }, { status: 201 });
  for (const [n, v] of [["iv_acct", "demo"], ["iv_demo", id]]) res.cookies.set(n, v, { path: "/", maxAge: 31536000, sameSite: "lax" });
  return res;
}
