import { NextResponse } from "next/server";
import { getSessionUser } from "@/services/session";
import { aiCredits } from "@/services/subscription";

/** Créditos da TRADEON AI da conta logada, calculada no banco (não no navegador). */
export async function GET() {
  if (!(await getSessionUser())) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  const credits = await aiCredits(); if (!credits) return NextResponse.json({ error: "unavailable" }, { status: 503 });
  return NextResponse.json({ credits }, { headers: { "cache-control": "no-store" } });
}
