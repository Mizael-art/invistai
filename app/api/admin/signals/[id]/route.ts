import { NextResponse } from "next/server";
import { adminCtx, dbError } from "@/lib/adminApi";

/** Admin: cria um RASCUNHO de Call VIP a partir de um sinal do Achador (autorização e auditoria no banco). */
export async function POST(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const ctx = await adminCtx(req); if ("res" in ctx) return ctx.res;
  const id = (await params).id; if (!/^[0-9a-f-]{36}$/i.test(id)) return NextResponse.json({ error: "invalid" }, { status: 400 });
  const { data, error } = await ctx.sb.rpc("admin_signal_to_call", { p_signal: id });
  if (error) return dbError(error);
  return NextResponse.json({ callId: data });
}
