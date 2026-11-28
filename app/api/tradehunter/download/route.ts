import { NextResponse } from "next/server";
import { gate } from "@/services/subscription";
import { getSupabase } from "@/lib/supabase/server";
import { rateLimit } from "@/lib/rateLimit";
import { publicUrl } from "@/lib/publicUrl";
import { fileName, latestRelease } from "@/services/tradehunter";

export const dynamic = "force-dynamic";

/** Download do instalador (assinantes PRO/MAX). Gera uma URL assinada de 2 minutos no bucket PRIVADO "apps";
 *  o próprio Storage recusa quem não for PRO/MAX (política RLS), além do gate() aqui. */
export async function GET(req: Request) {
  const g = await gate("tradehunter");
  if (!g.ok) return g.res.status === 401 ? NextResponse.redirect(publicUrl(req, "/login?next=%2Fvip%2Ftradehunter"), 303) : g.res;
  if (!rateLimit(`th-dl:${g.ent.user.id}`, 10, 60 * 60_000)) return NextResponse.json({ error: "rate_limited" }, { status: 429 });
  const sb = await getSupabase(); if (!sb) return NextResponse.json({ error: "unavailable" }, { status: 503 });
  const rel = await latestRelease(sb);
  if (!rel) return NextResponse.json({ error: "no_release" }, { status: 404 });
  const { data, error } = await sb.storage.from("apps").createSignedUrl(rel.storage_path, 120, { download: fileName(rel) });
  if (error || !data?.signedUrl) return NextResponse.json({ error: "unavailable" }, { status: 503 });
  await sb.from("app_downloads").insert({ release_id: rel.id });     // estatística; falha aqui não bloqueia o download
  return NextResponse.redirect(data.signedUrl, 303);
}
