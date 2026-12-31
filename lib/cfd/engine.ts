/** Simulador do Nasdaq 100. Só conta: não envia ordem, não fala com corretora.
 *  Regra do dinheiro: `mid` é o preço justo; compra-se no `ask` e vende-se no `bid`.
 *  resultado bruto = variação do mid. Spread e slippage são a distância entre o mid e o preço executado.
 *  líquido = bruto − spread − slippage − comissão − taxas − noites − outros. Nada entra duas vezes: ver `close`. */
import type { Account, Broker, BrokerId, Costs, Num, NumKey, Order, Position, Quote, Settings, Side, Trade } from "./types";
export const DEFAULTS: Settings = { capital: 100, riskPct: 3, slip: 0.25, stress: 4, stressed: false, over: {} };
export const LIMITS = { green: 1, yellow: 2 };
export const dir = (s: Side) => (s === "long" ? 1 : -1);
const val = (x: Num) => x.v ?? 0, EPS = 1e-9;
export const round = (v: number, step: number) => { const d = Math.max(0, Math.ceil(-Math.log10(step) - EPS) + 1); return +(Math.round(v / step + (v >= 0 ? EPS : -EPS)) * step).toFixed(Math.min(10, d)); };
export const floorTo = (v: number, step: number) => +(Math.floor(v / step + 1e-7) * step).toFixed(8);
export const usd = (v: number) => `US$ ${v.toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 }).replace("-", "−")}`;
export const newAccount = (capital: number): Account => ({ initial: capital, balance: capital, positions: [], orders: [], trades: [], log: [], lastT: 0 });
/** Zera o ruído de conta com casas decimais (0,1 + 0,2). */
const cents = (v: number) => +v.toFixed(8);

export const spreadPts = (b: Broker, s: Settings): number | null => { const v = b.n.spread.v; if (v === null) return null; const t = b.n.tick.v || 0.01, x = v * (s.stressed ? s.stress : 1); return b.kind === "future" ? cents(Math.max(t, Math.ceil(x / t - 1e-7) * t)) : cents(x); };
export function quote(b: Broker, s: Settings, mid: number, t: number): Quote { const sp = spreadPts(b, s) ?? 0, bid = round(mid - sp / 2, b.n.tick.v || 0.01); return { t, mid, bid, ask: cents(bid + sp) }; }

/** Quantas vezes passou das 17h de Nova York (virada do dia nas três) entre dois momentos. */
export function nights(t0: number, t1: number): number { if (!(t1 > t0)) return 0; let n = 0; for (let d = Math.floor(t0 / 864e5) - 1; d <= Math.floor(t1 / 864e5) + 1 && n < 4000; d++) { const noon = d * 864e5 + 432e5, h = +new Intl.DateTimeFormat("en-US", { timeZone: "America/New_York", hour: "2-digit", hourCycle: "h23" }).format(noon), roll = noon + (17 - h) * 36e5; if (roll > t0 && roll <= t1) n++; } return n; }

/** Custo de abrir e fechar, antes de entrar. Sem um dos números, `complete` é falso e a operação não pode ser aprovada. */
export function costs(b: Broker, s: Settings, side: Side, qty: number, n = 0): Costs {
  const pv = b.n.pointValue.v, sp = spreadPts(b, s), c = b.n.commission.v, ex = b.n.exchangeFee.v, cl = b.n.clearingFee.v, sw = (side === "long" ? b.n.swapLong : b.n.swapShort).v, missing: string[] = [];
  if (pv === null) missing.push("valor por ponto"); if (sp === null) missing.push("spread"); if (c === null) missing.push("comissão"); if (ex === null || cl === null) missing.push("taxas"); if (n > 0 && sw === null) missing.push("custo por noite");
  const spread = sp === null || pv === null ? null : cents(sp * pv * qty), comm = c === null ? null : cents(c * qty), fees = ex === null || cl === null ? null : cents((ex + cl) * qty * 2), slip = cents(s.slip * 2 * (pv ?? 0) * qty), swap = n === 0 ? 0 : sw === null ? null : cents(sw * qty * n), complete = !missing.length;
  return { spreadPts: sp, spread, commIn: comm, commOut: comm, fees, slip, swap, other: 0, total: complete ? cents(spread! + comm! * 2 + fees! + slip + swap!) : null, complete, missing };
}
export type Light = "green" | "yellow" | "red" | "unknown";
export const light = (c: Pick<Costs, "total" | "complete">): Light => (!c.complete || c.total === null ? "unknown" : c.total < LIMITS.green - EPS ? "green" : c.total < LIMITS.yellow - EPS ? "yellow" : "red");

/** Margem é garantia, não perda máxima. Fixa por contrato no futuro, em % do valor no CFD. */
export function margin(b: Broker, qty: number, price: number, night = false): number | null { if (b.kind === "future") { const m = (night ? b.n.marginNight : b.n.marginDay).v; return m === null ? null : cents(m * qty); } const p = b.n.marginPct.v, pv = b.n.pointValue.v; return p === null || pv === null ? null : cents((price * pv * qty * p) / 100); }
export const used = (a: Account, b: Broker) => cents(a.positions.reduce((x, p) => x + (margin(b, p.qty, p.mid) ?? 0), 0));
/** Resultado da posição se fechasse agora: preço de saída certo, menos o que ainda falta pagar. */
export function live(p: Position, b: Broker, s: Settings, q: Quote) { const pv = val(b.n.pointValue), d = dir(p.side), out = p.side === "long" ? q.bid : q.ask, price = cents((out - p.fill) * d * pv * p.qty), exit = cents((val(b.n.commission) + val(b.n.exchangeFee) + val(b.n.clearingFee)) * p.qty + s.slip * pv * p.qty); return { out, price, net: cents(price - p.commIn - p.feesIn - p.swap - exit), be: pv && p.qty ? cents(p.fill + d * ((p.commIn + p.feesIn + p.swap + exit) / (pv * p.qty))) : p.fill }; }
export function status(a: Account, b: Broker, s: Settings, q: Quote) { const open = cents(a.positions.reduce((x, p) => x + live(p, b, s, q).price, 0)), ext = a.outside ?? { open: 0, used: 0 }, equity = cents(a.balance + open + ext.open), /** o que sobra para o Nasdaq depois da margem da cripto */ own = cents(equity - ext.used), u = used(a, b); return { open, equity, own, used: u, free: cents(own - u), level: u ? (own / u) * 100 : null }; }

export interface Req { side: Side; qty: number; sl: number | null; tp: number | null; /** preço de entrada para ordem pendente; vazio = a mercado */ at?: number | null; type?: "limit" | "stop"; nights?: number }
export interface Plan { ok: boolean; blocks: string[]; warns: string[]; cost: Costs; light: Light; fill: number; margin: number | null; free: number; loss: number | null; gain: number | null; riskPct: number | null; be: number | null; notional: number; lev: number; initial: { total: number; spread: number; fees: number; slip: number } | null; fit: number; /** quanto desta ordem fecha a posição contrária */ closes: number }
/** Confere a operação inteira antes de abrir. `blocks` impede; `warns` só avisa. */
export function plan(a: Account, b: Broker, s: Settings, q: Quote, r0: Req): Plan {
  // ordem contrária à posição: primeiro fecha o que existe; só a sobra precisa de margem, risco e stop
  const opp = r0.at ? undefined : a.positions.find((p) => p.side !== r0.side);
  if (opp && r0.qty > 0) { const cut = Math.min(opp.qty, r0.qty), rest = cents(r0.qty - cut), left = cents(opp.qty - cut), min0 = val(b.n.minQty), st0 = b.n.stepQty.v || min0 || 1; if (rest > EPS) return { ...plan(reduce(a, b, s, q, opp.id, cut), b, s, q, { ...r0, qty: rest }), closes: cut };
    const blocks: string[] = []; if (Math.abs(cut / st0 - Math.round(cut / st0)) > 1e-6) blocks.push(`O tamanho tem de ser múltiplo de ${st0.toLocaleString("pt-BR")} ${b.unit}.`); else if (left > EPS && left < min0 - EPS) blocks.push(`Sobraria menos que o mínimo de ${min0.toLocaleString("pt-BR")} ${b.unit}. Feche a posição inteira.`);
    const c = costs(b, s, opp.side, cut), st = status(a, b, s, q); return { ok: !blocks.length, blocks, warns: [`Esta ordem fecha ${cut.toLocaleString("pt-BR")} da sua ${opp.side === "long" ? "compra" : "venda"}.`], cost: c, light: light(c), fill: r0.side === "long" ? q.ask : q.bid, margin: 0, free: st.free, loss: null, gain: null, riskPct: null, be: null, notional: 0, lev: 0, initial: null, fit: opp.qty, closes: cut }; }
  // mesma direção: soma na posição, que tem um stop e um alvo só
  const same = r0.at ? undefined : a.positions.find((p) => p.side === r0.side), r: Req = same ? { ...r0, sl: same.sl ?? r0.sl, tp: same.tp } : r0, held = same && same.sl !== null ? Math.max(0, cents(((same.fill - same.sl) * dir(same.side) + s.slip) * val(b.n.pointValue) * same.qty + same.commIn + same.feesIn + same.swap + (val(b.n.commission) + val(b.n.exchangeFee) + val(b.n.clearingFee)) * same.qty)) : 0;
  const d = dir(r.side), pv = val(b.n.pointValue), n = r.nights ?? 0, sp = q.ask - q.bid, side0 = r.side === "long" ? q.ask : q.bid, pend = !!r.at, base = r.at ?? side0, slipIn = r.type === "limit" ? 0 : s.slip, fill = cents(base + d * slipIn), qty = r.qty, blocks: string[] = [], warns: string[] = [], min = val(b.n.minQty), step = b.n.stepQty.v || min || 1, max = b.n.maxQty.v, good = Number.isFinite(qty) && qty > 0;
  const c = costs(b, s, r.side, good ? qty : 0, n), st = status(a, b, s, q), mid = pend ? base - (d * sp) / 2 : q.mid, m = margin(b, good ? qty : 0, mid), mN = n > 0 ? margin(b, good ? qty : 0, mid, true) : null, feesAll = (val(b.n.commission) + val(b.n.exchangeFee) + val(b.n.clearingFee)) * 2, swapU = n ? val(r.side === "long" ? b.n.swapLong : b.n.swapShort) * n : 0;
  if (!good) blocks.push("Informe o tamanho da posição."); else { if (qty < min - EPS) blocks.push(`O mínimo na ${b.name} é ${min.toLocaleString("pt-BR")} ${b.unit}.`); if (Math.abs(qty / step - Math.round(qty / step)) > 1e-6) blocks.push(`O tamanho tem de ser múltiplo de ${step.toLocaleString("pt-BR")} ${b.unit}.`); if (max !== null && qty > max) blocks.push(`O máximo na ${b.name} é ${max.toLocaleString("pt-BR")} ${b.units}.`); }
  if (!(q.mid > 0) || !(base > 0)) blocks.push("Sem preço de referência.");
  if (!pv) blocks.push("Sem o valor por ponto não dá para calcular nada.");
  if (pend) { const right = r.type === "limit" ? (r.side === "long" ? base < q.ask : base > q.bid) : r.side === "long" ? base > q.ask : base < q.bid; if (!right) blocks.push(r.type === "limit" ? `Ordem limite de ${r.side === "long" ? "compra fica abaixo" : "venda fica acima"} do preço atual.` : `Ordem stop de ${r.side === "long" ? "compra fica acima" : "venda fica abaixo"} do preço atual.`); }
  /** preço em que o lado de saída já está agora: o stop tem de ficar além dele, senão fecha na hora */
  const exit0 = base - d * sp; let loss: number | null = null, gain: number | null = null;
  if (r.sl === null || !(r.sl > 0)) blocks.push("Defina o stop. Sem ele não existe perda máxima para calcular."); else if ((exit0 - r.sl) * d <= 0) blocks.push(`O stop de ${r.side === "long" ? "compra fica abaixo" : "venda fica acima"} do preço, além do spread.`); else loss = cents(((fill - r.sl) * d + s.slip) * pv * qty + (feesAll + swapU) * qty);
  if (r.tp !== null && r.tp > 0) { if ((r.tp - base) * d <= 0) blocks.push(`O alvo de ${r.side === "long" ? "compra fica acima" : "venda fica abaixo"} da entrada.`); else gain = cents((r.tp - fill) * d * pv * qty - (feesAll + swapU) * qty); }
  const own = loss; if (loss !== null) loss = cents(loss + held); if (gain !== null && same) gain = cents(gain + (same.tp! - same.fill) * d * pv * same.qty - same.commIn - same.feesIn - same.swap - (feesAll / 2) * same.qty);
  const cap = (a.balance * s.riskPct) / 100, openFee = (feesAll / 2) * qty, half = (sp + slipIn) * pv * qty;
  if (good) {
    if (m === null) blocks.push("A margem exigida é desconhecida. Preencha em Custos antes de operar."); else if (m > st.free + EPS) blocks.push(`Margem exigida de ${usd(m)} e você tem ${usd(st.free)} livres.`); else if (m + openFee + half > st.free + EPS) blocks.push(`A margem cabe, mas com os custos de entrada falta saldo: precisa de ${usd(m + openFee + half)} e há ${usd(st.free)}.`);
    if (mN !== null && b.kind === "future" && mN > st.own) blocks.push(`Para passar a noite são exigidos ${usd(mN)} de margem.`);
    if (loss !== null && loss > cap + EPS) blocks.push(`No stop você perderia ${usd(loss)}, ${((loss / a.balance) * 100).toLocaleString("pt-BR", { maximumFractionDigits: 1 })}% do saldo. Seu limite é ${s.riskPct.toLocaleString("pt-BR")}% (${usd(cap)}).`);
  }
  const notional = cents(base * pv * (good ? qty : 0)), lev = st.equity > 0 ? notional / st.equity : 0;
  if (lev > 20) warns.push(`A posição vale ${usd(notional)}, ${Math.round(lev)} vezes o seu patrimônio. 1% de movimento do índice seria ${usd(notional / 100)}.`);
  if (!c.complete) warns.push(`Custo incompleto: falta ${c.missing.join(", ")}.`);
  if (gain !== null && gain <= 0) warns.push("No alvo, os custos consomem todo o lucro."); else if (gain !== null && c.total !== null && c.total > (gain + c.total) * 0.2) warns.push(`Os custos levam ${Math.round((c.total / (gain + c.total)) * 100)}% do lucro esperado no alvo.`);
  if (loss !== null && gain !== null && gain < loss) warns.push("O ganho no alvo é menor que a perda no stop, já com custos.");
  if (b.n.minQty.trust === "pending" || b.n.stepQty.trust === "pending") warns.push(`Volume mínimo ou incremento da ${b.name} ainda não confirmado.`);
  if (b.kind === "future" && m !== null && good && loss !== null && st.own - loss < m) warns.push("Antes do stop, a margem pode acabar e a corretora fechar a posição, com taxa.");
  const lossU = own !== null && good ? own / qty : 0, needU = good && m !== null ? (m + openFee + half) / qty : 0, fit = lossU > 0 && needU > 0 ? floorTo(Math.min(Math.max(0, cap - held) / lossU, st.free / needU, max ?? Infinity), step) : 0;
  return { ok: !blocks.length, blocks, warns, cost: c, light: light(c), fill, margin: m, free: st.free, loss, gain, riskPct: loss !== null && a.balance > 0 ? (loss / a.balance) * 100 : null, be: pv && good ? cents(fill + d * (s.slip + feesAll / pv + swapU / pv)) : null, notional, lev, initial: c.spread !== null && c.fees !== null && c.commIn !== null ? { spread: c.spread, fees: cents(c.fees + c.commIn * 2), slip: c.slip, total: cents(c.spread + c.fees + c.commIn * 2 + c.slip) } : null, fit: fit >= min - EPS ? fit : 0, closes: 0 };
}

let seq = 0; const uid = (t: number) => `${t.toString(36)}${(++seq).toString(36)}${Math.random().toString(36).slice(2, 6)}`;
const note = (a: Account, t: number, text: string): Account => ({ ...a, log: [{ t, text }, ...a.log].slice(0, 60) });
/** Junta posições do mesmo lado em uma: preço médio, custos somados, um stop e um alvo (os mais próximos do preço). */
export function net(l: Position[]): Position[] {
  const out: Position[] = [];
  for (const p of l) { const i = out.findIndex((x) => x.side === p.side); if (i < 0) { out.push(p); continue; } const x = out[i], q = cents(x.qty + p.qty), avg = (u: number, v: number) => cents((u * x.qty + v * p.qty) / q), near = (u: number | null, v: number | null, up: boolean) => (u === null ? v : v === null ? u : up ? Math.max(u, v) : Math.min(u, v)), L = p.side === "long"; out[i] = { ...x, qty: q, mid: avg(x.mid, p.mid), fill: avg(x.fill, p.fill), sl: near(x.sl, p.sl, L), tp: near(x.tp, p.tp, !L), commIn: cents(x.commIn + p.commIn), feesIn: cents(x.feesIn + p.feesIn), spreadIn: cents(x.spreadIn + p.spreadIn), slipIn: cents(x.slipIn + p.slipIn), swap: cents(x.swap + p.swap), nights: Math.max(x.nights, p.nights), missing: [...new Set([...x.missing, ...p.missing])] }; }
  return out;
}
/** Fecha só uma parte: separa a fração, com a parte dela nos custos já pagos, e fecha. */
export function reduce(a: Account, b: Broker, s: Settings, q: Quote, id: string, qty: number, reason = "Fechada pela ordem contrária", o: { slip?: number; source?: string } = {}): Account {
  const p = a.positions.find((x) => x.id === id); if (!p) return a; if (qty >= p.qty - EPS) return close(a, b, s, q, id, reason, o); const k = qty / p.qty, cut = (z: Position, f: number): Position => ({ ...z, commIn: cents(z.commIn * f), feesIn: cents(z.feesIn * f), spreadIn: cents(z.spreadIn * f), slipIn: cents(z.slipIn * f), swap: cents(z.swap * f) }), part = { ...cut(p, k), id: `${id}-${uid(q.t)}`, qty }; return close({ ...a, positions: a.positions.flatMap((x) => (x.id === id ? [{ ...cut(p, 1 - k), qty: cents(p.qty - qty) }, part] : [x])) }, b, s, q, part.id, reason, o);
}
/** Executa uma ordem já aprovada: fecha o contrário, soma no mesmo lado ou abre. */
function run(a: Account, b: Broker, s: Settings, q: Quote, r: Req, slip: number, source = ""): Account { const opp = a.positions.find((p) => p.side !== r.side); if (opp) { const cut = Math.min(opp.qty, r.qty), rest = cents(r.qty - cut), z = reduce(a, b, s, q, opp.id, cut, undefined, { slip, source }); return rest > EPS ? run(z, b, s, q, { ...r, qty: rest }, slip, source) : z; }
  const same = a.positions.find((p) => p.side === r.side), z = enter(a, b, s, q, same ? { ...r, sl: same.sl ?? r.sl, tp: same.tp } : r, slip); return { ...z, positions: net(z.positions) }; }
function enter(a: Account, b: Broker, s: Settings, q: Quote, r: Req, slip: number): Account { const d = dir(r.side), pv = val(b.n.pointValue), px = r.side === "long" ? q.ask : q.bid, c = costs(b, s, r.side, r.qty), commIn = cents(val(b.n.commission) * r.qty), feesIn = cents((val(b.n.exchangeFee) + val(b.n.clearingFee)) * r.qty); const p: Position = { id: uid(q.t), side: r.side, qty: r.qty, t: q.t, mid: q.mid, fill: cents(px + d * slip), sl: r.sl, tp: r.tp, commIn, feesIn, spreadIn: cents((px - q.mid) * d * pv * r.qty), slipIn: cents(slip * pv * r.qty), swap: 0, nights: 0, missing: c.missing }; return { ...a, balance: cents(a.balance - commIn - feesIn), positions: [...a.positions, p], lastT: Math.max(a.lastT, q.t) }; }
/** Abre a mercado ou deixa a ordem pendente. Volta a conta sem mexer quando algo bloqueia. */
export function submit(a: Account, b: Broker, s: Settings, q: Quote, r: Req, source = ""): { account: Account; plan: Plan } { const p = plan(a, b, s, q, r); if (!p.ok) return { account: a, plan: p }; if (r.at) { const o: Order = { id: uid(q.t), side: r.side, qty: r.qty, type: r.type ?? "limit", price: r.at, sl: r.sl, tp: r.tp, t: q.t }; return { account: { ...a, orders: [...a.orders, o], lastT: Math.max(a.lastT, q.t) }, plan: p }; } return { account: run(a, b, s, q, r, s.slip, source), plan: p }; }
/** Fecha. O saldo recebe só a diferença entre os preços executados e os custos de saída: os de entrada já saíram na abertura. */
export function close(a: Account, b: Broker, s: Settings, q: Quote, id: string, reason = "Fechada por você", o: { slip?: number; other?: number; source?: string } = {}): Account {
  const p = a.positions.find((x) => x.id === id); if (!p) return a; const d = dir(p.side), pv = val(b.n.pointValue), px = p.side === "long" ? q.bid : q.ask, sl = o.slip ?? s.slip, out = cents(px - d * sl), k = pv * p.qty, commOut = cents(val(b.n.commission) * p.qty), feesOut = cents((val(b.n.exchangeFee) + val(b.n.clearingFee)) * p.qty), other = o.other ?? 0;
  const gross = cents((q.mid - p.mid) * d * k), spread = cents(p.spreadIn + (q.mid - px) * d * k), slip = cents(p.slipIn + sl * k), comm = cents(p.commIn + commOut), fees = cents(p.feesIn + feesOut), balance = cents(a.balance + (out - p.fill) * d * k - commOut - feesOut - other);
  const t: Trade = { id: p.id, broker: b.id, market: b.market, side: p.side, qty: p.qty, t0: p.t, t1: q.t, in: p.fill, out, gross, spread, slip, comm, fees, swap: p.swap, other, net: cents(gross - spread - slip - comm - fees - p.swap - other), balance, reason, source: o.source ?? "", complete: !p.missing.length, done: Date.now() };
  return { ...a, balance, positions: a.positions.filter((x) => x.id !== id), trades: [...a.trades, t], lastT: Math.max(a.lastT, q.t) };
}
/** Muda stop e alvo de uma posição ou ordem. O stop pode ir para o lucro ou ser retirado, mas não pode ficar do lado já tocado. */
export function amend(a: Account, b: Broker, s: Settings, q: Quote, id: string, x: { sl?: number | null; tp?: number | null; price?: number }): { account: Account; error: string | null } {
  const p = a.positions.find((k) => k.id === id), o = p ? undefined : a.orders.find((k) => k.id === id), z = p ?? o; if (!z) return { account: a, error: "Essa posição já foi fechada." };
  const t = b.n.tick.v || 0.01, d = dir(z.side), price = o && x.price ? round(x.price, t) : o?.price, now = p ? (z.side === "long" ? q.bid : q.ask) : price!, sl = x.sl === undefined ? z.sl : x.sl === null ? null : round(x.sl, t), tp = x.tp === undefined ? z.tp : x.tp === null ? null : round(x.tp, t), err = (error: string) => ({ account: a, error });
  if (sl === null && o) return err("A ordem precisa de stop."); if (sl !== null && (!(sl > 0) || (now - sl) * d <= 0)) return err(`O stop de ${z.side === "long" ? "compra fica abaixo" : "venda fica acima"} do preço.`); if (tp !== null && (!(tp > 0) || (tp - now) * d <= 0)) return err(`O alvo de ${z.side === "long" ? "compra fica acima" : "venda fica abaixo"} do preço.`);
  if (o && (o.type === "limit" ? (z.side === "long" ? price! >= q.ask : price! <= q.bid) : z.side === "long" ? price! <= q.ask : price! >= q.bid)) return err("Nesse preço a ordem já teria disparado.");
  return { account: { ...a, positions: a.positions.map((k) => (k.id === id ? { ...k, sl, tp } : k)), orders: a.orders.map((k) => (k.id === id ? { ...k, sl, tp, price: price! } : k)) }, error: null };
}
/** Um preço novo: vira a noite, confere stop e alvo, dispara ordens pendentes e fecha por falta de margem. */
export function tick(a0: Account, b: Broker, s: Settings, q: Quote, source = ""): Account {
  let a = a0; if (!a.positions.length && !a.orders.length) return a.lastT >= q.t ? a : { ...a, lastT: q.t };
  if (a.lastT && q.t > a.lastT) {
    let turned = false; const ps = a.positions.map((p) => { const n = nights(Math.max(a.lastT, p.t), q.t); if (!n) return p; turned = true; const sw = (p.side === "long" ? b.n.swapLong : b.n.swapShort).v; if (sw === null) return { ...p, nights: p.nights + n, missing: [...new Set([...p.missing, "custo por noite"])] }; const v = cents(sw * p.qty * n); a = { ...a, balance: cents(a.balance - v) }; return { ...p, nights: p.nights + n, swap: cents(p.swap + v) }; });
    if (turned) { a = { ...a, positions: ps }; if (b.kind === "future") { const need = cents(ps.reduce((x, p) => x + (margin(b, p.qty, p.mid, true) ?? 0), 0)); if (need > status(a, b, s, q).own) { for (const p of ps) a = close(a, b, s, q, p.id, "Sem margem para a noite", { source, other: val(b.n.liquidationFee) }); a = note(a, q.t, `Fechada na virada: para a noite são exigidos ${usd(need)}.`); } } }
  }
  for (const p of a.positions) { const d = dir(p.side), out = p.side === "long" ? q.bid : q.ask; if (p.sl !== null && (out - p.sl) * d <= 0) a = close(a, b, s, q, p.id, "Stop", { source }); else if (p.tp !== null && (out - p.tp) * d >= 0) a = close(a, b, s, q, p.id, "Alvo", { slip: 0, source }); }
  for (const o of a.orders) { const px = o.side === "long" ? q.ask : q.bid, d = dir(o.side), hit = o.type === "limit" ? (px - o.price) * d <= 0 : (px - o.price) * d >= 0; if (!hit) continue; a = { ...a, orders: a.orders.filter((x) => x.id !== o.id) }; const r: Req = { side: o.side, qty: o.qty, sl: o.sl, tp: o.tp }, p = plan(a, b, o.type === "limit" ? { ...s, slip: 0 } : s, q, r); a = p.ok ? run(a, b, s, q, r, o.type === "limit" ? 0 : s.slip, source) : note(a, q.t, `Ordem cancelada ao chegar no preço: ${p.blocks[0]}`); }
  const st = status(a, b, s, q), so = b.n.stopOutPct.v; if (a.positions.length && so !== null && st.used > 0 && (st.own < (st.used * so) / 100 || st.own <= 0)) { for (const p of a.positions) a = close(a, b, s, q, p.id, "Falta de margem", { source, other: val(b.n.liquidationFee) }); a = note(a, q.t, "A corretora teria fechado as posições por falta de margem."); }
  return a.lastT >= q.t ? a : { ...a, lastT: q.t };
}
/** Preços justos em que algum stop, alvo ou ordem dispara. */
const triggers = (a: Account, sp: number): number[] => [...a.positions.flatMap((p) => [p.sl, p.tp].filter((x): x is number => x !== null).map((x) => x + (dir(p.side) * sp) / 2)), ...a.orders.map((o) => o.price - (dir(o.side) * sp) / 2)];
/** Vai de um preço a outro parando em cada disparo: dentro da vela o preço passa por todos os níveis. */
function walkTo(a0: Account, b: Broker, s: Settings, from: number, to: number, t: number, source: string): Account { let a = a0, at = from; const up = to > from, sp = spreadPts(b, s) ?? 0; for (let i = 0; i < 100; i++) { const next = triggers(a, sp).filter((x) => (up ? x > at + EPS && x < to : x < at - EPS && x > to)).sort((x, y) => (up ? x - y : y - x))[0]; if (next === undefined) break; at = cents(next); a = tick(a, b, s, quote(b, s, at, t), source); } return tick(a, b, s, quote(b, s, to, t), source); }
/** Velas inteiras: histórico, ou o que passou com a tela fechada. O salto entre velas é real, então a abertura entra direto. Dentro da vela vem primeiro o lado ruim para a posição. */
export function catchUp(a0: Account, b: Broker, s: Settings, cs: { t: number; o: number; h: number; l: number; c: number }[], source = ""): Account { let a = a0; for (const c of cs) { if (!a.positions.length && !a.orders.length) break; const t = Math.max(c.t, a.lastT); a = tick(a, b, s, quote(b, s, c.o, t), source); const long = a.positions.some((p) => p.side === "long") || (!a.positions.length && a.orders.some((o) => o.side === "long")); let at = c.o; for (const m of long ? [c.l, c.h, c.c] : [c.h, c.l, c.c]) { a = walkTo(a, b, s, at, m, t, source); at = m; } } return a; }

export interface Row { id: BrokerId; b: Broker; qty: number; perPt: number; cost: Costs; light: Light; margin: number | null; fits: boolean; why: string | null; be: number | null; bePts: number | null; gross: number; net: number | null; after: number | null; initial: number | null; costPerPt: number | null }
/** Mesma operação nas três, com o mesmo valor por ponto (até onde o volume mínimo e o incremento deixam). */
export function compare(bs: Broker[], s: Settings, o: { mid: number; perPt: number; side: Side; move: number; nights: number; mode?: "same" | "min" }): Row[] {
  return bs.map((b) => { const pv = val(b.n.pointValue), min = val(b.n.minQty), step = b.n.stepQty.v || min || 1, qty = o.mode === "min" ? min : pv ? Math.max(min, round(o.perPt / pv, step)) : min, k = pv * qty, c = costs(b, s, o.side, qty, o.nights), m = margin(b, qty, o.mid, b.kind === "future" && o.nights > 0), gross = cents(o.move * k), net = c.total === null ? null : cents(gross - c.total), entry = c.spread === null || c.fees === null || c.commIn === null ? null : cents(c.spread + c.slip + c.fees + c.commIn * 2), why = m === null ? "Margem desconhecida" : m + (entry ?? 0) > s.capital ? `Exige ${usd(m)} de margem${b.kind === "future" && o.nights > 0 ? " para a noite" : ""}` : net !== null && s.capital + net <= 0 ? "A perda zera a conta" : null, bePts = c.total === null || !k ? null : cents(c.total / k); return { id: b.id, b, qty, perPt: k, cost: c, light: light(c), margin: m, fits: !why, why, bePts, be: bePts === null ? null : cents(o.mid + dir(o.side) * bePts), gross, net, after: net === null ? null : cents(s.capital + net), initial: entry, costPerPt: bePts }; });
}
export type { Account, Broker, NumKey, Quote };
