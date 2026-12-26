import { NextResponse } from "next/server";
import { z } from "zod";
import { sameOrigin } from "@/lib/originCheck";
import { getSupabase } from "@/lib/supabase/server";
import { getSessionUser } from "@/services/session";

const b64u = z.string().regex(/^[A-Za-z0-9_-]+=*$/);
const Sub = z.object({ endpoint: z.string().url().startsWith("https://").max(800), keys: z.object({ p256dh: b64u.min(40).max(200), auth: b64u.min(10).max(100) }) });
/** Inscrição deste aparelho para receber notificações (Web Push). Só chaves públicas do navegador; máximo de 5 aparelhos por conta. */
export async function POST(req: Request) {
  if (!sameOrigin(req)) return NextResponse.json({ error: "forbidden" }, { status: 403 });
  const u = await getSessionUser(); if (!u) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  const p = Sub.safeParse(await req.json().catch(() => null)); if (!p.success) return NextResponse.json({ error: "invalid" }, { status: 400 });
  const sb = await getSupabase(); if (!sb) return NextResponse.json({ error: "unavailable" }, { status: 503 });
  const { data: mine } = await sb.from("push_subscriptions").select("id, endpoint, created_at").eq("user_id", u.id).order("created_at", { ascending: true });
  if (mine?.some((m) => m.endpoint === p.data.endpoint)) return NextResponse.json({ ok: true });
  if ((mine?.length ?? 0) >= 5) await sb.from("push_subscriptions").delete().eq("id", mine![0].id);           // troca o aparelho mais antigo
  const { error } = await sb.from("push_subscriptions").insert({ user_id: u.id, endpoint: p.data.endpoint, p256dh: p.data.keys.p256dh, auth: p.data.keys.auth, user_agent: (req.headers.get("user-agent") ?? "").slice(0, 200) });
  return error ? NextResponse.json({ error: "unavailable" }, { status: 503 }) : NextResponse.json({ ok: true });
}
export async function DELETE(req: Request) {
  if (!sameOrigin(req)) return NextResponse.json({ error: "forbidden" }, { status: 403 });
  const u = await getSessionUser(); if (!u) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  const p = z.object({ endpoint: z.string().max(800) }).safeParse(await req.json().catch(() => null)); if (!p.success) return NextResponse.json({ error: "invalid" }, { status: 400 });
  const sb = await getSupabase(); if (!sb) return NextResponse.json({ error: "unavailable" }, { status: 503 });
  await sb.from("push_subscriptions").delete().eq("user_id", u.id).eq("endpoint", p.data.endpoint);
  return NextResponse.json({ ok: true });
}
