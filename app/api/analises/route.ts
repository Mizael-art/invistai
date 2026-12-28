import { NextResponse } from "next/server";
import { rateLimit } from "@/lib/rateLimit";
import { reanalisa } from "@/services/analises";

export const runtime = "nodejs"; export const maxDuration = 60;
/** Chamada só pelo banco, com um código de uso único que vale 10 minutos. */
export async function POST(req: Request) {
  const k = req.headers.get("x-codigo") ?? ""; if (!/^[0-9a-f]{64}$/.test(k)) return NextResponse.json({ error: "forbidden" }, { status: 403 }); if (!rateLimit("analises", 30, 60_000)) return NextResponse.json({ error: "rate_limited" }, { status: 429 });
  const r = await reanalisa(k); return NextResponse.json({ estado: r.estado }, { status: r.status, headers: { "cache-control": "no-store" } });
}
