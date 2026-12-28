import { NextResponse } from "next/server";
import { getSupabase } from "@/lib/supabase/server";
import { getSessionUser } from "@/services/session";

export const runtime = "nodejs";
/** Imagem de uma mensagem do canal. O banco confere se a pessoa pode ler a conversa. */
export async function GET(req: Request) {
  if (!(await getSessionUser())) return new NextResponse(null, { status: 401 }); const id = Number(new URL(req.url).searchParams.get("id")); if (!Number.isSafeInteger(id) || id < 1) return new NextResponse(null, { status: 404 });
  const sb = await getSupabase(), { data } = sb ? await sb.rpc("community_image", { p_id: id }) : { data: null }; if (typeof data !== "string" || !data) return new NextResponse(null, { status: 404 });
  return new NextResponse(new Uint8Array(Buffer.from(data, "base64")), { headers: { "content-type": "image/jpeg", "x-content-type-options": "nosniff", "content-security-policy": "default-src 'none'", "cache-control": "private, max-age=3600" } });
}
