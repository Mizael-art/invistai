import { NextResponse } from "next/server";
import { publicModels } from "@/lib/ai/llm";
import { getSessionUser } from "@/services/session";
export const runtime = "nodejs";
/** IAs que o usuário pode escolher (só nome; nunca chave ou endereço). */
export async function GET() {
  if (!(await getSessionUser())) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  return NextResponse.json({ models: publicModels() }, { headers: { "cache-control": "private, max-age=300" } });
}
