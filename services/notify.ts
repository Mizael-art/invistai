import { getSupabase } from "@/lib/supabase/server";
import { isMarket } from "@/lib/cfd/markets";
import { setDemoHook } from "@/lib/broker/demo";
import { sendPush, vapidEnv } from "@/lib/push/send";
import type { DEvent } from "@/lib/demo/engine";

/** Notificações de trade, como nas corretoras: grava na central (sino) e envia push para os aparelhos do usuário. Nunca derruba o fluxo que chamou. */
export interface Note { kind: string; category: "market" | "account"; title: string; message: string; target?: string | null; tag?: string }
export async function notify(userId: string, n: Note): Promise<void> {
  const sb = await getSupabase(); const secret = process.env.BILLING_DB_SECRET; if (!sb || !secret) return;
  await sb.rpc("notify_user", { secret, p_user: userId, p_kind: n.kind, p_category: n.category, p_title: n.title, p_message: n.message, p_target: n.target ?? null });
  const v = vapidEnv(); if (!v) return;
  const { data } = await sb.rpc("push_list", { secret, p_user: userId });
  await Promise.all(((data ?? []) as { endpoint: string; p256dh: string; auth: string }[]).map(async (s) => {
    const r = await sendPush(s, { title: n.title, body: n.message, url: n.target ?? "/notificacoes", tag: n.tag ?? n.kind }, v);
    if (r === "gone") await sb.rpc("finder_push_gone", { secret, p_endpoint: s.endpoint });
  }));
}
export const safeNotify = (userId: string, n: Note) => notify(userId, n).catch(() => undefined);

const f = (v: number) => v.toLocaleString("pt-BR", { maximumFractionDigits: v >= 100 ? 2 : v >= 1 ? 4 : 8 });
const money = (v: number) => `${v >= 0 ? "+" : ""}${v.toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 })} USDT`;
const sideL = (s: string) => (s === "long" || s === "buy" ? "Long" : "Short");
/** Texto padrão dos eventos de conta (demo ou real). */
export function tradeNote(e: { kind: string; symbol: string; side: string; qty: number; price: number; pnl?: number | null }, demo: boolean): Note {
  const tag = demo ? " (demo)" : ""; const sym = e.symbol;
  const target = isMarket(sym) ? `/cfd?m=${sym}` : `/trade?s=${sym}`;
  switch (e.kind) {
    case "tp": return { kind: "trade_tp", category: "account", title: `Alvo atingido${tag} · ${sym}`, message: `${sideL(e.side)} ${sym} fechada no alvo a ${f(e.price)}. Resultado ${money(e.pnl ?? 0)}.`, target };
    case "sl": return { kind: "trade_sl", category: "account", title: `Stop executado${tag} · ${sym}`, message: `${sideL(e.side)} ${sym} fechada no stop a ${f(e.price)}. Resultado ${money(e.pnl ?? 0)}.`, target };
    case "liq": return { kind: "trade_liq", category: "account", title: `Posição liquidada${tag} · ${sym}`, message: `${sideL(e.side)} ${sym} liquidada a ${f(e.price)}. Resultado ${money(e.pnl ?? 0)}.`, target };
    case "closed": return { kind: "trade_closed", category: "account", title: `Posição fechada${tag} · ${sym}`, message: `${sym} fechada a ${f(e.price)}${e.pnl != null ? `. Resultado ${money(e.pnl)}` : ""}.`, target };
    default: return { kind: "order_filled", category: "account", title: `Ordem executada${tag} · ${sym}`, message: `${e.side === "buy" || e.side === "long" ? "Compra" : "Venda"} de ${f(e.qty)} ${sym.replace("USDT", "")} a ${f(e.price)}.`, target };
  }
}
// eventos da conta demo (execução, alvo, stop, liquidação) viram notificação
setDemoHook(async (userId: string, events: DEvent[]) => { for (const e of events.slice(0, 10)) await safeNotify(userId, tradeNote(e, true)); });
