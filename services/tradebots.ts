import { getSupabase } from "@/lib/supabase/server";
import { bybitBot } from "@/lib/broker/bybit";
import { binanceBot } from "@/lib/broker/binance";
import { demoBot } from "@/lib/broker/demo";
import { alwaysIsolated, type BotEx } from "@/lib/broker/bots";
import { IsolatedBlocked, type Creds, type Exchange } from "@/lib/broker/types";
import { creds, decrypt, loadSnapshot } from "@/services/broker";
import { safeNotify } from "@/services/notify";
import { applyFills, emptyLedger, maxDrawdownPct, pushCurve, type Ledger } from "@/lib/tradebots/ledger";
import { tick, validateCombo, validateDca, validateGrid, gridLevels, dcaPlan, type BotRow, type BotType, type ComboParams, type DcaParams, type GridParams } from "@/lib/tradebots/engine";

/** Robôs na conta real: criação validada na corretora, parada, vitrine pública e o ciclo do agendador. */
export const botEx = (ex: Exchange, c: Creds): BotEx => alwaysIsolated(ex === "bybit" ? bybitBot(c) : ex === "demo" ? demoBot(c) : binanceBot(c));
type R<T> = { ok: true; data: T } | { ok: false; code: string; detail?: string };
export const TB_ERR: Record<string, string> = {
  not_found: "Conexão não encontrada.", invalid_key: "A conexão com a corretora está inválida. Reconecte a chave.", trading_disabled: "Ligue o envio de ordens desta conexão em Corretora antes de usar robôs.",
  leverage_too_high: "Alavancagem acima do limite que você definiu para esta conexão.", publish_plan: "Publicar robôs é exclusivo dos planos VIP e MAX.", too_many_bots: "Limite de 10 robôs ativos.",
  symbol_busy: "Já existe um robô seu neste contrato. Na corretora a posição é única por contrato, então só um robô por vez.", invalid: "Parâmetros inválidos.",
  isolated_blocked: "Robôs só operam em margem isolada, e a sua conta está em cruzada com posição ou ordem aberta. Feche ou cancele o que está aberto, ou mude para isolada na corretora, e tente de novo.",
  no_symbol: "Contrato indisponível na corretora.", insufficient: "Saldo disponível insuficiente para este capital.", unavailable: "A corretora ou o banco não responderam agora.", vault_unavailable: "Cofre de credenciais indisponível.",
};
const dbCode = (m: string) => Object.keys(TB_ERR).find((k) => m.includes(k)) ?? "unavailable";

export interface CreateIn { connection_id: string; type: BotType; symbol: string; params: GridParams | DcaParams | ComboParams; investment: number; leverage: number; title?: string; public?: boolean; copied_from?: string | null }
export async function createBot(userId: string, b: CreateIn): Promise<R<{ id: string }>> {
  const cr = await creds(userId, b.connection_id); if (!cr.ok) return cr;
  const { row, c, sb, secret } = cr.data;
  if (row.status !== "active") return { ok: false, code: "invalid_key" };
  if (!row.trading_enabled) return { ok: false, code: "trading_disabled" };
  if (b.leverage > row.max_leverage) return { ok: false, code: "leverage_too_high" };
  const ex = botEx(row.exchange, c); let symbols = [b.symbol];
  try {
    if (b.type === "combo") {
      const p = b.params as ComboParams; const why = validateCombo(p, b.investment, b.leverage); if (why) return { ok: false, code: "invalid", detail: why };
      for (const l of p.legs) { const r = await ex.rules(l.symbol); if (!r) return { ok: false, code: "no_symbol", detail: l.symbol }; if (b.leverage > r.maxLeverage) return { ok: false, code: "leverage_too_high" }; }
      symbols = p.legs.map((l) => l.symbol);
    } else {
      const r = await ex.rules(b.symbol); const mark = await ex.mark(b.symbol); if (!r || !mark) return { ok: false, code: "no_symbol" };
      if (b.leverage > r.maxLeverage) return { ok: false, code: "leverage_too_high" };
      const why = b.type === "grid" ? validateGrid(b.params as GridParams, b.investment, b.leverage, mark, r) : validateDca(b.params as DcaParams, b.investment, b.leverage, mark, r);
      if (why) return { ok: false, code: "invalid", detail: why };
    }
    const snap = await loadSnapshot(userId, b.connection_id);
    if (snap.ok && snap.data.availableUsd != null && b.investment > snap.data.availableUsd) return { ok: false, code: "insufficient" };
    for (const s of symbols) await ex.isolate?.(s, true);   // só confere; quem muda para isolada é a primeira ordem do robô
  } catch (e) { return { ok: false, code: e instanceof IsolatedBlocked ? "isolated_blocked" : "unavailable" }; }
  const { data, error } = await sb.rpc("tb_create", { secret, p: { ...b, symbol: symbols[0], symbols } });
  if (error || !data) return { ok: false, code: dbCode(error?.message ?? "") };
  return { ok: true, data: { id: String(data) } };
}

/* ---------- resumo para a tela (sem dados internos) ---------- */
function summary(b: BotRow, st: Record<string, unknown>) {
  if (b.type === "grid") { const o = (st.orders as unknown[] | undefined) ?? []; return { pairs: st.pairs ?? 0, openOrders: o.length, perGrid: st.qty ?? null, levels: gridLevels(b.params as GridParams).length - 1 }; }
  if (b.type === "dca") return { cycle: st.cycle ?? 0, phase: st.phase ?? "idle", avg: st.lastAvg ?? null, size: st.lastSize ?? 0, stop: st.stop ?? null, safety: (b.params as DcaParams).safetyCount };
  return { legs: (b.params as ComboParams).legs.length };
}

/** Ciclo do agendador: processa os robôs ativos mais antigos primeiro, até ~45 s. */
export async function runBotsTick(budgetMs = 45_000): Promise<{ ok: boolean; processed: number; error?: string }> {
  const sb = await getSupabase(); const secret = process.env.BILLING_DB_SECRET; if (!sb || !secret) return { ok: false, processed: 0, error: "unavailable" };
  const { data, error } = await sb.rpc("tb_load", { secret, p_limit: 60 }); if (error || !Array.isArray(data)) return { ok: false, processed: 0, error: "db_load" };
  const t0 = Date.now(); let n = 0;
  for (const it of data as { bot: BotRow & { user_id: string; stop_reason?: string | null }; conn: { exchange: Exchange; env: "live" | "testnet"; key_enc: string; secret_enc: string; trading_enabled: boolean; status: string } | null }[]) {
    if (Date.now() - t0 > budgetMs) break;
    const b = { ...it.bot, investment: Number(it.bot.investment), realized: Number(it.bot.realized) };
    const op: Record<string, unknown> = { id: b.id };
    if (!it.conn) { Object.assign(op, { status: "stopped", error: "Conexão removida. Confira na corretora se ficaram ordens ou posição deste robô.", stop_reason: "Conexão removida." }); await sb.rpc("tb_save", { secret, ops: [op] }); n++; continue; }
    let c: Creds; try { c = decrypt(b.user_id, it.conn); } catch { await sb.rpc("tb_save", { secret, ops: [{ id: b.id, status: b.status, error: "Cofre de credenciais indisponível." }] }); continue; }
    const events: { kind: string; message: string }[] = [];
    // envio desligado ou chave inválida: encerra o robô (cancelar e fechar só reduz risco)
    if (b.status !== "stopping" && (!it.conn.trading_enabled || it.conn.status !== "active")) { b.status = "stopping"; op.stop_reason = !it.conn.trading_enabled ? "Envio de ordens desligado na conexão." : "Chave da corretora inválida."; events.push({ kind: "stop", message: String(op.stop_reason) }); }
    let out = await tick(b, botEx(it.conn.exchange, c));
    if (out.status === "stopping") { const again = await tick({ ...b, status: "stopping", state: out.state, realized: b.realized + out.realizedDelta }, botEx(it.conn.exchange, c)); again.realizedDelta += out.realizedDelta; again.events = [...out.events, ...again.events]; if (!again.error) out = again; else out = { ...again, status: "stopping" }; }
    // P&L REAL: execuções da corretora com o ID do robô (taxas cobradas incluídas). Sem esse dado (Binance), fica a estimativa.
    const exr = botEx(it.conn.exchange, c);
    if (exr.fills) {
      try {
        const st = out.state as Record<string, unknown>; const L = (st.ledger as Ledger | undefined) ?? emptyLedger(Date.parse(String((it.bot as unknown as { started_at?: string }).started_at ?? new Date().toISOString())) - 60e3);
        const syms = b.type === "combo" ? (b.params as ComboParams).legs.map((l) => l.symbol) : [b.symbol]; let real = 0;
        for (const s of syms) { const f = await exr.fills(s, L.last - 5_000); const r = applyFills(L, s, f, `tb${b.id.replace(/-/g, "").slice(0, 10)}`); real += r.realized - r.fees; }
        st.ledger = L; st.pnl_source = "corretora"; out.realizedDelta = real;
      } catch { (out.state as Record<string, unknown>).pnl_source = "estimado"; }
    } else (out.state as Record<string, unknown>).pnl_source = "estimado";
    { const st = out.state as Record<string, unknown>; const pnl = b.realized + out.realizedDelta + out.unrealized; const curve = pushCurve(st.curve as { t: number; v: number }[] | undefined, pnl);
      st.curve = curve; st.maxdd = maxDrawdownPct(curve, b.investment); }
    Object.assign(op, { status: out.status, state: { ...out.state, summary: { ...summary(b, out.state), pnl_source: (out.state as Record<string, unknown>).pnl_source, maxdd: (out.state as Record<string, unknown>).maxdd } }, realized_delta: out.realizedDelta, unrealized: out.unrealized, error: out.error ?? null, events: [...events, ...out.events] });
    if (out.status === "stopping" && !op.stop_reason) op.stop_reason = out.events.find((e) => ["stop", "tp", "done"].includes(e.kind))?.message ?? null;
    await sb.rpc("tb_save", { secret, ops: [op] }); n++;
    // avisos como na corretora: robô parou, bateu stop/alvo, terminou os ciclos ou deu erro
    const demo = it.conn.exchange === "demo" ? " (demo)" : "";
    for (const e of (op.events as { kind: string; message: string }[]).filter((x) => ["stop", "tp", "done", "stopped"].includes(x.kind)).slice(0, 3))
      await safeNotify(b.user_id, { kind: `bot_${e.kind}`, category: "account", title: `Robô ${b.type === "grid" ? "Grid" : b.type === "dca" ? "DCA" : "Combo"}${demo} · ${b.symbol}`, message: e.message, target: "/robos" });
    if (out.error && out.status === "error") await safeNotify(b.user_id, { kind: "bot_error", category: "account", title: `Robô com erro${demo} · ${b.symbol}`, message: out.error, target: "/robos" });
  }
  return { ok: true, processed: n };
}
export { dcaPlan, gridLevels };
