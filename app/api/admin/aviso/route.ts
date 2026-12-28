import { NextResponse } from "next/server";
import { z } from "zod";
import { adminCtx, dbError } from "@/lib/adminApi";

const Body = z.object({ to: z.enum(["all", "free", "pro", "max"]), title: z.string().trim().min(3).max(80), message: z.string().trim().min(3).max(400) }).strict();
/** Aviso da equipe no sino dos usuários. */
export async function POST(req: Request) {
  const ctx = await adminCtx(req); if ("res" in ctx) return ctx.res; const b = Body.safeParse(await req.json().catch(() => null)); if (!b.success) return NextResponse.json({ error: "invalid" }, { status: 400 });
  const { data, error } = await ctx.sb.rpc("admin_broadcast", { p_to: b.data.to, p_title: b.data.title, p_message: b.data.message, p_target: null }); if (error) return error.message.includes("too_many") ? NextResponse.json({ error: "too_many" }, { status: 429 }) : dbError(error);
  return NextResponse.json({ ok: true, n: data });
}
