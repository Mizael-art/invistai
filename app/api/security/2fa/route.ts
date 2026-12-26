import { NextResponse } from "next/server";
import { z } from "zod";
import { sameOrigin } from "@/lib/originCheck";
import { rateLimit } from "@/lib/rateLimit";
import { getSessionUser } from "@/services/session";
import { logAction, setDeviceCookie, tfaCheck, tfaEnabled, tfaSetup } from "@/services/security";
import { cookies, headers } from "next/headers";
import { deviceOk } from "@/lib/security/totp";
import QRCode from "qrcode";

export const runtime = "nodejs";
/** Status da 2FA e se este aparelho já está verificado. */
export async function GET() {
  const u = await getSessionUser(); if (!u) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  const tok = (await cookies()).get("iv_2fa")?.value ?? (await headers()).get("x-tradeon-2fa");
  return NextResponse.json({ enabled: await tfaEnabled(), device: deviceOk(u.id, tok) }, { headers: { "cache-control": "no-store" } });
}
const Body = z.discriminatedUnion("action", [z.object({ action: z.literal("setup") }).strict(), z.object({ action: z.enum(["enable", "verify", "disable"]), code: z.string().regex(/^\d{6}$/) }).strict()]);
const MSG: Record<string, string> = { bad_code: "Código incorreto ou expirado. Confira o relógio do celular e tente o próximo código.", not_setup: "Comece a configuração de novo.", not_enabled: "A verificação em duas etapas não está ligada.", already_enabled: "Já está ligada.", unavailable: "Indisponível agora. Tente de novo." };
export async function POST(req: Request) {
  if (!sameOrigin(req)) return NextResponse.json({ error: "forbidden" }, { status: 403 });
  const u = await getSessionUser(); if (!u) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  const b = Body.safeParse(await req.json().catch(() => null)); if (!b.success) return NextResponse.json({ error: "invalid", message: "Digite os 6 números do app." }, { status: 400 });
  if (!rateLimit(`2fa:${u.id}`, 8, 5 * 60_000)) return NextResponse.json({ error: "rate_limited", message: "Muitas tentativas. Aguarde 5 minutos." }, { status: 429 });
  if (b.data.action === "setup") { const r = await tfaSetup(u.id, u.email ?? "conta"); return "error" in r ? NextResponse.json({ error: r.error, message: MSG[r.error] }, { status: 400 }) : NextResponse.json({ ...r, qr: await QRCode.toString(r.url, { type: "svg", margin: 1, width: 200, color: { dark: "#000000", light: "#ffffff" } }) }, { headers: { "cache-control": "no-store" } }); }
  const r = await tfaCheck(u.id, b.data.code, b.data.action);
  await logAction(u.id, `2fa_${b.data.action}`, { ok: r.ok, detail: r.ok ? null : "código incorreto" });
  if (!r.ok) return NextResponse.json({ error: r.error, message: MSG[r.error] ?? MSG.unavailable }, { status: 400 });
  const res = NextResponse.json({ ok: true, token: r.token });
  if (b.data.action === "disable") { res.cookies.delete("iv_2fa"); return res; }
  return setDeviceCookie(res, r.token);
}
