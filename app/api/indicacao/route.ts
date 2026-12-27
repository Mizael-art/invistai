import { NextResponse } from "next/server";
import { z } from "zod";
import { sameOrigin } from "@/lib/originCheck";
import { rateLimit } from "@/lib/rateLimit";
import { getSupabase } from "@/lib/supabase/server";
import { getSessionUser } from "@/services/session";
import { aiCredits } from "@/services/subscription";

const Body = z.discriminatedUnion("do", [z.object({ do: z.literal("apply"), code: z.string().trim().min(4).max(20) }).strict(), z.object({ do: z.literal("reset") }).strict()]);
const KNOWN = ["bad_code", "own_code", "already", "too_late", "no_coins", "full"];
/** Indicação: usar o código de alguém, ou gastar 1 Reset Coin para renovar os créditos. O banco confere tudo. */
export async function POST(req: Request) {
  if (!sameOrigin(req)) return NextResponse.json({ error: "forbidden" }, { status: 403 });
  const me = await getSessionUser(); if (!me) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  const b = Body.safeParse(await req.json().catch(() => null)); if (!b.success) return NextResponse.json({ error: "bad_code" }, { status: 400 });
  if (!rateLimit(`ref:${me.id}`, 8, 600_000)) return NextResponse.json({ error: "rate_limited" }, { status: 429 });
  const sb = await getSupabase(); if (!sb) return NextResponse.json({ error: "unavailable" }, { status: 503 });
  const { error } = b.data.do === "apply" ? await sb.rpc("referral_apply", { p_code: b.data.code }) : await sb.rpc("credits_reset");
  if (error) { const code = KNOWN.find((k) => error.message.includes(k)) ?? "unavailable"; return NextResponse.json({ error: code }, { status: code === "unavailable" ? 503 : 400 }); }
  return NextResponse.json({ ok: true, credits: await aiCredits() }, { headers: { "cache-control": "no-store" } });
}
