import { NextResponse } from "next/server";
import { z } from "zod";
import { sameOrigin } from "@/lib/originCheck";
import { rateLimit } from "@/lib/rateLimit";
import { getSupabase } from "@/lib/supabase/server";
import { getSessionUser } from "@/services/session";
import { DOC_KINDS, isDocKind } from "@/lib/lab/docs";
export const runtime = "nodejs";
/** Documentos do app de PC (estratégias, scripts, áreas de trabalho, diário). Cada pessoa só alcança os seus, por regra do banco. */
export async function GET() {
  const u = await getSessionUser(); if (!u) return NextResponse.json({ error: "unauthorized" }, { status: 401 }); const sb = await getSupabase(); if (!sb) return NextResponse.json({ error: "unavailable" }, { status: 503 });
  const { data, error } = await sb.from("pc_docs").select("id,kind,data,at").eq("user_id", u.id).order("at", { ascending: false }).limit(4000);
  return error ? NextResponse.json({ error: "unavailable" }, { status: 503 }) : NextResponse.json({ docs: (data ?? []).map((d) => ({ ...d, at: Number(d.at) })) }, { headers: { "cache-control": "no-store" } });
}
const Item = z.object({ id: z.string().min(1).max(60).regex(/^[\w-]+$/), kind: z.string().refine(isDocKind), data: z.unknown(), at: z.number().int().positive(), del: z.boolean().optional() });
export async function PUT(req: Request) {
  if (!sameOrigin(req)) return NextResponse.json({ error: "forbidden" }, { status: 403 }); const u = await getSessionUser(); if (!u) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  if (!rateLimit(`docs:${u.id}`, 60, 60_000)) return NextResponse.json({ error: "rate_limited" }, { status: 429 }); const raw = await req.text(); if (raw.length > 1_500_000) return NextResponse.json({ error: "too_big" }, { status: 413 });
  let j: unknown; try { j = JSON.parse(raw); } catch { j = null; } const b = z.object({ docs: z.array(Item).min(1).max(50) }).strict().safeParse(j); if (!b.success || b.data.docs.some((d) => !d.del && JSON.stringify(d.data ?? null).length > 200_000)) return NextResponse.json({ error: "invalid" }, { status: 400 });
  const sb = await getSupabase(); if (!sb) return NextResponse.json({ error: "unavailable" }, { status: 503 }); const { error } = await sb.rpc("pc_docs_put", { p_docs: b.data.docs.map((d) => ({ id: d.id, kind: d.kind, data: d.data ?? null, at: Math.min(d.at, Date.now() + 60_000), del: !!d.del, max: DOC_KINDS[d.kind as keyof typeof DOC_KINDS] })) });
  return error ? NextResponse.json({ error: error.message.includes("too_many") ? "too_many" : "unavailable" }, { status: error.message.includes("too_many") ? 409 : 503 }) : NextResponse.json({ ok: true });
}
