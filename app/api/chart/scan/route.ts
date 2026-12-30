import { NextResponse } from "next/server";
import { z } from "zod";
import { sameOrigin } from "@/lib/originCheck";
import { rateLimit } from "@/lib/rateLimit";
import { fetchKlines, SYMBOL_RE, type Candle } from "@/lib/futures/market";
import { PUBLIC_BASE } from "@/lib/futures/server";
import { isIv, ivOf, SCAN_IVS } from "@/lib/chart/intervals";
import { cleanStrategy, HIGHER, lastSignal, resample, trendOk } from "@/lib/chart/strategy";
import { regimeAt } from "@/lib/lab/regime";

export const runtime = "nodejs";
export const maxDuration = 30;
const Body = z.object({ strategy: z.unknown().optional(), strategies: z.array(z.unknown()).min(1).max(120).optional(), htf: z.boolean().optional(), interval: z.string().max(4), max: z.number().int().min(0).max(50), symbols: z.array(z.string().regex(SYMBOL_RE)).min(1).max(25) }).strict();
/** Velas fechadas guardadas por pouco tempo: várias pessoas procurando no mesmo tempo gráfico não repetem a consulta à corretora. */
const kept = new Map<string, { at: number; v: Candle[] }>(); const TTL = 45_000, KEEP = 1200;
async function closed(symbol: string, iv: string, ms: number): Promise<Candle[]> {
  const key = `${iv}:${symbol}`, c = kept.get(key); if (c && Date.now() - c.at < TTL) return c.v;
  const get = () => fetchKlines(PUBLIC_BASE(), "linear", symbol, iv, 600, undefined, { cache: "no-store" });
  // uma nova tentativa: com muitos pedidos juntos a corretora às vezes recusa um ou outro
  const v = (await get().catch(async () => { await new Promise((r) => setTimeout(r, 350 + Math.random() * 400)); return get(); })).filter((x) => x.t + ms <= Date.now());
  kept.delete(key); kept.set(key, { at: Date.now(), v }); for (const k of kept.keys()) { if (kept.size <= KEEP) break; kept.delete(k); } return v;
}
/** Procura uma ou várias estratégias em até 25 contratos, com a opção de exigir tendência a favor no tempo maior. Só dados públicos; nada é guardado e nenhuma ordem é enviada. */
export async function POST(req: Request) {
  if (!sameOrigin(req)) return NextResponse.json({ error: "forbidden" }, { status: 403 });
  const ip = (req.headers.get("x-forwarded-for") || "").split(",")[0].trim() || "local"; if (!rateLimit(`scan:${ip}`, 90, 60_000)) return NextResponse.json({ error: "rate_limited" }, { status: 429 });
  const b = Body.safeParse(await req.json().catch(() => null)), list = b.success ? (b.data.strategies ?? [b.data.strategy]).flatMap((x) => cleanStrategy(x) ?? []).filter((x) => x.rules.length || x.short?.length) : [];
  if (!b.success || !list.length || !isIv(b.data.interval) || !SCAN_IVS.includes(b.data.interval)) return NextResponse.json({ error: "invalid" }, { status: 400 });
  const { symbols, max, htf } = b.data, interval = b.data.interval, { ms } = ivOf(interval), up = HIGHER[interval], many = !!b.data.strategies, hits: { symbol: string; id: string; dir: string; t: number; ago: number; price: number; last: number }[] = [], info: Record<string, { regime: string | null; last: number }> = {}, queue = [...new Set(symbols)]; let failed = 0;
  await Promise.all(Array.from({ length: 6 }, async () => { for (let x = queue.pop(); x; x = queue.pop()) { try { const d = await closed(x, interval, ms); if (!d.length) continue; let ok: Record<string, boolean> | null = null; if (many) info[x] = { regime: regimeAt(d)?.name ?? null, last: d[d.length - 1].c };
    for (const s of list) { const g = lastSignal(d, s, max); if (!g) continue; if (htf && up) { ok ??= await (async () => { const h = SCAN_IVS.includes(up) ? await closed(x, up, ivOf(up).ms) : resample(d, up).slice(0, -1); return { long: trendOk(h, "long"), short: trendOk(h, "short") }; })(); if (!ok[g.dir]) continue; } hits.push({ symbol: x, id: s.id, dir: g.dir, t: d[g.i].t, ago: g.ago, price: d[g.i].c, last: d[d.length - 1].c }); } } catch { failed++; } } }));
  return NextResponse.json({ hits, failed, ...(many ? { info } : {}) }, { headers: { "cache-control": "no-store" } });
}
