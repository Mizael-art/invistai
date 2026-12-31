import { after } from "next/server";
import { dayResults, weekTrades } from "@/lib/community";
import { rateLimit } from "@/lib/rateLimit";
import { getSupabase } from "@/lib/supabase/server";
import { accountSnapshot, BrokerError, closedHistory, type AccountSnapshot, type Exchange } from "@/lib/broker";
import { open } from "@/lib/broker/vault";
import type { Creds, Env, OrderReq, OrderResult, Permissions } from "@/lib/broker/types";
import { adjustPositionMargin, cancel as exCancel, cancelById, closePosition, closePositionLimit, partialProtect, preflight, query as exQuery, send, setPositionLeverage, setPositionTpSl, setPositionTrailing } from "@/lib/broker/execute";
import { cookies } from "next/headers";
import "@/services/notify";   // liga os avisos da conta demo
import { can, DEMO_MAX, type PlanId } from "@/lib/plans";

/** Leitura das conexões do usuário (metadados via RLS) e do estado da conta na corretora (credenciais só no servidor). */
export interface Conn { id: string; exchange: Exchange; label: string; key_hint: string; permissions: Partial<Permissions>; can_trade: boolean; ip_restricted: boolean; bots_allowed: boolean; env: "live" | "testnet"; trading_enabled: boolean; max_order_risk_usd: number; max_orders_day: number; max_leverage: number; status: "active" | "invalid"; last_error: string | null; last_checked_at: string | null; created_at: string }
export const CONN_COLS = "id,exchange,label,key_hint,permissions,can_trade,ip_restricted,bots_allowed,env,trading_enabled,max_order_risk_usd,max_orders_day,max_leverage,status,last_error,last_checked_at,created_at";
export async function listConnections(): Promise<Conn[] | null> {
  const sb = await getSupabase(); if (!sb) return null;
  const { data, error } = await sb.from("broker_connections").select(CONN_COLS).order("created_at", { ascending: true }); return error ? null : (data as Conn[]);
}
export const EX_NAME: Record<Exchange, string> = { bybit: "Bybit", binance: "Binance", demo: "Conta demo" };
/** Conta ativa (como trocar de conta na corretora): "real" usa as conexões Bybit/Binance (planos Pro e Max); "demo" usa a conta demo (todos os planos).
 *  Várias demos: o cookie iv_demo diz qual está em uso; quem baixa de plano fica com as mais antigas liberadas (as outras continuam guardadas).
 *  Cookie iv_acct; sem escolha, quem não tem o plano com corretora e já tem demo cai na demo. */
export type AcctMode = "real" | "demo";
export async function activeAccount(plan: PlanId, admin: boolean): Promise<{ mode: AcctMode; conns: Conn[]; demo: Conn | null; demos: Conn[]; demoMax: number; real: Conn[]; realAllowed: boolean }> {
  const all = (await listConnections()) ?? []; const demos = all.filter((c) => c.exchange === "demo"), demoMax = admin ? 5 : DEMO_MAX[plan], jar = await cookies(), want = jar.get("iv_demo")?.value, open = demos.slice(0, demoMax), demo = open.find((c) => c.id === want) ?? open[0] ?? null; const real = all.filter((c) => c.exchange !== "demo");
  const realAllowed = can(plan, "broker_api") || admin; const ck = jar.get("iv_acct")?.value;
  const mode: AcctMode = ck === "demo" && demo ? "demo" : ck === "real" || !demo ? "real" : realAllowed ? "real" : "demo";
  return { mode, conns: mode === "demo" ? (demo ? [demo] : []) : realAllowed ? real : [], demo, demos, demoMax, real, realAllowed };
}
/** Chave do estado de uma conta demo: a primeira usa o id da pessoa, as outras o da própria conexão. */
export const demoKey = (userId: string, c: Pick<Conn, "id" | "key_hint">) => (c.key_hint === "DEMO" ? userId : c.id);
/** Dados do seletor de conta (Conta real ↔ Conta demo). */
export async function acctInfo(userId: string, a: Awaited<ReturnType<typeof activeAccount>>) {
  const { demoEquity } = await import("@/lib/broker/demo"); const eq = await Promise.all(a.demos.map((c) => demoEquity(demoKey(userId, c)))), k = a.demos.findIndex((c) => c.id === a.demo?.id), d = k >= 0 ? eq[k] : null; const r = a.real[0];
  return { mode: a.mode, realAllowed: a.realAllowed, realLabel: r ? `${EX_NAME[r.exchange]}${r.label ? ` · ${r.label}` : ""}` : null, demo: { exists: !!a.demo, equity: d?.equity ?? null, start: d?.start ?? null, max: a.demoMax, list: a.demos.map((c, i) => ({ id: c.id, label: c.label || "Conta demo", equity: eq[i]?.equity ?? null, on: c.id === a.demo?.id, locked: i >= a.demoMax })) } };
}
/** Rotas de ordens: plano com corretora, admin, ou a própria conta demo. */
export async function brokerAllowed(plan: PlanId, admin: () => Promise<boolean>, connId: string): Promise<boolean> {
  if (can(plan, "broker_api")) return true;
  const c = ((await listConnections()) ?? []).find((x) => x.id === connId); if (c?.exchange === "demo") return true;
  return admin();
}
/** Robôs: na demo, todos; na conta real, PRO e MAX (ou admin). O banco repete a checagem em tb_create. */
export async function botsAllowed(plan: PlanId, admin: () => Promise<boolean>, connId: string): Promise<boolean> {
  if (can(plan, "bots")) return true;
  const c = ((await listConnections()) ?? []).find((x) => x.id === connId); if (c?.exchange === "demo") return true;
  return admin();
}
export const aad = (userId: string, ex: Exchange) => `${userId}:${ex}`;
interface CredRow { exchange: Exchange; env: Env; key_enc: string; secret_enc: string; trading_enabled: boolean; max_order_risk_usd: number | string; max_orders_day: number; max_leverage: number; status: string; can_trade: boolean }
export const decrypt = (userId: string, row: Pick<CredRow, "key_enc" | "secret_enc" | "exchange" | "env">): Creds => ({ apiKey: open(row.key_enc, aad(userId, row.exchange)), apiSecret: open(row.secret_enc, aad(userId, row.exchange)), env: row.env ?? "live" });
/** Guarda o resultado por dia para o perfil da comunidade (só de quem participa; o banco confere). Depois da resposta, no máximo a cada 5 minutos. */
function saveResults(userId: string, id: string, row: { exchange: string; env?: string }, snap: AccountSnapshot) {
  const secret = process.env.BILLING_DB_SECRET, days = dayResults(snap); if (!secret || !days.length || !rateLimit(`cm:res:${userId}:${id}`, 1, 300_000)) return;
  try { after(async () => { try { const sb = await getSupabase(); await sb?.rpc("community_results_save", { secret, p_source: row.exchange === "demo" || row.env === "testnet" ? "demo" : "real", p_conn: id, p_days: days, p_trades: weekTrades(snap.closedPnl) }); } catch { /* o saldo não depende disto */ } }); } catch { /* fora de um pedido */ }
}
export async function loadSnapshot(userId: string, id: string): Promise<{ ok: true; data: AccountSnapshot } | { ok: false; code: string }> {
  const sb = await getSupabase(); const secret = process.env.BILLING_DB_SECRET; if (!sb || !secret) return { ok: false, code: "unavailable" };
  const { data, error } = await sb.rpc("broker_credentials", { secret, p_id: id }); const row = Array.isArray(data) ? data[0] : null;
  if (error || !row) return { ok: false, code: "not_found" };
  let creds;
  try { creds = decrypt(userId, row); } catch { return { ok: false, code: "vault_unavailable" }; }
  try {
    const snap = await accountSnapshot(row.exchange, creds);
    await sb.rpc("broker_mark", { secret, p_id: id, p_status: "active", p_permissions: snap.permissions, p_error: null });
    saveResults(userId, id, row, snap);
    return { ok: true, data: snap };
  } catch (e) {
    const code = e instanceof BrokerError ? e.code : "unavailable";
    if (["invalid_key", "withdraw_enabled", "read_disabled", "permission_denied"].includes(code)) await sb.rpc("broker_mark", { secret, p_id: id, p_status: "invalid", p_permissions: null, p_error: code });
    return { ok: false, code };
  }
}

/** Trades fechados em `days` dias. Só leitura; a validade da chave é conferida pelo loadSnapshot, que a tela chama junto. */
export async function loadClosed(userId: string, id: string, days: number): Promise<Awaited<ReturnType<typeof closedHistory>> | null> {
  const sb = await getSupabase(), secret = process.env.BILLING_DB_SECRET; if (!sb || !secret) return null; const { data, error } = await sb.rpc("broker_credentials", { secret, p_id: id }), row = Array.isArray(data) ? data[0] : null; if (error || !row) return null;
  try { return await closedHistory(row.exchange, decrypt(userId, row), days); } catch { return null; }
}

// ------------------------------------------------------------------ ordens
export const ORDER_COLS = "id,connection_id,exchange,env,source,symbol,side,order_type,qty,price,stop_loss,take_profit,leverage,est_loss_usd,status,exchange_order_id,avg_price,filled_qty,protection,error,created_at,updated_at";
export interface OrderRec { id: string; connection_id: string | null; exchange: Exchange; env: Env; source: "site" | "radar"; symbol: string; side: "long" | "short"; order_type: "market" | "limit"; qty: number; price: number | null; stop_loss: number | null; take_profit: number | null; leverage: number; est_loss_usd: number; status: string; exchange_order_id: string | null; avg_price: number | null; filled_qty: number | null; protection: string | null; error: string | null; created_at: string; updated_at: string }
/** Ordens enviadas por uma ou mais contas. Cada conta mostra só as próprias. */
export async function listOrders(connIds: string[], limit = 50): Promise<OrderRec[] | null> {
  if (!connIds.length) return [];
  const sb = await getSupabase(); if (!sb) return null;
  const { data, error } = await sb.from("broker_orders").select(ORDER_COLS).in("connection_id", connIds).order("created_at", { ascending: false }).limit(limit); return error ? null : (data as OrderRec[]);
}
/** Erros de negócio com mensagem pronta para o usuário (o resto vira "unavailable"). */
export const ORDER_ERR: Record<string, string> = {
  trading_disabled: "O envio de ordens está desligado nesta conexão. Ative em Minha corretora → Envio de ordens.",
  not_isolated: "Adicionar ou retirar margem só vale para posição em margem isolada.",
  trade_permission_required: "A chave não tem permissão de negociar futuros. Crie uma chave com 'Contratos/Futuros' (sem saque) e reconecte.",
  isolated_blocked: "O TRADEON só opera em margem isolada, e sua conta está em cruzada com posição ou ordem aberta. Feche ou cancele o que está aberto, ou mude para isolada na corretora, e tente de novo.", 
  risk_limit: "A perda estimada no stop passa do seu limite por ordem.", leverage_limit: "A alavancagem passa do seu limite (ou do máximo do contrato).",
  daily_limit: "Limite de ordens do dia atingido.", symbol_unavailable: "Contrato indisponível nesta corretora.", price_unavailable: "Sem preço da corretora agora. Tente de novo.",
  stop_crossed: "O preço já passou do stop — o setup perdeu a validade.", stop_wrong_side: "O stop está do lado errado da entrada.", target_wrong_side: "O alvo está do lado errado da entrada.",
  below_min_qty: "Quantidade abaixo do mínimo do contrato (aumente o risco ou escolha outro ativo).", below_min_notional: "Valor da ordem abaixo do mínimo da corretora.",
  price_far: "Preço limite muito distante do preço atual.", invalid_price: "Preço inválido.", withdraw_enabled: "A chave tem permissão de saque — envio bloqueado.", invalid_key: "A corretora recusou a chave.",
  ip_not_allowed: "A corretora bloqueou o IP. Chaves com restrição de IP não funcionam no site.", permission_denied: "A corretora recusou a permissão desta chave.", rate_limited: "Muitas requisições. Aguarde um instante.",
  not_cancellable: "Esta ordem não está aberta na corretora.", cancel_rejected: "A corretora recusou o cancelamento.", plan_required: "Envio de ordens é dos planos Pro e Max.", invalid: "Dados da ordem inválidos.",
  no_position: "Não há posição aberta neste contrato.", conflict: "ID de ordem já usado.", not_found: "Conexão não encontrada.", vault_unavailable: "Cofre de credenciais indisponível no servidor.", unavailable: "A corretora não respondeu agora.",
};
export interface OrderView { id: string; status: OrderResult["status"] | "pending"; exchangeOrderId: string | null; error: string | null; existing?: boolean; estLossUsd?: number; avgPrice?: number | null; filledQty?: number | null; protection?: string | null; env?: Env }
type R<T> = { ok: true; data: T } | { ok: false; code: string };
export async function creds(userId: string, connId: string): Promise<R<{ row: CredRow; c: Creds; sb: NonNullable<Awaited<ReturnType<typeof getSupabase>>>; secret: string }>> {
  const sb = await getSupabase(); const secret = process.env.BILLING_DB_SECRET; if (!sb || !secret) return { ok: false, code: "unavailable" };
  const { data, error } = await sb.rpc("broker_credentials", { secret, p_id: connId }); const row = (Array.isArray(data) ? data[0] : null) as CredRow | null;
  if (error || !row) return { ok: false, code: "not_found" };
  try { return { ok: true, data: { row, c: decrypt(userId, row), sb, secret } }; } catch { return { ok: false, code: "vault_unavailable" }; }
}
const dbCode = (m: string) => Object.keys(ORDER_ERR).find((k) => m.includes(k)) ?? "unavailable";
/** Fluxo completo: checa na corretora → registra (idempotente, com limites no banco) → envia → reconcilia → grava o resultado. */
export async function placeOrder(userId: string, connId: string, o: OrderReq, source: "site" | "radar"): Promise<R<OrderView>> {
  const k = await creds(userId, connId); if (!k.ok) return k; const { row, c, sb, secret } = k.data;
  if (!row.trading_enabled) return { ok: false, code: "trading_disabled" };
  // Repetição do mesmo pedido (duplo clique, rede): devolve o que já existe, sem consultar nem enviar de novo.
  const { data: prev } = await sb.from("broker_orders").select("id,status,exchange_order_id,error").eq("client_order_id", o.clientId).maybeSingle();
  if (prev) return { ok: true, data: { id: prev.id, status: prev.status, exchangeOrderId: prev.exchange_order_id, error: prev.error, existing: true } };
  let chk;
  try { chk = await preflight(row.exchange, c, o, { maxRiskUsd: Number(row.max_order_risk_usd), maxLeverage: row.max_leverage }); }
  catch (e) { const code = e instanceof BrokerError ? e.code : "unavailable"; if (["invalid_key", "withdraw_enabled"].includes(code)) await sb.rpc("broker_mark", { secret, p_id: connId, p_status: "invalid", p_permissions: null, p_error: code }); return { ok: false, code }; }
  if (!chk.ok) return { ok: false, code: chk.reason };
  const p = chk.plan;
  const b = await sb.rpc("broker_order_begin", { secret, p_conn: connId, p_client_id: o.clientId, p_source: source, p_symbol: p.req.symbol, p_side: p.req.side, p_type: p.req.type, p_qty: p.qty, p_price: p.req.price,
    p_sl: p.req.stopLoss, p_tp: p.req.takeProfit, p_leverage: p.req.leverage, p_est_loss: Number(p.estLoss.toFixed(4)) });
  if (b.error) return { ok: false, code: dbCode(b.error.message) };
  const reg = (Array.isArray(b.data) ? b.data[0] : b.data) as { id: string; existing: boolean; status: string; exchange_order_id: string | null; error: string | null };
  if (reg.existing) return { ok: true, data: { id: reg.id, status: reg.status as OrderView["status"], exchangeOrderId: reg.exchange_order_id, error: reg.error, existing: true } };
  const res = await send(row.exchange, c, p);
  await sb.rpc("broker_order_update", { secret, p_id: reg.id, p_status: res.status, p_exchange_order_id: res.exchangeOrderId, p_avg: res.avgPrice, p_filled: res.filledQty, p_protection: res.protection, p_error: res.error });
  return { ok: true, data: { id: reg.id, status: res.status, exchangeOrderId: res.exchangeOrderId, error: res.error, estLossUsd: p.estLoss, avgPrice: res.avgPrice, filledQty: res.filledQty, protection: res.protection, env: row.env } };
}
interface OrderRow { id: string; connection_id: string | null; client_order_id: string; symbol: string; status: string }
async function orderRow(orderId: string): Promise<OrderRow | null> {
  const sb = await getSupabase(); if (!sb) return null;
  const { data } = await sb.from("broker_orders").select("id,connection_id,client_order_id,symbol,status").eq("id", orderId).maybeSingle(); return (data as OrderRow) ?? null;
}
/** Reconciliação: consulta a ordem na corretora pelo nosso ID e atualiza o registro. */
export async function syncOrder(userId: string, orderId: string): Promise<R<OrderView>> {
  const o = await orderRow(orderId); if (!o || !o.connection_id) return { ok: false, code: "not_found" };
  const k = await creds(userId, o.connection_id); if (!k.ok) return k; const { row, c, sb, secret } = k.data;
  let q; try { q = await exQuery(row.exchange, c, o.symbol, o.client_order_id); } catch (e) { return { ok: false, code: e instanceof BrokerError ? e.code : "unavailable" }; }
  const st = q ? q.status : o.status === "unknown" || o.status === "pending" ? "rejected" : o.status;
  const err = q ? q.error : o.status === "unknown" || o.status === "pending" ? "a corretora não recebeu esta ordem" : null;
  await sb.rpc("broker_order_update", { secret, p_id: o.id, p_status: st, p_exchange_order_id: q?.exchangeOrderId ?? null, p_avg: q?.avgPrice ?? null, p_filled: q?.filledQty ?? null, p_protection: null, p_error: err });
  return { ok: true, data: { id: o.id, status: st as OrderView["status"], exchangeOrderId: q?.exchangeOrderId ?? null, error: err, avgPrice: q?.avgPrice ?? null, filledQty: q?.filledQty ?? null } };
}
export async function cancelOrder(userId: string, orderId: string): Promise<R<OrderView>> {
  const o = await orderRow(orderId); if (!o || !o.connection_id) return { ok: false, code: "not_found" };
  if (!["accepted", "partially_filled", "unknown"].includes(o.status)) return { ok: false, code: "not_cancellable" };
  const k = await creds(userId, o.connection_id); if (!k.ok) return k; const { row, c } = k.data;
  try { await exCancel(row.exchange, c, o.symbol, o.client_order_id); } catch (e) { return { ok: false, code: e instanceof BrokerError ? e.code : "cancel_rejected" }; }
  return syncOrder(userId, orderId);
}

/** Fecha posição (total/parcial) com reduceOnly. Revalida com a posição ATUAL da corretora: nunca vende mais do que existe. */
export async function closeBrokerPosition(userId: string, connId: string, symbol: string, fraction: number, clientId: string, limitPrice: number | null = null): Promise<R<OrderView>> {
  const k = await creds(userId, connId); if (!k.ok) return k; const { row, c } = k.data;
  if (!row.trading_enabled) return { ok: false, code: "trading_disabled" };
  let snap; try { snap = await accountSnapshot(row.exchange, c); } catch (e) { return { ok: false, code: e instanceof BrokerError ? e.code : "unavailable" }; }
  const pos = snap.positions.find((p) => p.symbol === symbol && p.market !== "Spot");
  if (!pos || !(pos.size > 0)) return { ok: false, code: "no_position" };
  const res = limitPrice ? await closePositionLimit(row.exchange, c, { symbol, side: pos.side, size: pos.size }, pos.size * fraction, limitPrice, clientId)
    : await closePosition(row.exchange, c, symbol, pos.side, pos.size * fraction, pos.size, clientId);
  return { ok: true, data: { id: clientId, status: res.status, exchangeOrderId: res.exchangeOrderId, error: res.error, avgPrice: res.avgPrice, filledQty: res.filledQty, env: row.env } };
}
export async function cancelExchangeOrder(userId: string, connId: string, symbol: string, orderId: string): Promise<R<{ ok: true }>> {
  const k = await creds(userId, connId); if (!k.ok) return k; const { row, c } = k.data;
  if (!row.trading_enabled) return { ok: false, code: "trading_disabled" };
  try { await cancelById(row.exchange, c, symbol, orderId); return { ok: true, data: { ok: true } }; }
  catch (e) { return { ok: false, code: e instanceof BrokerError ? e.code : "cancel_rejected" }; }
}

/** TP/SL ou trailing stop da posição aberta (posição atual lida na corretora antes). */
export type PosAction = { kind: "tpsl"; tp: number | null; sl: number | null } | { kind: "trailing"; dist: number | null; activation: number | null } | { kind: "leverage"; leverage: number }
  | { kind: "margin"; amount: number } | { kind: "partial"; tp: number | null; sl: number | null; fraction: number; clientId: string };
export async function protectPosition(userId: string, connId: string, symbol: string, a: PosAction): Promise<R<{ ok: true }>> {
  const k = await creds(userId, connId); if (!k.ok) return k; const { row, c } = k.data;
  if (!row.trading_enabled) return { ok: false, code: "trading_disabled" };
  let snap; try { snap = await accountSnapshot(row.exchange, c); } catch (e) { return { ok: false, code: e instanceof BrokerError ? e.code : "unavailable" }; }
  const pos = snap.positions.find((p) => p.symbol === symbol && p.market !== "Spot"); if (!pos || !(pos.size > 0)) return { ok: false, code: "no_position" };
  try {
    if (a.kind === "partial") {
      const q = pos.size * a.fraction; const out = [];
      if (a.tp) out.push(await partialProtect(row.exchange, c, pos, "tp", a.tp, q, `${a.clientId.slice(0, 30)}t`));
      if (a.sl) out.push(await partialProtect(row.exchange, c, pos, "sl", a.sl, q, `${a.clientId.slice(0, 30)}s`));
      const bad = out.find((x) => x.status === "rejected"); return bad ? { ok: false, code: bad.error ?? "rejected" } : { ok: true, data: { ok: true } };
    }
    const r = a.kind === "tpsl" ? await setPositionTpSl(row.exchange, c, pos, a.tp, a.sl) : a.kind === "trailing" ? await setPositionTrailing(row.exchange, c, pos, a.dist, a.activation)
      : a.kind === "leverage" ? await setPositionLeverage(row.exchange, c, pos, a.leverage, row.max_leverage) : await adjustPositionMargin(row.exchange, c, pos, a.amount);
    return r.ok ? { ok: true, data: { ok: true } } : { ok: false, code: r.reason };
  } catch (e) { return { ok: false, code: e instanceof BrokerError ? e.code : "unavailable" }; }
}
/** Tipo da conta de uma conexão do usuário (real, testnet ou demo) — para 2FA e histórico. */
export async function connAccount(connId: string): Promise<"real" | "demo" | "testnet" | null> {
  const c = ((await listConnections()) ?? []).find((x) => x.id === connId); return !c ? null : c.exchange === "demo" ? "demo" : c.env === "testnet" ? "testnet" : "real";
}
