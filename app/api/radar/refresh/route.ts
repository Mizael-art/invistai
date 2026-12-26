import { NextResponse } from "next/server";
import { z } from "zod";
import { rateLimit } from "@/lib/rateLimit";
import { appBase } from "@/lib/publicUrl";
import { licensePayload, tokenClient } from "@/services/radar";

export const dynamic = "force-dynamic";
const input = z.object({ refresh_token: z.string().min(10).max(4000) });

/** Revalidação periódica do app de desktop: troca o refresh token (rotacionado pelo Supabase) e devolve o plano atual.
 *  Assinatura cancelada/vencida → allowed=false e o app bloqueia. */
export async function POST(req: Request) {
  let body: unknown;
  try { body = await req.json(); } catch { return NextResponse.json({ error: "invalid_json" }, { status: 400 }); }
  const parsed = input.safeParse(body);
  if (!parsed.success) return NextResponse.json({ error: "invalid_input" }, { status: 400 });
  const ip = req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "local";
  if (!rateLimit(`th-refresh:${ip}`, 30, 60_000)) return NextResponse.json({ error: "rate_limited" }, { status: 429 });
  const sb = tokenClient();
  if (!sb) return NextResponse.json({ error: "auth_not_configured" }, { status: 503 });
  try {
    const { data, error } = await sb.auth.refreshSession({ refresh_token: parsed.data.refresh_token });
    if (error || !data.session) {
      const st = (error as { status?: number } | null)?.status ?? 0;
      return [400, 401, 403].includes(st) || !error ? NextResponse.json({ error: "session_expired" }, { status: 401 }) : NextResponse.json({ error: "unavailable" }, { status: 503 });
    }
    return NextResponse.json(await licensePayload(sb, data.session, appBase(req)), { headers: { "Cache-Control": "no-store" } });
  } catch { return NextResponse.json({ error: "unavailable" }, { status: 503 }); }
}
