import { NextResponse } from "next/server";
import { timingSafeEqual } from "node:crypto";
import { dryRunFinder } from "@/services/finder";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

/** Diagnóstico do Achador com gráfico real (protegido por HEALTH_TOKEN). Não grava sinais nem avisa ninguém. */
export async function GET(req: Request) {
  const expected = process.env.HEALTH_TOKEN; const u = new URL(req.url); const got = u.searchParams.get("token") ?? "";
  if (!expected || expected.length < 16) return NextResponse.json({ error: "not_found" }, { status: 404 });
  const a = Buffer.from(got), b = Buffer.from(expected); if (a.length !== b.length || !timingSafeEqual(a, b)) return NextResponse.json({ error: "not_found" }, { status: 404 });
  const n = Math.min(Math.max(Number(u.searchParams.get("n")) || 60, 5), 80);
  return NextResponse.json(await dryRunFinder(n), { headers: { "cache-control": "no-store" } });
}
