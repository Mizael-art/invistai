import { createClient } from "@supabase/supabase-js";
import { getSupabaseEnv } from "@/lib/supabase/env";
import { cryptoProvider, cryptoUniverse } from "@/lib/engine/providers";
import { detectSetup, explainSetup, trackSignal, SETUP_NAMES, type SetupSignal } from "@/lib/engine/setups";
import { bybitSpotBases } from "@/services/market/bybit";
import { sendPush, vapidEnv } from "@/lib/push/send";

/** Achador de calls — uma execução (chamada pelo agendador a cada 5 min):
 *  1) acompanha os sinais ativos (alvo/stop/vencimento) com as velas de 15m desde a última checagem;
 *  2) varre os pares de maior liquidez negociados na Binance E na Bybit atrás de setup com entrada confirmada;
 *  3) grava cada sinal novo (o banco avisa no app quem pediu) e manda notificação no celular para quem ativou.
 *  Tudo pelo servidor com o segredo do banco — sem chave de serviço. */
const UNIVERSE = Number(process.env.FINDER_UNIVERSE) || 60, BATCH = 8, FRESH = { fresh: true };
export interface FinderReport { scanned: number; failed: number; found: number; tracked: number; pushed: number; ms: number; signals: { symbol: string; side: string; setup: string }[]; error?: string }

interface Active { id: string; symbol: string; side: "long" | "short"; stop: number; targets: number[]; targets_hit: number; created_at: string; confirm_at: string; expires_at: string; checked_at: string | null }

export async function runFinder(): Promise<FinderReport> {
  const t0 = Date.now(); const env = getSupabaseEnv(); const secret = process.env.BILLING_DB_SECRET;
  const rep: FinderReport = { scanned: 0, failed: 0, found: 0, tracked: 0, pushed: 0, ms: 0, signals: [] };
  if (!env || !secret) return { ...rep, error: "not_configured" };
  const db = createClient(env.url, env.anonKey, { auth: { persistSession: false, autoRefreshToken: false } });
  const deadline = t0 + 50_000;
  try {
    const st = await db.rpc("finder_state", { secret }); if (st.error) throw new Error("state");
    const active = ((st.data as Active[]) ?? []).map((a) => ({ ...a, stop: Number(a.stop), targets: a.targets.map(Number) }));

    // 1) acompanhamento
    for (const a of active) {
      if (Date.now() > deadline) break;
      try {
        const sym = cryptoProvider.resolve(a.symbol)!; const s15 = await cryptoProvider.candles(sym, "15m", 120, FRESH);
        const since = Math.max(Date.parse(a.confirm_at) - 60_000, Date.parse(a.checked_at ?? a.confirm_at) - 15 * 60_000);   // relê a vela da última checagem (pode ter se estendido)
        const r = trackSignal({ side: a.side, stop: a.stop, targets: a.targets, targetsHit: a.targets_hit, startAt: a.confirm_at, expiresAt: a.expires_at }, s15.candles.filter((c) => c.t >= since));
        await db.rpc("finder_update", { secret, p_id: a.id, p_status: r.status, p_targets_hit: r.targetsHit, p_exit: r.exitPrice, p_last: r.lastPrice });
        rep.tracked++;
      } catch { rep.failed++; }
    }

    // 2) varredura
    const [uni, bases] = await Promise.all([cryptoUniverse(UNIVERSE), bybitSpotBases()]);
    const busy = new Set(active.map((a) => a.symbol));
    const list = uni.filter((u) => u.symbol.endsWith("USDT") && !busy.has(u.symbol) && (!bases || bases.has(u.symbol.slice(0, -4))));
    const found: { sym: string; display: string; s: SetupSignal }[] = [];
    for (let i = 0; i < list.length && Date.now() < deadline; i += BATCH) {
      const res = await Promise.allSettled(list.slice(i, i + BATCH).map(async (u) => {
        const sym = cryptoProvider.resolve(u.symbol)!;
        const [c4, c1, c15] = await Promise.all([cryptoProvider.candles(sym, "4h", 250, FRESH), cryptoProvider.candles(sym, "1h", 250, FRESH), cryptoProvider.candles(sym, "15m", 200, FRESH)]);
        const s = detectSetup({ c4: c4.candles, c1: c1.candles, c15: c15.candles }); if (s) found.push({ sym: u.symbol, display: sym.display, s });
      }));
      res.forEach((r) => { rep.scanned++; if (r.status === "rejected") rep.failed++; });
    }

    // 3) grava e avisa
    const vapid = vapidEnv();
    for (const f of found.sort((a, b) => b.s.quality - a.s.quality)) {
      const ins = await db.rpc("finder_insert", { secret, p: { symbol: f.sym, display: f.display, side: f.s.side, setup: f.s.setup, htf_trend: f.s.htfTrend, counter_trend: f.s.counterTrend,
        entry: f.s.entry, stop: f.s.stop, targets: f.s.targets, rr: f.s.rr, risk_pct: f.s.riskPct, quality: f.s.quality, evidence: f.s.evidence, confirm_at: f.s.confirmAt } });
      const id = ins.data as string | null; if (ins.error || !id) continue;
      rep.found++; rep.signals.push({ symbol: f.sym, side: f.s.side, setup: f.s.setup });
      if (!vapid) continue;
      const tg = await db.rpc("finder_push_targets", { secret, p_quality: f.s.quality });
      const subs = (tg.data as { endpoint: string; p256dh: string; auth: string }[] | null) ?? [];
      const payload = { title: `${f.s.side === "long" ? "🟢 COMPRA" : "🔴 VENDA"} ${f.display} — entrada confirmada`,
        body: `${SETUP_NAMES[f.s.setup]} · Entrada ${f.s.entry} · Stop ${f.s.stop} · Alvo ${f.s.targets[f.s.targets.length - 1]} · R:R ${f.s.rr}`, url: `/achador?s=${id}`, tag: `sig-${id}` };
      const out = await Promise.all(subs.map((s) => sendPush(s, payload, vapid)));
      for (let k = 0; k < subs.length; k++) { if (out[k] === "ok") rep.pushed++; else if (out[k] === "gone") await db.rpc("finder_push_gone", { secret, p_endpoint: subs[k].endpoint }); }
    }
  } catch (e) { rep.error = e instanceof Error ? e.message.slice(0, 60) : "unexpected"; }
  rep.ms = Date.now() - t0;
  await db.rpc("finder_log_run", { secret, p_scanned: rep.scanned, p_failed: rep.failed, p_found: rep.found, p_tracked: rep.tracked, p_ms: rep.ms, p_error: rep.error ?? null });
  return rep;
}

/** Diagnóstico com gráfico real, SEM gravar nada: roda o detector no universo atual e diz, por par, o sinal ou onde parou. */
export async function dryRunFinder(limit = UNIVERSE) {
  const t0 = Date.now();
  const [uni, bases] = await Promise.all([cryptoUniverse(limit), bybitSpotBases()]);
  const list = uni.filter((u) => u.symbol.endsWith("USDT") && (!bases || bases.has(u.symbol.slice(0, -4))));
  const rows: { symbol: string; signal?: SetupSignal; long?: string; short?: string; error?: string }[] = [];
  for (let i = 0; i < list.length && Date.now() - t0 < 50_000; i += BATCH) {
    await Promise.all(list.slice(i, i + BATCH).map(async (u) => {
      try {
        const sym = cryptoProvider.resolve(u.symbol)!;
        const [c4, c1, c15] = await Promise.all([cryptoProvider.candles(sym, "4h", 250, FRESH), cryptoProvider.candles(sym, "1h", 250, FRESH), cryptoProvider.candles(sym, "15m", 200, FRESH)]);
        const r = explainSetup({ c4: c4.candles, c1: c1.candles, c15: c15.candles });
        rows.push(r.signal ? { symbol: u.symbol, signal: r.signal } : { symbol: u.symbol, long: r.long.join(" ; "), short: r.short.join(" ; ") });
      } catch (e) { rows.push({ symbol: u.symbol, error: e instanceof Error ? e.message.slice(0, 60) : "erro" }); }
    }));
  }
  const count = (re: RegExp) => rows.filter((r) => re.test(`${r.long ?? ""} ${r.short ?? ""}`)).length;
  return { universe: uni.length, bybitFilter: !!bases, scanned: rows.length, ms: Date.now() - t0, signals: rows.filter((r) => r.signal).length,
    waitingTrigger: count(/aguardando/), inImpulse: count(/ainda no impulso/), noStructure: count(/sem BOS\/CHOCH recente/), rows };
}
