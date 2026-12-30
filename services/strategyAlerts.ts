import { getSupabase } from "@/lib/supabase/server";
import { klines } from "@/lib/futures/server";
import { ivOf, type Iv } from "@/lib/chart/intervals";
import { cleanStrategy, signals } from "@/lib/chart/strategy";
import { safeNotify } from "@/services/notify";
import type { Candle } from "@/lib/futures/market";
/** Alertas de estratégia com o app fechado. Roda no agendador de 1 minuto; cada tempo gráfico só é olhado logo depois que uma vela fecha. */
interface Row { id: string; user_id: string; name: string; strategy: unknown; symbols: string[]; iv: Iv; repeat: boolean; state: Record<string, number>; created_at: string }
export const ALERT_IVS: Iv[] = ["5", "15", "30", "60", "120", "240", "D", "W"];
const close = (iv: Iv, now: number) => { const { ms } = ivOf(iv), off = iv === "W" ? 3456e5 : 0; return Math.floor((now - off) / ms) * ms + off; };
/** Tempos cuja vela fechou há menos de 4 minutos: dá folga para um ciclo perdido sem repetir aviso (o estado guarda a última vela vista). */
export const due = (now: number) => ALERT_IVS.filter((iv) => now - close(iv, now) < 240_000);
/** Sinal na última vela fechada, se for mais novo que o já avisado. `d` só com velas fechadas. */
export function fresh(d: Candle[], raw: unknown, seen: number): { t: number; dir: "long" | "short"; price: number } | null { const s = cleanStrategy(raw), l = d.at(-1); if (!s || !l || l.t <= seen) return null; const x = signals(d, s).filter((q) => q.i === d.length - 1).at(-1); return x ? { t: l.t, dir: x.dir, price: l.c } : null; }
export async function runStrategyAlerts(budgetMs = 12_000, now = Date.now()): Promise<number> {
  const sb = await getSupabase(), secret = process.env.BILLING_DB_SECRET, ivs = due(now); if (!sb || !secret || !ivs.length) return 0; const t0 = Date.now();
  const { data, error } = await sb.rpc("strategy_alerts_load", { secret, p_ivs: ivs }); if (error) return /strategy_alerts_load/.test(error.message) ? 0 : -1; const rows = (data ?? []) as Row[]; if (!rows.length) return 0;
  const need = [...new Set(rows.flatMap((r) => r.symbols.map((s) => `${r.iv}:${s}`)))], got = new Map<string, Candle[]>(), f = (v: number) => v.toLocaleString("pt-BR", { maximumFractionDigits: v >= 100 ? 2 : v >= 1 ? 4 : 8 }); let k = 0, fired = 0;
  await Promise.all(Array.from({ length: 6 }, async () => { while (k < need.length && Date.now() - t0 < budgetMs) { const key = need[k++], [iv, s] = key.split(":") as [Iv, string]; try { got.set(key, (await klines("linear", s, iv, 1000)).filter((x) => x.t + ivOf(iv).ms <= now)); } catch { /* fica para o próximo minuto */ } } }));
  const ops: { id: string; state: Record<string, number>; fired: boolean; text?: string }[] = [], notes: Promise<unknown>[] = [];
  for (const r of rows) { const state = { ...r.state }, hits: string[] = []; let first: { s: string; t: number } | null = null, moved = false; for (const s of r.symbols) { const d = got.get(`${r.iv}:${s}`), l = d?.at(-1); if (!d || !l || (state[s] ?? 0) >= l.t) continue; moved = true; const x = fresh(d, r.strategy, state[s] ?? 0); state[s] = l.t; if (x && x.t + ivOf(r.iv).ms > new Date(r.created_at).getTime()) { hits.push(`${s.replace("USDT", "")} ${x.dir === "long" ? "compra" : "venda"} a ${f(x.price)}`); first ??= { s, t: x.t }; } }
    if (!moved) continue; ops.push({ id: r.id, state, fired: hits.length > 0, ...(hits.length ? { text: hits.join(" · ") } : {}) });
    // um aviso só, mesmo com várias moedas: menos barulho
    if (first) { fired++; notes.push(safeNotify(r.user_id, { kind: "strategy_alert", category: "market", title: `${r.name} no ${ivOf(r.iv).label}${hits.length > 1 ? ` em ${hits.length} moedas` : ""}`, message: `${hits.slice(0, 6).join(" · ")}${hits.length > 6 ? ` e mais ${hits.length - 6}` : ""}. A condição apareceu na vela que fechou agora. Não é recomendação.`, target: `/grafico?s=${first.s}&tf=${r.iv}`, tag: `st-${r.id.slice(0, 8)}` })); } }
  await Promise.all(notes); if (ops.length) await sb.rpc("strategy_alerts_save", { secret, ops }); return fired;
}
