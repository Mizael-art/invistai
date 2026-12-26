import { NextResponse } from "next/server";
import { z } from "zod";
import { getSupabase } from "@/lib/supabase/server";
import { rateLimit } from "@/lib/rateLimit";
import { sameOrigin } from "@/lib/originCheck";

/** Ações do aluno na TRADEON Academy. Todas as regras (tempo mínimo, correção, requisitos do certificado) ficam no banco. */
const uuid = z.string().uuid();
const Body = z.discriminatedUnion("action", [
  z.object({ action: z.literal("touch"), lesson: uuid, seconds: z.number().int().min(0).max(120), scroll: z.number().int().min(0).max(100) }),
  z.object({ action: z.literal("complete"), lesson: uuid }),
  z.object({ action: z.literal("quiz_start"), scope: z.enum(["lesson", "module", "final"]), ref: uuid.nullable() }),
  z.object({ action: z.literal("quiz_submit"), attempt: uuid, answers: z.record(z.string(), z.string().max(8)) }),
  z.object({ action: z.literal("lab_submit"), id: z.string().regex(/^[a-z0-9-]{3,61}$/), answers: z.record(z.string(), z.unknown()) }),
  z.object({ action: z.literal("certificate"), full_name: z.string().min(5).max(120) }),
]);
const KNOWN = ["not_found", "already_submitted", "expired", "rate_limited", "invalid_answers", "invalid_scope", "not_authenticated"];

export async function POST(req: Request) {
  if (!sameOrigin(req)) return NextResponse.json({ error: "forbidden" }, { status: 403 });
  let raw: unknown; try { raw = await req.json(); } catch { return NextResponse.json({ error: "invalid_json" }, { status: 400 }); }
  const p = Body.safeParse(raw); if (!p.success) return NextResponse.json({ error: "invalid_input" }, { status: 400 });
  if (JSON.stringify(raw).length > 20000) return NextResponse.json({ error: "too_large" }, { status: 413 });
  const sb = await getSupabase(); if (!sb) return NextResponse.json({ error: "unavailable" }, { status: 503 });
  const { data: u } = await sb.auth.getUser(); if (!u.user) return NextResponse.json({ error: "unauthenticated" }, { status: 401 });
  if (!rateLimit(`ac:${u.user.id}`, 240, 60_000)) return NextResponse.json({ error: "rate_limited" }, { status: 429 });
  const b = p.data;
  const call = b.action === "touch" ? sb.rpc("academy_touch_lesson", { p_lesson: b.lesson, p_seconds: b.seconds, p_scroll: b.scroll })
    : b.action === "complete" ? sb.rpc("academy_complete_lesson", { p_lesson: b.lesson })
    : b.action === "quiz_start" ? sb.rpc("academy_quiz_start", { p_scope: b.scope, p_ref: b.ref })
    : b.action === "quiz_submit" ? sb.rpc("academy_quiz_submit", { p_attempt: b.attempt, p_answers: b.answers })
    : b.action === "lab_submit" ? sb.rpc("academy_lab_submit", { p_id: b.id, p_answers: b.answers })
    : sb.rpc("academy_issue_certificate", { p_full_name: b.full_name });
  const { data, error } = await call;
  if (error) {
    const code = KNOWN.find((k) => error.message?.includes(k)) ?? "unavailable";
    if (code === "unavailable") console.error("academy rpc", b.action, error.code);
    return NextResponse.json({ error: code }, { status: code === "not_found" ? 404 : code === "rate_limited" ? 429 : code === "unavailable" ? 503 : 400 });
  }
  return NextResponse.json(data ?? { ok: true });
}
