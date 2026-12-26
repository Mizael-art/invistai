import type { BotEx } from "@/lib/broker/bots";
import type { SymbolRules } from "@/lib/broker/types";

/** Robôs de trade na conta real do usuário (Grid, DCA/Martingale e Combo), no estilo da Bybit.
 *  Regras de segurança fixas: só futuros USDT; nunca saque; alavancagem limitada pela conexão; toda posição com stop
 *  (DCA: stop do ciclo; Grid: preço de stop obrigatório; Combo: perda máxima do capital); ordens marcadas com o prefixo do robô;
 *  "parar" cancela as ordens do robô e fecha só a posição dele. Cada passo é idempotente: o estado salvo diz o que já foi feito. */
export type BotType = "grid" | "dca" | "combo";
export type BotStatus = "starting" | "running" | "stopping" | "stopped" | "error";
export interface GridParams { lower: number; upper: number; grids: number; mode: "arith" | "geo"; direction: "long" | "short" | "neutral"; stopLoss: number; stopLossUpper?: number | null; takeProfit?: number | null }
export interface DcaParams { side: "long" | "short"; baseUsd: number; safetyCount: number; stepPct: number; stepScale: number; volScale: number; tpPct: number; slPct: number; cycles: number }
export interface ComboLeg { symbol: string; side: "long" | "short"; weight: number }
export interface ComboParams { legs: ComboLeg[]; slPct: number; tpPct?: number | null; rebalancePct: number }
export interface BotRow { id: string; type: BotType; symbol: string; params: GridParams | DcaParams | ComboParams; investment: number; leverage: number; status: BotStatus; state: Record<string, unknown>; realized: number }
export interface TickOut { status: BotStatus; state: Record<string, unknown>; realizedDelta: number; unrealized: number; events: { kind: string; message: string; data?: unknown }[]; error?: string | null }

const FEE = 0.00055;  // taxa conservadora (taker) para estimar o resultado
export const MAX_GRIDS = 50, MIN_GRIDS = 2;
const floorTo = (v: number, step: number) => (step > 0 ? Math.floor(v / step + 1e-9) * step : v);
const dec = (step: number) => { const s = String(step); const m = s.match(/e-(\d+)$/); return m ? +m[1] : (s.split(".")[1] ?? "").length; };
export const fmt = (v: number, step: number) => v.toFixed(dec(step || 1e-8));
const tag = (id: string) => `tb${id.replace(/-/g, "").slice(0, 10)}`;
const cid = (id: string, k: string, n: number | string) => `${tag(id)}${k}${n}`.slice(0, 36);
const pct = (v: number) => `${(v * 100).toFixed(2)}%`;

/* ===================== Grid ===================== */
export function gridLevels(p: GridParams): number[] {
  const n = Math.max(MIN_GRIDS, Math.min(MAX_GRIDS, Math.round(p.grids)));
  return Array.from({ length: n + 1 }, (_, i) => (p.mode === "geo" ? p.lower * Math.pow(p.upper / p.lower, i / n) : p.lower + ((p.upper - p.lower) * i) / n));
}
/** Validação usada na criação (servidor e tela). Devolve o motivo ou null. */
export function validateGrid(p: GridParams, investment: number, lev: number, mark: number, r: SymbolRules): string | null {
  if (!(p.lower > 0 && p.upper > p.lower)) return "Faixa de preço inválida.";
  if (p.upper / p.lower > 10) return "Faixa larga demais (máx. 10x entre mínimo e máximo).";
  if (!(p.grids >= MIN_GRIDS && p.grids <= MAX_GRIDS)) return `Grades entre ${MIN_GRIDS} e ${MAX_GRIDS}.`;
  if (p.direction !== "short" && !(p.stopLoss > 0 && p.stopLoss < p.lower)) return "Stop obrigatório: abaixo do preço mínimo da faixa.";
  if (p.direction === "short" && !(p.stopLoss > p.upper)) return "Stop obrigatório: acima do preço máximo da faixa.";
  if (p.direction === "neutral" && !(p.stopLossUpper && p.stopLossUpper > p.upper)) return "Grid neutro precisa de stop superior acima da faixa.";
  if (mark < p.lower || mark > p.upper) return "O preço atual precisa estar dentro da faixa.";
  const q = floorTo((investment * lev) / p.grids / mark, r.qtyStep);
  if (q < r.minQty || q * p.lower < (r.minNotional || 5)) return "Capital pequeno para esse número de grades (ordem abaixo do mínimo da corretora).";
  const lv = gridLevels(p); const step = (lv[1] - lv[0]) / lv[0]; if (step < FEE * 3) return "Grades muito juntas: o lucro por grade não cobre as taxas.";
  return null;
}
type GOrder = { cid: string; i: number; side: "buy" | "sell"; pair: boolean; cost?: number };
async function gridTick(b: BotRow, ex: BotEx, r: SymbolRules, mark: number, out: TickOut) {
  const p = b.params as GridParams; const lv = gridLevels(p); const st = out.state as { qty?: number; orders?: GOrder[]; seq?: number; init?: boolean; pending?: GOrder[]; pairs?: number };
  const q = st.qty ?? floorTo((b.investment * b.leverage) / (lv.length - 1) / mark, r.qtyStep); st.qty = q; st.seq ??= 0; st.pairs ??= 0;
  const T = tag(b.id); const L = p.direction !== "short";
  // stop / alvo da faixa
  const stopHit = (p.direction !== "short" && mark <= p.stopLoss) || (p.direction === "short" && mark >= p.stopLoss) || (p.direction === "neutral" && !!p.stopLossUpper && mark >= p.stopLossUpper);
  const tpHit = !!p.takeProfit && ((L && mark >= p.takeProfit) || (!L && mark <= p.takeProfit));
  if (stopHit || tpHit) { out.status = "stopping"; out.events.push({ kind: stopHit ? "stop" : "tp", message: `${stopHit ? "Stop" : "Alvo"} da grade atingido a ${mark}. Encerrando o robô.` }); return; }
  if (!st.init) {
    await ex.setLeverage(b.symbol, b.leverage);
    const above = lv.map((x, i) => ({ x, i })).filter((l) => l.x > mark * 1.0005), below = lv.map((x, i) => ({ x, i })).filter((l) => l.x < mark * 0.9995);
    const orders: GOrder[] = [];
    for (const l of below) orders.push({ cid: "", i: l.i, side: "buy", pair: p.direction === "short", cost: p.direction === "short" ? mark : undefined });
    for (const l of above) orders.push({ cid: "", i: l.i, side: "sell", pair: p.direction === "long", cost: p.direction === "long" ? mark : undefined });
    // grava o plano antes da ordem a mercado: se algo falhar depois, o próximo ciclo não compra de novo
    st.pending = orders; st.orders = []; st.init = true; (st as Record<string, unknown>).opened = true;
    if (p.direction === "long" && above.length) { await ex.order({ symbol: b.symbol, side: "buy", type: "market", qty: fmt(q * above.length, r.qtyStep), reduceOnly: false, clientId: cid(b.id, "m", 0) }); out.events.push({ kind: "fill", message: `Compra inicial de ${fmt(q * above.length, r.qtyStep)} a mercado para abastecer as vendas da grade.` }); }
    if (p.direction === "short" && below.length) { await ex.order({ symbol: b.symbol, side: "sell", type: "market", qty: fmt(q * below.length, r.qtyStep), reduceOnly: false, clientId: cid(b.id, "m", 0) }); out.events.push({ kind: "fill", message: `Venda inicial de ${fmt(q * below.length, r.qtyStep)} a mercado para abastecer as compras da grade.` }); }
    if (p.direction !== "neutral") await ex.setStop(b.symbol, p.direction, fmt(p.stopLoss, r.tickSize), T).catch(() => out.events.push({ kind: "warn", message: "A corretora não aceitou o stop na posição; o robô vigia o stop a cada minuto." }));
    out.status = "running"; out.events.push({ kind: "start", message: `Grade iniciada: ${lv.length - 1} grades de ${fmt(lv[0], r.tickSize)} a ${fmt(lv[lv.length - 1], r.tickSize)}, ${fmt(q, r.qtyStep)} por grade.` });
  }
  // ordens que saíram do livro: executadas → ordem oposta na grade vizinha
  const open = new Set((await ex.open(b.symbol)).filter((o) => o.clientId.startsWith(T)).map((o) => o.clientId));
  const keep: GOrder[] = []; const next: GOrder[] = [...(st.pending ?? [])];
  for (const o of st.orders ?? []) {
    if (open.has(o.cid)) { keep.push(o); continue; }
    const s = await ex.status(b.symbol, o.cid).catch(() => null);
    if (s && (s.status === "filled" || (s.status === "cancelled" && s.filled > 0))) {
      const px = lv[o.i];
      if (o.pair) { const other = o.cost ?? (o.side === "sell" ? lv[o.i - 1] : lv[o.i + 1]); const gain = o.side === "sell" ? (px - other) * q : (other - px) * q; const fees = q * (px + other) * FEE; out.realizedDelta += gain - fees; st.pairs = (st.pairs ?? 0) + 1;
        out.events.push({ kind: "pair", message: `Grade completou: ${o.side === "sell" ? "venda" : "compra"} a ${fmt(px, r.tickSize)} (${gain - fees >= 0 ? "+" : ""}${(gain - fees).toFixed(4)} USDT).` }); }
      // ordem oposta: se esta abriu exposição, a próxima fecha (conta lucro); se esta fechou, a próxima reabre
      if (o.side === "buy" && o.i + 1 < lv.length) next.push({ cid: "", i: o.i + 1, side: "sell", pair: !o.pair });
      if (o.side === "sell" && o.i - 1 >= 0) next.push({ cid: "", i: o.i - 1, side: "buy", pair: !o.pair });
    } else if (s && s.status !== "filled") next.push({ ...o, cid: "" });   // cancelada sem execução (ex.: manualmente) → recoloca
    else keep.push(o);                                                    // sem resposta: tenta de novo no próximo ciclo
  }
  // coloca no máximo 20 ordens por ciclo (limite de requisições), evitando duas ordens no mesmo nível
  const used = new Set(keep.map((o) => o.i)); let placed = 0; const rest: GOrder[] = [];
  for (const o of next) {
    if (used.has(o.i) || placed >= 20) { if (!used.has(o.i)) rest.push(o); continue; }
    const id = cid(b.id, o.side === "buy" ? "b" : "s", ++st.seq!); const reduce = (p.direction === "long" && o.side === "sell") || (p.direction === "short" && o.side === "buy");
    try { await ex.order({ symbol: b.symbol, side: o.side, type: "limit", qty: fmt(q, r.qtyStep), price: fmt(lv[o.i], r.tickSize), reduceOnly: reduce, clientId: id }); keep.push({ ...o, cid: id }); used.add(o.i); placed++; }
    catch (e) { out.events.push({ kind: "warn", message: `Ordem da grade recusada (${fmt(lv[o.i], r.tickSize)}): ${(e as Error).message}`.slice(0, 300) }); }
  }
  st.orders = keep; st.pending = rest;
  const pos = await ex.position(b.symbol); out.unrealized = pos?.upnl ?? 0;
}

/* ===================== DCA / Martingale ===================== */
export function dcaPlan(p: DcaParams, entry: number) {
  const L = p.side === "long"; let dev = 0, size = p.baseUsd; const so: { dev: number; price: number; usd: number }[] = [];
  for (let k = 0; k < p.safetyCount; k++) { dev += (p.stepPct / 100) * Math.pow(p.stepScale, k); size *= k === 0 ? 1 : p.volScale; const usd = p.baseUsd * Math.pow(p.volScale, k); so.push({ dev, price: entry * (L ? 1 - dev : 1 + dev), usd }); void size; }
  const total = p.baseUsd + so.reduce((s, x) => s + x.usd, 0);
  return { so, totalUsd: total, maxDev: dev, stop: entry * (L ? 1 - p.slPct / 100 : 1 + p.slPct / 100) };
}
export function validateDca(p: DcaParams, investment: number, lev: number, mark: number, r: SymbolRules): string | null {
  if (!(p.baseUsd > 0 && p.safetyCount >= 0 && p.safetyCount <= 12)) return "Ordens de reforço entre 0 e 12.";
  if (!(p.stepPct >= 0.2 && p.stepPct <= 20)) return "Distância entre reforços entre 0,2% e 20%.";
  if (!(p.stepScale >= 1 && p.stepScale <= 2 && p.volScale >= 1 && p.volScale <= 2.5)) return "Multiplicadores fora do limite.";
  if (!(p.tpPct >= 0.2 && p.tpPct <= 50)) return "Alvo entre 0,2% e 50%.";
  const plan = dcaPlan(p, mark);
  if (!(p.slPct > plan.maxDev * 100 + 0.2)) return `Stop obrigatório e além do último reforço (mín. ${(plan.maxDev * 100 + 0.3).toFixed(1)}%).`;
  if (plan.totalUsd / lev > investment * 1.0001) return `Capital insuficiente: o ciclo completo usa ${(plan.totalUsd / lev).toFixed(2)} USDT de margem.`;
  if (floorTo(p.baseUsd / mark, r.qtyStep) < r.minQty || p.baseUsd < (r.minNotional || 5)) return "Ordem inicial abaixo do mínimo da corretora.";
  return null;
}
async function dcaTick(b: BotRow, ex: BotEx, r: SymbolRules, mark: number, out: TickOut) {
  const p = b.params as DcaParams; const L = p.side === "long"; const T = tag(b.id);
  const st = out.state as { seq?: number; phase?: "idle" | "in"; cycle?: number; entry?: number; stop?: number; lastSize?: number; lastAvg?: number; tp?: string | null; so?: string[] };
  st.phase ??= "idle"; st.cycle ??= 0;
  const pos = await ex.position(b.symbol);
  if (st.phase === "idle") {
    if (p.cycles > 0 && st.cycle >= p.cycles) { out.status = "stopping"; out.events.push({ kind: "done", message: `${p.cycles} ciclo(s) concluído(s). Encerrando.` }); return; }
    if (pos) { out.status = "error"; out.error = "Já existe posição neste contrato fora do robô. Feche-a ou escolha outro contrato."; return; }
    await ex.setLeverage(b.symbol, b.leverage); st.cycle++;
    const qty = floorTo(p.baseUsd / mark, r.qtyStep); const plan = dcaPlan(p, mark);
    (st as Record<string, unknown>).opened = true; st.phase = "in"; st.entry = mark; st.stop = plan.stop; st.so = []; st.lastSize = 0; st.tp = null;   // grava antes: falha depois não repete a entrada
    await ex.order({ symbol: b.symbol, side: L ? "buy" : "sell", type: "market", qty: fmt(qty, r.qtyStep), reduceOnly: false, clientId: cid(b.id, "e", st.cycle) });
    for (let k = 0; k < plan.so.length; k++) {
      const o = plan.so[k]; const id = cid(b.id, `c${st.cycle}r`, k);
      try { await ex.order({ symbol: b.symbol, side: L ? "buy" : "sell", type: "limit", qty: fmt(floorTo(o.usd / o.price, r.qtyStep), r.qtyStep), price: fmt(o.price, r.tickSize), reduceOnly: false, clientId: id }); st.so.push(id); }
      catch (e) { out.events.push({ kind: "warn", message: `Reforço ${k + 1} recusado: ${(e as Error).message}`.slice(0, 300) }); }
    }
    await ex.setStop(b.symbol, p.side, fmt(plan.stop, r.tickSize), T).catch(() => out.events.push({ kind: "warn", message: "A corretora não aceitou o stop; o robô vigia o stop a cada minuto." }));
    out.status = "running";
    out.events.push({ kind: "start", message: `Ciclo ${st.cycle}: entrada a mercado ~${fmt(mark, r.tickSize)}, ${plan.so.length} reforço(s) até ${pct(plan.maxDev)}, stop ${fmt(plan.stop, r.tickSize)}.` });
    return;
  }
  // em ciclo
  if (st.stop && ((L && mark <= st.stop) || (!L && mark >= st.stop)) && pos) { out.status = "stopping"; out.events.push({ kind: "stop", message: `Stop do ciclo atingido a ${mark}.` }); return; }
  if (!pos && !(st.lastSize ?? 0)) {   // a entrada não chegou a executar: cancela reforços e tenta de novo no próximo ciclo
    for (const id of st.so ?? []) await ex.cancel(b.symbol, id).catch(() => null);
    const fails = ((st as Record<string, number>).entryFails ?? 0) + 1; (st as Record<string, number>).entryFails = fails;
    if (fails >= 3) { out.status = "error"; out.error = "A entrada não executou 3 vezes seguidas. Confira saldo e contrato na corretora."; return; }
    st.phase = "idle"; st.so = []; st.cycle = Math.max(0, (st.cycle ?? 1) - 1); out.events.push({ kind: "warn", message: "Entrada do ciclo não executada; nova tentativa no próximo minuto." }); return;
  }
  if (!pos) {   // alvo (ou stop na corretora) executado: ciclo terminou
    const tpS = st.tp ? await ex.status(b.symbol, st.tp).catch(() => null) : null; const avg = st.lastAvg ?? st.entry ?? mark; const size = st.lastSize ?? 0;
    const exit = tpS?.status === "filled" ? tpS.avg ?? avg * (L ? 1 + p.tpPct / 100 : 1 - p.tpPct / 100) : st.stop ?? mark;
    const pnl = size * (exit - avg) * (L ? 1 : -1) - size * (exit + avg) * FEE; out.realizedDelta += pnl;
    for (const id of st.so ?? []) await ex.cancel(b.symbol, id).catch(() => null);
    out.events.push({ kind: tpS?.status === "filled" ? "tp" : "stop", message: `Ciclo ${st.cycle} encerrado ${tpS?.status === "filled" ? "no alvo" : "no stop"}: ${pnl >= 0 ? "+" : ""}${pnl.toFixed(4)} USDT (estimado com taxas).` });
    st.phase = "idle"; st.so = []; st.tp = null; st.lastSize = 0; out.unrealized = 0; return;
  }
  out.unrealized = pos.upnl; (st as Record<string, number>).entryFails = 0;
  if (Math.abs(pos.size - (st.lastSize ?? 0)) > r.qtyStep / 2) {   // entrou reforço (ou a entrada): refaz o alvo sobre o preço médio
    if (st.tp) await ex.cancel(b.symbol, st.tp).catch(() => null);
    const tp = pos.avg * (L ? 1 + p.tpPct / 100 : 1 - p.tpPct / 100); st.seq = (st.seq ?? 0) + 1; const id = cid(b.id, `c${st.cycle}t`, st.seq);
    try { await ex.order({ symbol: b.symbol, side: L ? "sell" : "buy", type: "limit", qty: fmt(pos.size, r.qtyStep), price: fmt(tp, r.tickSize), reduceOnly: true, clientId: id }); st.tp = id; }
    catch (e) { out.events.push({ kind: "warn", message: `Alvo recusado: ${(e as Error).message}`.slice(0, 300) }); }
    if ((st.lastSize ?? 0) > 0) out.events.push({ kind: "fill", message: `Reforço executado. Posição ${fmt(pos.size, r.qtyStep)} a preço médio ${fmt(pos.avg, r.tickSize)}; alvo movido para ${fmt(tp, r.tickSize)}.` });
    st.lastSize = pos.size; st.lastAvg = pos.avg;
  }
}

/* ===================== Combo ===================== */
export function validateCombo(p: ComboParams, investment: number, lev: number): string | null {
  if (!(p.legs.length >= 2 && p.legs.length <= 5)) return "Combo usa de 2 a 5 contratos.";
  if (new Set(p.legs.map((l) => l.symbol)).size !== p.legs.length) return "Contratos repetidos.";
  const w = p.legs.reduce((s, l) => s + l.weight, 0); if (Math.abs(w - 100) > 0.5) return "Os pesos precisam somar 100%.";
  if (!(p.slPct >= 2 && p.slPct <= 80)) return "Stop obrigatório: perda máxima entre 2% e 80% do capital.";
  if (!(p.rebalancePct >= 2 && p.rebalancePct <= 50)) return "Rebalanceamento entre 2% e 50%.";
  if (!(investment * lev >= 10 * p.legs.length)) return "Capital pequeno para tantos contratos.";
  return null;
}
async function comboTick(b: BotRow, exFor: (s: string) => BotEx, rules: (s: string) => Promise<SymbolRules | null>, out: TickOut, now: number) {
  const p = b.params as ComboParams; const st = out.state as { init?: boolean; lastRebal?: number; seq?: number; legsDone?: string[] }; st.seq ??= 0; st.legsDone ??= [];
  const ex = exFor(""); const pos: Record<string, { side: string; size: number; upnl: number } | null> = {}; const marks: Record<string, number> = {};
  for (const l of p.legs) { pos[l.symbol] = await ex.position(l.symbol); marks[l.symbol] = (await ex.mark(l.symbol)) ?? 0; }
  if (!st.init) {
    for (const l of p.legs) if (pos[l.symbol] && !st.legsDone.includes(l.symbol)) { out.status = st.legsDone.length ? "stopping" : "error"; out.error = `Já existe posição em ${l.symbol} fora do robô.`; return; }
    (out.state as Record<string, unknown>).opened = true;
    for (const l of p.legs) {
      if (st.legsDone.includes(l.symbol)) continue;
      const r = await rules(l.symbol); const m = marks[l.symbol]; if (!r || !m) { out.status = st.legsDone.length ? "stopping" : "error"; out.error = `${l.symbol} indisponível.`; return; }
      await ex.setLeverage(l.symbol, b.leverage); const qty = floorTo((b.investment * b.leverage * l.weight) / 100 / m, r.qtyStep);
      try { await ex.order({ symbol: l.symbol, side: l.side === "long" ? "buy" : "sell", type: "market", qty: fmt(qty, r.qtyStep), reduceOnly: false, clientId: cid(b.id, "o", p.legs.indexOf(l)) }); }
      catch (e) { if (!/duplicate|duplicated/i.test((e as Error).message)) throw e; }   // mesmo ID já aceito antes: a perna já foi aberta
      st.legsDone.push(l.symbol);
    }
    st.init = true; st.lastRebal = now; out.status = "running"; out.events.push({ kind: "start", message: `Combo aberto: ${p.legs.map((l) => `${l.side === "long" ? "Long" : "Short"} ${l.symbol} ${l.weight}%`).join(" · ")}.` }); return;
  }
  const upnl = Object.values(pos).reduce((s, x) => s + (x?.upnl ?? 0), 0); out.unrealized = upnl;
  if (upnl <= -(b.investment * p.slPct) / 100) { out.status = "stopping"; out.events.push({ kind: "stop", message: `Perda máxima do combo atingida (${upnl.toFixed(2)} USDT).` }); return; }
  if (p.tpPct && upnl >= (b.investment * p.tpPct) / 100) { out.status = "stopping"; out.events.push({ kind: "tp", message: `Alvo do combo atingido (+${upnl.toFixed(2)} USDT).` }); return; }
  if (now - (st.lastRebal ?? 0) < 3600e3) return;
  const notional = p.legs.map((l) => (pos[l.symbol]?.size ?? 0) * marks[l.symbol]); const total = notional.reduce((s, x) => s + x, 0); if (!total) return;
  for (let k = 0; k < p.legs.length; k++) {
    const l = p.legs[k]; const share = (notional[k] / total) * 100; if (Math.abs(share - l.weight) < p.rebalancePct) continue;
    const r = await rules(l.symbol); if (!r) continue; const target = (total * l.weight) / 100; const diff = floorTo(Math.abs(target - notional[k]) / marks[l.symbol], r.qtyStep); if (diff < r.minQty) continue;
    const grow = target > notional[k]; const side = (l.side === "long") === grow ? "buy" : "sell";
    await ex.order({ symbol: l.symbol, side, type: "market", qty: fmt(diff, r.qtyStep), reduceOnly: !grow, clientId: cid(b.id, "r", ++st.seq) }).catch(() => null);
    out.events.push({ kind: "rebalance", message: `Rebalanceado ${l.symbol}: ${share.toFixed(1)}% → ${l.weight}%.` });
  }
  st.lastRebal = now;
}

/* ===================== Encerrar (parar) ===================== */
async function shutdown(b: BotRow, ex: BotEx, out: TickOut) {
  const T = tag(b.id); const syms = b.type === "combo" ? (b.params as ComboParams).legs.map((l) => l.symbol) : [b.symbol];
  for (const s of syms) {
    for (const o of (await ex.open(s)).filter((x) => x.clientId.startsWith(T))) await ex.cancel(s, o.clientId).catch(() => null);
    const pos = b.state?.opened ? await ex.position(s) : null;   // nunca fecha posição que o robô não abriu
    if (pos) {
      const r = await ex.rules(s); if (!r) continue;
      await ex.order({ symbol: s, side: pos.side === "long" ? "sell" : "buy", type: "market", qty: fmt(pos.size, r.qtyStep), reduceOnly: true, clientId: cid(b.id, `x${syms.indexOf(s)}t`, Date.now() % 1e7) });
      out.realizedDelta += pos.upnl - pos.size * (pos.avg * 2) * FEE * 0.5;
      out.events.push({ kind: "close", message: `Posição em ${s} fechada a mercado (${pos.upnl >= 0 ? "+" : ""}${pos.upnl.toFixed(4)} USDT antes das taxas).` });
    }
    if (b.type !== "combo") await ex.setStop(s, pos?.side ?? "long", null, T).catch(() => null);
  }
  out.status = "stopped"; out.unrealized = 0; out.events.push({ kind: "stopped", message: "Robô parado: ordens canceladas e posição do robô encerrada." });
}

/** Um ciclo do robô. Erros de rede não mudam o estado salvo (o próximo ciclo tenta de novo). */
export async function tick(b: BotRow, ex: BotEx, now = Date.now()): Promise<TickOut> {
  const out: TickOut = { status: b.status === "starting" ? "starting" : b.status, state: JSON.parse(JSON.stringify(b.state ?? {})), realizedDelta: 0, unrealized: 0, events: [] };
  try {
    if (b.status === "stopping") { await shutdown(b, ex, out); return out; }
    if (b.type === "combo") { await comboTick(b, () => ex, (s) => ex.rules(s), out, now); return out; }
    const r = await ex.rules(b.symbol); const mark = await ex.mark(b.symbol);
    if (!r || !mark) { out.events.push({ kind: "warn", message: "Contrato ou preço indisponível agora." }); return out; }
    if (b.type === "grid") await gridTick(b, ex, r, mark, out); else await dcaTick(b, ex, r, mark, out);
  } catch (e) {
    // o estado guarda o que já foi feito (gravado antes de cada ordem), então o próximo ciclo continua sem repetir ordens
    out.events.push({ kind: "warn", message: `Falha neste ciclo: ${(e as Error).message}`.slice(0, 300) }); out.error = (e as Error).message.slice(0, 200);
  }
  return out;
}
