import { NextResponse } from "next/server";
import { timingSafeEqual } from "node:crypto";
import { history } from "@/lib/bot/history";
import { isInterval, SYMBOL_RE } from "@/lib/futures/market";
export const runtime = "nodejs";
export const maxDuration = 60;
const ok = (s: string | null) => { const k = process.env.BOT_SECRET; if (!k || !s || s.length !== k.length) return false; return timingSafeEqual(Buffer.from(s), Buffer.from(k)); };
/** Histórico para pesquisa/backtest (uso interno, protegido por segredo). Formato compacto: [t,o,h,l,c,v]. */
export async function GET(req: Request) {
  const q = new URL(req.url).searchParams; if (!ok(q.get("k"))) return NextResponse.json({ error: "forbidden" }, { status: 403 });
  const s = q.get("symbol") ?? "", i = q.get("interval") ?? "60", n = Math.min(30000, Math.max(100, Number(q.get("bars") ?? 5000) || 5000));
  if (!SYMBOL_RE.test(s) || !isInterval(i)) return NextResponse.json({ error: "invalid" }, { status: 400 });
  try { const c = await history(s, i, n); return NextResponse.json({ symbol: s, interval: i, rows: c.map((x) => [x.t, x.o, x.h, x.l, x.c, x.v]) }, { headers: { "cache-control": "no-store" } }); }
  catch (e) { return NextResponse.json({ error: "unavailable", detail: String((e as Error).message).slice(0, 60) }, { status: 502 }); }
}
