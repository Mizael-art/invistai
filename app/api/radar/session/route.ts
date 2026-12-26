import { NextResponse } from "next/server";
import { loginInput } from "@/schemas/auth";
import { rateLimit } from "@/lib/rateLimit";
import { mapAuthError } from "@/lib/authErrors";
import { appBase } from "@/lib/publicUrl";
import { licensePayload, tokenClient } from "@/services/radar";

export const dynamic = "force-dynamic";

/** Login do app de desktop TRADEON Radar (e-mail + senha da conta TRADEON). Não grava cookies: devolve os tokens
 *  ao app, junto com o plano efetivo calculado no banco. Nunca registra e-mail/senha. */
export async function POST(req: Request) {
  let body: unknown;
  try { body = await req.json(); } catch { return NextResponse.json({ error: "invalid_json" }, { status: 400 }); }
  const parsed = loginInput.safeParse(body);
  if (!parsed.success) return NextResponse.json({ error: "invalid_input" }, { status: 400 });
  const { email, password } = parsed.data;
  const ip = req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "local";
  if (!rateLimit(`th-login-ip:${ip}`, 20, 60_000) || !rateLimit(`th-login:${ip}:${email}`, 6, 60_000)) return NextResponse.json({ error: "rate_limited" }, { status: 429 });
  const sb = tokenClient();
  if (!sb) return NextResponse.json({ error: "auth_not_configured" }, { status: 503 });
  try {
    const { data, error } = await sb.auth.signInWithPassword({ email, password });
    if (error || !data.session) { const m = mapAuthError(error); return NextResponse.json({ error: m.kind }, { status: m.status }); }
    return NextResponse.json(await licensePayload(sb, data.session, appBase(req)), { headers: { "Cache-Control": "no-store" } });
  } catch { return NextResponse.json({ error: "unavailable" }, { status: 503 }); }
}
