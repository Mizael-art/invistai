import { NextResponse } from "next/server";
import { checkPhoto } from "@/lib/community";
import { sameOrigin } from "@/lib/originCheck";
import { rateLimit } from "@/lib/rateLimit";
import { getSupabase } from "@/lib/supabase/server";
import { getSessionUser } from "@/services/session";

export const runtime = "nodejs";
/** Foto do perfil da comunidade. `v` muda a cada troca, por isso pode ficar guardada no aparelho. */
export async function GET(req: Request) {
  const me = await getSessionUser(), n = new URL(req.url).searchParams.get("n") ?? ""; if (!me) return new NextResponse(null, { status: 401 }); if (!/^[A-Za-z0-9_.]{3,20}$/.test(n)) return new NextResponse(null, { status: 404 });
  const sb = await getSupabase(), { data } = sb ? await sb.rpc("community_photo", { p_nick: n }) : { data: null }; if (typeof data !== "string") return new NextResponse(null, { status: 404 });
  return new NextResponse(new Uint8Array(Buffer.from(data, "base64")), { headers: { "content-type": "image/jpeg", "x-content-type-options": "nosniff", "content-security-policy": "default-src 'none'", "cache-control": "private, max-age=2592000, immutable" } });
}
async function save(req: Request, b64: string | null) {
  const sb = await getSupabase(), secret = process.env.BILLING_DB_SECRET; if (!sb || !secret) return NextResponse.json({ error: "unavailable" }, { status: 503 });
  const { data, error } = await sb.rpc("community_photo_set", { secret, p_b64: b64 }); return error ? NextResponse.json({ error: error.message.includes("banned") ? "banned" : "unavailable" }, { status: 400 }) : NextResponse.json({ ok: true, v: data });
}
export async function POST(req: Request) {
  if (!sameOrigin(req)) return NextResponse.json({ error: "forbidden" }, { status: 403 }); const me = await getSessionUser(); if (!me) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  if (Number(req.headers.get("content-length") ?? 0) > 90_000) return NextResponse.json({ error: "bad_photo" }, { status: 413 }); if (!rateLimit(`cm:foto:${me.id}`, 6, 3_600_000)) return NextResponse.json({ error: "rate_limited" }, { status: 429 });
  const b = new Uint8Array(await req.arrayBuffer()); return checkPhoto(b) ? save(req, Buffer.from(b).toString("base64")) : NextResponse.json({ error: "bad_photo" }, { status: 400 });
}
export async function DELETE(req: Request) { if (!sameOrigin(req)) return NextResponse.json({ error: "forbidden" }, { status: 403 }); return (await getSessionUser()) ? save(req, null) : NextResponse.json({ error: "unauthorized" }, { status: 401 }); }
