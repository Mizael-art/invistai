import { getSupabase } from "@/lib/supabase/server";
import { accountSnapshot, BrokerError, type Exchange } from "@/lib/broker";
import { closePosition, preflight, query, send, setPositionTpSl } from "@/lib/broker/execute";
import type { Creds, OrderReq } from "@/lib/broker/types";
import { autoClientId, autoSize, type AutoCall } from "@/lib/vipAuto";
import { FIXED_MAX, shareOf, splitSize, STRATEGY_NAME, type Split, type Strategy } from "@/lib/autoPanel";
import { callContract } from "@/lib/callView";
import { decrypt, ORDER_ERR } from "@/services/broker";
import { botEx } from "@/services/tradebots";
import { safeNotify } from "@/services/notify";

/** Calls VIP automáticas: abre, ajusta o stop e fecha na conta de quem ligou. Chamado ao publicar/encerrar uma call e, por garantia, a cada minuto.
 *  Regras: margem isolada, stop sempre na corretora, uma ordem por call e conta, nunca sobre posição que o cliente já tenha no contrato. */
interface ConnRow { id: string; exchange: Exchange; env: "live" | "testnet"; key_enc: string; secret_enc: string; max_risk: number | string; ok?: boolean; split?: Split | null }
interface Trade { id: string; symbol: string; side: "long" | "short"; status: string; client_id: string; qty: number | null; stop_loss: number | null; attempts: number; created_at: string }
interface OpenJob { user_id: string; conn: ConnRow; call: Record<string, unknown> }
interface LiveJob extends OpenJob { trade: Trade; auto: boolean }
export const MAX_TRIES = 10;
/** O mesmo executor serve às calls VIP, ao Scalp e ao painel Automático (bot, Claude e IA 24h; os três só na demo): muda a origem, os textos e a folga de preço na entrada. */
const KINDS = { vip: { load: "vip_auto_load", claim: "vip_auto_claim", tag: "vip", name: "Call", target: "/calls", drift: undefined, closed: "Fechada junto com a call.", by: "quando a equipe encerrar a call" }, scalp: { load: "scalp_auto_load", claim: "scalp_auto_claim", tag: "scp", name: "Scalp", target: "/scalp", drift: 0.5, closed: "Fechada junto com o robô.", by: "junto com o robô" }, auto: { load: "auto_load", claim: "auto_claim", tag: "aut", name: "Automático", target: "/automatico", drift: undefined, closed: "Fechada junto com o método.", by: "junto com o método" } } as const;
export type CopyKind = keyof typeof KINDS;
type Call = AutoCall & { market: "crypto_futures"; frac: number | null; strategy?: Strategy };
const numCall = (c: Record<string, unknown>): Call => { const n = (k: string) => (c[k] === null || c[k] === undefined ? null : Number(c[k])); return { ...c, direction: c.direction ?? c.side, market: "crypto_futures", entry: n("entry"), stop: n("stop"), tp1: n("tp1"), tp2: n("tp2"), tp3: n("tp3"), tp4: n("tp4"), frac: n("frac"), leverage: n("leverage") ?? (c.robot ? 50 : null) } as unknown as Call; };
const say = (code: string) => ORDER_ERR[code] ?? code, codeOf = (e: unknown) => (e instanceof BrokerError ? e.code : "unavailable");
const f = (v: number) => v.toLocaleString("pt-BR", { maximumSignificantDigits: 6 });

export async function runVipAuto(budgetMs = 20_000, kind: CopyKind = "vip"): Promise<number> {
  const K = KINDS[kind];
  const sb = await getSupabase(), secret = process.env.BILLING_DB_SECRET; if (!sb || !secret) return -1;
  const { data, error } = await sb.rpc(K.load, { secret }); if (error || !data) return -1;
  const t0 = Date.now(), d = data as { open: OpenJob[]; live: LiveJob[] }; let n = 0;
  const save = (id: string, p: Record<string, unknown>) => sb.rpc("vip_auto_save", { secret, p_id: id, p });
  const tell = (u: string, title: string, message: string) => safeNotify(u, { kind: "vip_auto", category: "account", title, message, target: K.target });

  const label = (c: Call) => (c.strategy ? STRATEGY_NAME[c.strategy] : K.name);

  async function open(j: OpenJob) {
    const call = numCall(j.call), name = label(call), symbol = callContract(call); if (!symbol) return;
    let c: Creds; try { c = decrypt(j.user_id, j.conn); } catch { return; }                 // cofre fora: tenta de novo no próximo minuto
    const clientId = autoClientId(call.id, j.conn.id, "a", K.tag), claim = async () => { const r = await sb!.rpc(K.claim, { secret, p_conn: j.conn.id, p_call: call.id, p_client: clientId, p_symbol: symbol, p_side: call.direction, p_sl: call.stop, p_tp: null }); return r.error ? null : (r.data as string | null); };
    const skip = async (reason: string) => { const id = await claim(); if (!id) return; await save(id, { status: "skipped", reason }); await tell(j.user_id, `${name}: trade não aberto · ${symbol}`, reason); };
    let mark: number | null, snap, rules; const ex = botEx(j.conn.exchange, c);
    try { [mark, rules, snap] = await Promise.all([ex.mark(symbol), ex.rules(symbol), accountSnapshot(j.conn.exchange, c)]); } catch (e) { const k = codeOf(e); if (["invalid_key", "withdraw_enabled", "permission_denied", "ip_not_allowed"].includes(k)) await skip(say(k)); return; }
    if (snap.errors.some((e) => e.section === "positions")) return;                          // sem ler as posições não arrisca
    if (!rules) return skip("Contrato indisponível nesta corretora."); if (!mark) return;
    if (snap.positions.some((p) => p.symbol === symbol && p.market !== "Spot" && p.size > 0)) return skip("Você já tinha uma posição aberta neste contrato.");
    const split = j.conn.split, equity = snap.equityUsd ?? snap.availableUsd; if (split && equity === null) return;
    const s = split ? splitSize({ call, mark, equity: equity!, available: snap.availableUsd, split, rules, maxDrift: K.drift }) : autoSize({ call, mark, available: snap.availableUsd, maxRisk: Number(j.conn.max_risk), maxLeverage: rules.maxLeverage, maxDrift: K.drift }); if (!s.ok) return skip(s.reason);
    const req: OrderReq = { clientId, symbol, side: call.direction, type: "market", qty: s.qty, price: null, stopLoss: call.stop, takeProfit: s.tp, leverage: s.leverage } as OrderReq;
    let chk; try { chk = await preflight(j.conn.exchange, c, req, { maxRiskUsd: split ? Math.max(shareOf(equity!, split), FIXED_MAX) : Number(j.conn.max_risk), maxLeverage: 50 }); } catch { return; }
    if (!chk.ok) return skip(say(chk.reason));
    const id = await claim(); if (!id) return;                                              // outro processo já pegou
    const r = await send(j.conn.exchange, c, chk.plan);
    if (r.status === "rejected") { await save(id, { status: "error", reason: say(r.error ?? "unavailable") }); await tell(j.user_id, `${name}: trade não aberto · ${symbol}`, `A corretora recusou a ordem: ${say(r.error ?? "unavailable")}`); return; }
    if (r.status === "unknown") return;                                                     // fica "opening": o próximo ciclo confere pelo nosso ID
    await opened(j, id, symbol, call, c, r.filledQty || chk.plan.qty, r.avgPrice ?? mark, r.protection === "failed");
  }
  async function opened(j: OpenJob, id: string, symbol: string, call: Call, c: Creds, qty: number, avg: number, noStop: boolean) {
    if (noStop) {                                                                           // sem stop na corretora não fica aberta
      const x = await closePosition(j.conn.exchange, c, symbol, call.direction, qty, qty, autoClientId(call.id, j.conn.id, "f", K.tag)).catch(() => null), ok = x && (x.status === "filled" || x.status === "accepted");
      await save(id, { status: ok ? "error" : "closing", qty, avg_price: avg, reason: "A corretora não aceitou o stop, então a posição foi fechada." }); await tell(j.user_id, `Posição fechada por segurança · ${symbol}`, ok ? "A corretora não aceitou o stop, então fechamos a posição." : "A corretora não aceitou o stop. Estamos tentando fechar; confira a posição na corretora."); return;
    }
    await save(id, { status: "open", qty, avg_price: avg, stop_loss: call.stop });
    await tell(j.user_id, `${label(call)}: trade aberto na sua conta · ${symbol}`, `${call.direction === "long" ? "Long" : "Short"} de US$ ${(qty * avg).toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 })} a ${f(avg)}, stop em ${f(call.stop)}. Fecha ${K.by}.`);
  }
  async function live(j: LiveJob) {
    const call = numCall(j.call), t = j.trade, symbol = t.symbol, ended = call.status === "closed" || call.status === "canceled";
    if ((!j.auto || j.conn.ok === false) && t.status === "open") { if (ended) await save(t.id, { status: "closed", reason: "Automático desligado: a posição ficou com você." }); return; }
    let c: Creds; try { c = decrypt(j.user_id, j.conn); } catch { return; }
    if (t.status === "opening") {
      let q; try { q = await query(j.conn.exchange, c, symbol, t.client_id); } catch { return; }
      if (!q || q.status === "rejected" || q.status === "cancelled") { await save(t.id, { status: "error", reason: "A corretora não recebeu a ordem." }); return; }
      await opened(j, t.id, symbol, call, c, Number(q.filledQty ?? 0) || Number(t.qty ?? 0), q.avgPrice ?? call.entry, q.protection === "failed"); return;
    }
    let snap; try { snap = await accountSnapshot(j.conn.exchange, c); } catch (e) { return retry(j, codeOf(e)); }
    if (snap.errors.some((e) => e.section === "positions")) return retry(j, "unavailable"); // sem ler as posições não dá para concluir que fechou
    const pos = snap.positions.find((p) => p.symbol === symbol && p.market !== "Spot" && p.size > 0 && p.side === t.side);
    if (!pos) { await save(t.id, { status: "closed", reason: "Já estava fechada (stop, alvo ou por você)." }); return; }
    if (!ended && t.status === "open") {                                                    // a equipe mudou o stop da call
      const r = await setPositionTpSl(j.conn.exchange, c, pos, pos.tp ?? null, call.stop).catch(() => null); if (r?.ok) { await save(t.id, { stop_loss: call.stop }); if (kind !== "auto") await tell(j.user_id, `Stop atualizado · ${symbol}`, `Novo stop em ${f(call.stop)}.`); } else await save(t.id, { stop_loss: call.stop, reason: "Não foi possível mudar o stop; o anterior continua valendo." }); return;
    }
    const qty = Math.min(pos.size, Number(t.qty) || pos.size), r = await closePosition(j.conn.exchange, c, symbol, pos.side, qty, pos.size, `${autoClientId(call.id, j.conn.id, "f", K.tag)}${t.attempts || ""}`.slice(0, 36));
    if (r.status === "filled" || r.status === "accepted" || r.status === "partially_filled") { await save(t.id, { status: "closed", exit_price: r.avgPrice, reason: K.closed }); await tell(j.user_id, `${label(call)}: trade encerrado na sua conta · ${symbol}`, `A posição foi fechada${r.avgPrice ? ` a ${f(r.avgPrice)}` : ""}.`); return; }
    await retry(j, r.error ?? "unavailable");
  }
  async function retry(j: LiveJob, code: string) {
    const last = j.trade.attempts + 1 >= MAX_TRIES; await save(j.trade.id, { status: last ? "error" : "closing", retry: true, reason: `Falha ao fechar: ${say(code)}` });
    if (last || j.trade.attempts === 0) await tell(j.user_id, `Confira sua posição · ${j.trade.symbol}`, last ? "Não conseguimos fechar a posição depois de várias tentativas. Feche na corretora; o stop continua lá." : "O trade foi encerrado, mas a corretora não confirmou o fechamento. Vamos tentar de novo a cada minuto.");
  }
  // fechar vem antes de abrir; usuários em paralelo, sem passar do tempo
  for (const [jobs, run] of [[d.live, live], [d.open, open]] as [OpenJob[], (j: never) => Promise<void>][]) { const q = [...jobs]; await Promise.all(Array.from({ length: 5 }, async () => { for (let j; (j = q.shift()); ) { if (Date.now() - t0 > budgetMs) return; try { await run(j as never); n++; } catch { /* o próximo ciclo tenta de novo */ } } })); }
  return n;
}
