import { NextResponse } from "next/server";
import { publicModels } from "@/lib/ai/llm";
import { CLAUDE_ID, claudeLabel, claudeReady } from "@/lib/ai/claude";
import { claudeCredits } from "@/services/claude";
import { getSessionUser } from "@/services/session";
export const runtime = "nodejs";
/** IAs que o usuário pode escolher (só nome; nunca chave ou endereço). */
export async function GET() {
  if (!(await getSessionUser())) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  const ready = claudeReady(), credits = ready ? await claudeCredits() : null;
  return NextResponse.json({ models: publicModels(), claude: ready && credits ? { id: CLAUDE_ID, label: claudeLabel(), by: "Anthropic", credits } : null }, { headers: { "cache-control": "no-store" } });
}
