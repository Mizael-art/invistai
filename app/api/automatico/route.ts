import { NextResponse } from "next/server";
import { z } from "zod";
import { sameOrigin } from "@/lib/originCheck";
import { STRATEGY_NAME } from "@/lib/autoPanel";
import { getSupabase } from "@/lib/supabase/server";
import { getSessionUser } from "@/services/session";
import { connAccount } from "@/services/broker";
import { logAction, stepUp } from "@/services/security";

const Body = z.object({ id: z.string().uuid(), strategies: z.array(z.enum(["vip", "bot", "claude", "ia24"])).max(4), capital: z.number().min(5).max(100_000_000).nullable() }).strict();
const KNOWN = ["auto_real_locked", "trade_permission_required", "plan_required", "not_found", "invalid"];
/** Painel Automático: salva quais métodos operam na conta e quanto do saldo usar. O banco confere dono, plano, permissão da chave e a trava da conta real. */
export async function POST(req: Request) {
  if (!sameOrigin(req)) return NextResponse.json({ error: "forbidden" }, { status: 403 });
  const me = await getSessionUser(); if (!me) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  const b = Body.safeParse(await req.json().catch(() => null)); if (!b.success) return NextResponse.json({ error: "invalid" }, { status: 400 });
  const sb = await getSupabase(); if (!sb) return NextResponse.json({ error: "unavailable" }, { status: 503 });
  const d = b.data, list = [...new Set(d.strategies)], acct = await connAccount(d.id); if (!acct) return NextResponse.json({ error: "not_found" }, { status: 404 });
  if (list.length) { const gate = await stepUp(me.id, acct); if (gate) return gate; }          // desligar nunca pede código
  const { error } = await sb.rpc("auto_set", { p_id: d.id, p_strategies: list, p_capital: d.capital });
  if (error) { const code = KNOWN.find((k) => error.message.includes(k)) ?? "unavailable"; return NextResponse.json({ error: code }, { status: code === "unavailable" ? 503 : code === "not_found" ? 404 : 400 }); }
  await logAction(me.id, list.length ? "trading_on" : "trading_off", { account: acct, detail: list.length ? `painel automático · ${list.map((x) => STRATEGY_NAME[x]).join(", ")}${d.capital ? ` · até ${d.capital} USDT` : ""}` : "painel automático" });
  return NextResponse.json({ ok: true });
}
