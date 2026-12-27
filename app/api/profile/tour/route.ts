import { NextResponse } from "next/server";
import { z } from "zod";
import { sameOrigin } from "@/lib/originCheck";
import { rateLimit } from "@/lib/rateLimit";
import { getSupabase } from "@/lib/supabase/server";
import { getSessionUser } from "@/services/session";

const Body = z.object({ tour: z.enum(["pulou", "viu"]) }).strict();
/** Guarda que a pessoa já respondeu às boas-vindas, para não perguntar de novo. */
export async function POST(req: Request) {
  if (!sameOrigin(req)) return NextResponse.json({ error: "forbidden" }, { status: 403 });
  const me = await getSessionUser(); if (!me) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  const b = Body.safeParse(await req.json().catch(() => null)); if (!b.success) return NextResponse.json({ error: "invalid" }, { status: 400 });
  if (!rateLimit(`tour:${me.id}`, 10, 60_000)) return NextResponse.json({ error: "rate_limited" }, { status: 429 });
  const sb = await getSupabase(); if (!sb) return NextResponse.json({ error: "unavailable" }, { status: 503 });
  const { error } = await sb.auth.updateUser({ data: { tour: b.data.tour } });
  return error ? NextResponse.json({ error: "unavailable" }, { status: 503 }) : NextResponse.json({ ok: true });
}
