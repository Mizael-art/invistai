import { resample, type C } from "./ind";
import { strategyById, type Side } from "./strategies";
import { COSTS } from "./backtest";
import { ACCOUNTS, RISK, limitsOf, marginPctFor, type AccountCfg } from "./config";
import { addTrade, decide, effective, empty, summary, type Validation } from "./validate";

/** Um passo do bot SIMULADO (puro, testável): recebe o estado salvo e os dados de mercado; devolve as mudanças a gravar.
 *  Mesmas regras do backtest: sinal no fechamento da vela do tempo gráfico, entrada logo depois ao preço atual (+slippage),
 *  stop antes do alvo, stop móvel e saídas no fechamento, taxas e funding sempre contra. Nada é enviado a corretora. */
export interface Pos { id: string; account_id: string; strategy_id: string; symbol: string; side: Side; entry: number; qty: number; stop: number; target: number | null; trail_atr: number | null; risk_usd: number; opened_at: string; signal_bar: string; max_until: string | null; last_check: string }
export interface Acc { id: string; equity: number; peak: number; paused: boolean; pause_reason: string | null; start_equity: number }
export interface Loaded { accounts: Acc[]; open: Pos[]; state: Record<string, unknown> }
export interface Market { h1: Record<string, C[]> | null; m5: Record<string, C[]>; price: Record<string, number> }
export interface Ops { accounts: Record<string, unknown>[]; open: Record<string, unknown>[]; update: Record<string, unknown>[]; events: Record<string, unknown>[]; equity: Record<string, unknown>[]; state: { key: string; value: unknown }[] }
const TF_MS: Record<string, number> = { "60": 3600e3, "240": 14400e3, D: 864e5 };
const num = (x: unknown) => Number(x);
const fmt = (v: number) => (v >= 100 ? v.toFixed(2) : v >= 1 ? v.toFixed(4) : v.toPrecision(5));

export function step(now: number, db: Loaded, mk: Market, newId: () => string, cfg: AccountCfg[] = ACCOUNTS): Ops {
  const ops: Ops = { accounts: [], open: [], update: [], events: [], equity: [], state: [] };
  const iso = (t: number) => new Date(t).toISOString();
  const V: Validation = JSON.parse(JSON.stringify(db.state["meta:validation"] ?? {}));
  for (const a of effective(cfg, V)) {
    const lim = limitsOf(a);
    const saved = db.accounts.find((x) => x.id === a.id);
    const acc: Acc = saved ? { ...saved, equity: num(saved.equity), peak: num(saved.peak), start_equity: num(saved.start_equity) } : { id: a.id, equity: a.startEquity, peak: a.startEquity, paused: false, pause_reason: null, start_equity: a.startEquity };
    if (!saved) ops.events.push({ account_id: a.id, kind: "start", message: `Conta simulada criada com ${a.startEquity} USDT.`, data: { strategies: a.strategies } });
    let open = db.open.filter((p) => p.account_id === a.id).map((p) => ({ ...p, entry: num(p.entry), qty: num(p.qty), stop: num(p.stop), target: p.target === null ? null : num(p.target), trail_atr: p.trail_atr === null ? null : num(p.trail_atr), risk_usd: num(p.risk_usd) }));
    const close = (p: Pos, px: number, reason: string, at: number) => {
      const dir = p.side === "long" ? 1 : -1; const hours = (at - Date.parse(p.opened_at)) / 3600e3;
      const fees = p.qty * (p.entry + px) * COSTS.fee, funding = p.qty * p.entry * COSTS.fundingPer8h * Math.max(0, hours) / 8;
      const pnl = p.qty * (px - p.entry) * dir - fees - funding; acc.equity += pnl;
      V[p.strategy_id] = addTrade(V[p.strategy_id] ?? empty(a.id === "principal" ? "principal" : "lab"), pnl / p.risk_usd, iso(at));
      ops.update.push({ id: p.id, status: "closed", closed_at: iso(at), exit: px, pnl: +pnl.toFixed(6), r: +(pnl / p.risk_usd).toFixed(4), fees: +fees.toFixed(6), funding: +funding.toFixed(6), reason, last_check: iso(now) });
      ops.events.push({ account_id: a.id, kind: "close", message: `${p.side === "long" ? "Long" : "Short"} ${p.symbol} fechado (${reason}) a ${fmt(px)}: ${pnl >= 0 ? "+" : ""}${pnl.toFixed(2)} USDT (${(pnl / p.risk_usd).toFixed(2)}R).`, data: { id: p.id, strategy: p.strategy_id } });
      open = open.filter((x) => x.id !== p.id);
    };
    // 1) stop/alvo vela a vela (5m) desde a última checagem
    for (const p of [...open]) {
      const cs = (mk.m5[p.symbol] ?? []).filter((c) => c.t + 300e3 > Date.parse(p.last_check) && c.t >= Date.parse(p.opened_at) - 300e3); const L = p.side === "long"; let done = false;
      for (const c of cs) {
        if (L ? c.l <= p.stop : c.h >= p.stop) { close(p, (L ? Math.min(p.stop, c.o) : Math.max(p.stop, c.o)) * (L ? 1 - COSTS.slip : 1 + COSTS.slip), "stop", Math.min(now, c.t + 300e3)); done = true; break; }
        if (p.target !== null && (L ? c.h >= p.target : c.l <= p.target)) { close(p, p.target, "alvo", Math.min(now, c.t + 300e3)); done = true; break; }
      }
      if (!done) { p.last_check = iso(now); ops.update.push({ id: p.id, last_check: p.last_check }); }
    }
    const markEq = () => acc.equity + open.reduce((s, p) => { const px = mk.price[p.symbol]; return px ? s + p.qty * (px - p.entry) * (p.side === "long" ? 1 : -1) : s; }, 0);
    const guard = () => { const e = markEq(); acc.peak = Math.max(acc.peak, e);
      if (lim.pause && !acc.paused && (acc.peak - e) / acc.peak * 100 >= RISK.maxDrawdownPct) { acc.paused = true; acc.pause_reason = `Queda de ${RISK.maxDrawdownPct}% desde o pico — novas entradas pausadas (posições abertas seguem com stop).`; ops.events.push({ account_id: a.id, kind: "pause", message: acc.pause_reason }); } };
    guard();
    // 2) no fechamento de cada vela do tempo gráfico: saídas, stop móvel e novas entradas
    const evalOk = !!mk.h1;
    if (mk.h1) for (const sc of a.strategies) {
      const st = strategyById(sc.id); if (!st) continue; const tfMs = TF_MS[st.tf];
      for (const sym of Object.keys(mk.h1)) {
        const h1: C[] = mk.h1[sym]; if (!h1 || h1.length < 300) continue;
        const c: C[] = st.tf === "60" ? h1 : resample(h1, 3600e3, tfMs); const i = c.length - 1; if (i < 2) continue;
        const barT = c[i].t, key = `eval:${a.id}:${sc.id}:${sym}`; const prev = num(db.state[key] ?? 0);
        if (barT <= prev) continue; ops.state.push({ key, value: barT });
        const ctx = st.prepare(c, sc.params); if (i < ctx.warmup) continue;
        const px = mk.price[sym] ?? c[i].c; const fresh = now - (barT + tfMs) < 90 * 60e3;
        const p = open.find((x) => x.strategy_id === sc.id && x.symbol === sym);
        if (p) {
          const L = p.side === "long";
          if (ctx.exit?.(i, p.side)) close(p, px * (L ? 1 - COSTS.slip : 1 + COSTS.slip), "saída da estratégia", now);
          else if (p.max_until && now >= Date.parse(p.max_until)) close(p, px * (L ? 1 - COSTS.slip : 1 + COSTS.slip), "tempo máximo", now);
          else if (p.trail_atr && Number.isFinite(ctx.atr[i])) { const ns = L ? Math.max(p.stop, c[i].c - p.trail_atr * ctx.atr[i]) : Math.min(p.stop, c[i].c + p.trail_atr * ctx.atr[i]); if (ns !== p.stop) { p.stop = ns; ops.update.push({ id: p.id, stop: ns }); } }
          continue;
        }
        if (!fresh || acc.paused) continue;
        const s = ctx.signal(i); if (!s) continue;
        if (open.length >= lim.maxOpen) { ops.events.push({ account_id: a.id, kind: "skip", message: `Sinal ${s.side} ${sym} (${st.name}) ignorado: limite de ${lim.maxOpen} posições.` }); continue; }
        const dayKey = `day:${a.id}`; const day = db.state[dayKey] as { d: string; eq: number } | undefined;
        if (lim.pause && day && day.d === iso(now).slice(0, 10) && (day.eq - acc.equity) / day.eq * 100 >= RISK.dailyLossPct) { ops.events.push({ account_id: a.id, kind: "skip", message: `Sinal ${sym} ignorado: perda do dia atingiu ${RISK.dailyLossPct}%.` }); continue; }
        const L = s.side === "long"; const entry = px * (L ? 1 + COSTS.slip : 1 - COSTS.slip); const dist = L ? entry - s.stop : s.stop - entry;
        if (!(dist > 0) || dist / entry < 0.001 || (s.target !== null && (L ? s.target <= entry : s.target >= entry))) { ops.events.push({ account_id: a.id, kind: "skip", message: `Sinal ${sym} descartado: preço já passou do stop/alvo.` }); continue; }
        const risk = acc.equity * lim.riskPct; const margin = acc.equity * marginPctFor(sc.id); const qty = Math.min(risk / dist, (margin * RISK.maxLev) / entry);
        const np: Pos = { id: newId(), account_id: a.id, strategy_id: sc.id, symbol: sym, side: s.side, entry, qty, stop: s.stop, target: s.target, trail_atr: s.trailAtr, risk_usd: qty * dist,
          opened_at: iso(now), signal_bar: iso(barT), max_until: iso(now + s.maxBars * tfMs), last_check: iso(now) };
        open.push(np); ops.open.push({ ...np, why: `${st.name} — sinal no fechamento da vela ${st.tf === "D" ? "diária" : st.tf === "240" ? "de 4h" : "de 1h"} de ${new Date(barT + tfMs).toISOString().slice(0, 16).replace("T", " ")} UTC` });
        ops.events.push({ account_id: a.id, kind: "open", message: `${L ? "Long" : "Short"} ${sym} a ${fmt(entry)} · stop ${fmt(s.stop)}${s.target ? ` · alvo ${fmt(s.target)}` : " · stop móvel"} · margem ${((qty * entry) / RISK.maxLev).toFixed(2)} USDT (${RISK.maxLev}x) · risco ${(qty * dist).toFixed(2)} USDT (${st.name}).`, data: { id: np.id } });
      }
    }
    // 3) patrimônio (realizado + não realizado), proteção por drawdown e perda diária
    guard(); const eqNow = markEq();
    const dayKey = `day:${a.id}`; const d = iso(now).slice(0, 10); const day = db.state[dayKey] as { d: string } | undefined;
    if (!day || day.d !== d) ops.state.push({ key: dayKey, value: { d, eq: eqNow } });
    if (evalOk) ops.equity.push({ account_id: a.id, at: iso(Math.floor(now / 3600e3) * 3600e3), equity: +eqNow.toFixed(4), open_positions: open.length });
    ops.accounts.push({ id: a.id, name: a.name, description: a.description, validated: a.validated, start_equity: acc.start_equity, equity: +acc.equity.toFixed(6), peak: +acc.peak.toFixed(6), paused: acc.paused, pause_reason: acc.pause_reason, config: { strategies: a.strategies, risk: { ...RISK, riskPct: lim.riskPct, maxOpen: lim.maxOpen, pause: lim.pause } } });
  }
  // 4) promoção / rebaixamento automático (regras fixas; vale a partir do próximo ciclo; posições abertas ficam onde estão)
  for (const [id, f] of Object.entries(V)) {
    const next = decide(f); if (!next) continue; const x = summary(f); const name = strategyById(id)?.name ?? id;
    V[id] = { ...f, status: next, changedAt: iso(now) };
    ops.events.push({ account_id: next === "promoted" ? "principal" : "lab_swing", kind: next === "promoted" ? "promote" : "demote", message: next === "promoted"
      ? `${name} PROMOVIDA para a conta principal: ${x.n} trades à frente, fator de lucro ${x.pf.toFixed(2)}, expectativa ${x.expR.toFixed(2)}R (mínimo do intervalo de 90%: ${x.lo90.toFixed(2)}R).`
      : `${name} REBAIXADA para o laboratório: ${x.n} trades à frente com expectativa ${x.expR.toFixed(2)}R (máximo do intervalo de 90% abaixo de zero).`, data: { strategy: id } });
  }
  ops.state.push({ key: "meta:validation", value: V });
  ops.state.push({ key: "meta:last_tick", value: iso(now) }); if (mk.h1) ops.state.push({ key: "meta:last_eval", value: iso(now) });
  return ops;
}
