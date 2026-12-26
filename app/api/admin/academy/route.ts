import { NextResponse } from "next/server";
import { z } from "zod";
import { adminCtx } from "@/lib/adminApi";
import seed from "@/lib/academy/seed-data.json";

/** Painel administrativo da Academy. A autorização real é feita pelas funções admin_academy_* (exigem administrador). */
const obj = z.record(z.string(), z.unknown());
const Body = z.discriminatedUnion("action", [
  z.object({ action: z.literal("save_module"), data: obj }),
  z.object({ action: z.literal("save_lesson"), data: obj, publish: z.boolean() }),
  z.object({ action: z.literal("discard_draft"), lesson: z.string().uuid() }),
  z.object({ action: z.literal("set_status"), kind: z.enum(["module", "lesson", "question", "resource", "lab"]), id: z.string().min(3).max(80), status: z.enum(["draft", "published", "archived"]) }),
  z.object({ action: z.literal("reorder"), kind: z.enum(["module", "lesson", "resource"]), ids: z.array(z.string().uuid()).max(200) }),
  z.object({ action: z.literal("save_question"), data: obj }),
  z.object({ action: z.literal("save_resource"), data: obj }),
  z.object({ action: z.literal("revoke_certificate"), code: z.string().max(20), reason: z.string().min(5).max(500) }),
  z.object({ action: z.literal("issue_certificate"), user: z.string().uuid(), full_name: z.string().min(5).max(120), hours: z.number().positive().max(999) }),
  z.object({ action: z.literal("import_default") }),
  z.object({ action: z.literal("get_lesson"), id: z.string().uuid() }),
  z.object({ action: z.literal("get_module"), id: z.string().uuid() }),
  z.object({ action: z.literal("students"), search: z.string().max(80).nullable(), offset: z.number().int().min(0).default(0) }),
]);

export async function POST(req: Request) {
  const c = await adminCtx(req); if ("res" in c) return c.res;
  let raw: unknown; try { raw = await req.json(); } catch { return NextResponse.json({ error: "invalid_json" }, { status: 400 }); }
  if (JSON.stringify(raw).length > 200_000) return NextResponse.json({ error: "too_large" }, { status: 413 });
  const p = Body.safeParse(raw); if (!p.success) return NextResponse.json({ error: "invalid_input", issues: p.error.issues.slice(0, 3).map((i) => i.path.join(".")) }, { status: 400 });
  const b = p.data; const sb = c.sb;
  if (b.action === "import_default") {
    const r = await sb.rpc("admin_academy_import", { p: seed });
    if (r.error) { const code = r.error.message?.includes("admin_required") ? "admin_required" : "unavailable"; if (code === "unavailable") console.error("academy import", r.error.code, r.error.message?.slice(0, 200)); return NextResponse.json({ error: code }, { status: code === "admin_required" ? 403 : 503 }); }
    return NextResponse.json({ ok: true, data: r.data });
  }
  if (b.action === "get_lesson" || b.action === "get_module") {
    const ok = await sb.rpc("am_admin"); if (ok.data !== true) return NextResponse.json({ error: "admin_required" }, { status: 403 });
    const col = b.action === "get_lesson" ? "lesson_id" : "module_id";
    const [row, draft, qs, rs] = await Promise.all([
      b.action === "get_lesson" ? sb.from("academy_lessons").select("*").eq("id", b.id).maybeSingle() : sb.from("academy_modules").select("*").eq("id", b.id).maybeSingle(),
      b.action === "get_lesson" ? sb.from("academy_lesson_drafts").select("data,updated_at").eq("lesson_id", b.id).maybeSingle() : Promise.resolve({ data: null }),
      sb.from("academy_questions").select("*").eq(col, b.id).order("created_at"),
      sb.from("academy_resources").select("*").eq(col, b.id).order("position"),
    ]);
    if (!row.data) return NextResponse.json({ error: "not_found" }, { status: 404 });
    return NextResponse.json({ ok: true, data: { row: row.data, draft: draft.data, questions: qs.data ?? [], resources: rs.data ?? [] } });
  }
  const r = b.action === "save_module" ? await sb.rpc("admin_academy_save_module", { p: b.data })
    : b.action === "save_lesson" ? await sb.rpc("admin_academy_save_lesson", { p: b.data, p_publish: b.publish })
    : b.action === "discard_draft" ? await sb.rpc("admin_academy_discard_draft", { p_lesson: b.lesson })
    : b.action === "set_status" ? await sb.rpc("admin_academy_set_status", { p_kind: b.kind, p_id: b.id, p_status: b.status })
    : b.action === "reorder" ? await sb.rpc("admin_academy_reorder", { p_kind: b.kind, p_ids: b.ids })
    : b.action === "save_question" ? await sb.rpc("admin_academy_save_question", { p: b.data })
    : b.action === "save_resource" ? await sb.rpc("admin_academy_save_resource", { p: b.data })
    : b.action === "revoke_certificate" ? await sb.rpc("admin_academy_revoke_certificate", { p_code: b.code, p_reason: b.reason })
    : b.action === "issue_certificate" ? await sb.rpc("admin_academy_issue_certificate", { p_user: b.user, p_full_name: b.full_name, p_hours: b.hours })
    : await sb.rpc("admin_academy_students", { p_search: b.search || null, p_limit: 50, p_offset: b.offset });
  if (r.error) {
    const m = r.error.message ?? ""; const known = ["admin_required", "not_found", "reason_required", "already_certified", "invalid_input", "invalid_status", "invalid_kind"].find((k) => m.includes(k));
    const code = known ?? (r.error.code === "23514" || r.error.code === "23505" || r.error.code === "22P02" || r.error.code === "23502" ? "invalid_data" : "unavailable");
    if (code === "unavailable") console.error("admin academy", b.action, r.error.code);
    return NextResponse.json({ error: code, detail: code === "invalid_data" ? m.slice(0, 160) : undefined }, { status: code === "admin_required" ? 403 : code === "not_found" ? 404 : code === "unavailable" ? 503 : 400 });
  }
  return NextResponse.json({ ok: true, data: r.data ?? null });
}
