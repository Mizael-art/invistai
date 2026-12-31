import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { AutoRefresh } from "@/features/claude/AutoRefresh";
import { COPY_ST } from "@/features/calls/VipAuto";
import { AutoPanel, type PanelConn } from "@/features/automatico/AutoPanel";
import { STRATEGIES, STRATEGY_NAME, type Strategy } from "@/lib/autoPanel";
import { clock } from "@/lib/format";
import { getSupabase } from "@/lib/supabase/server";
import { activeAccount, loadSnapshot } from "@/services/broker";
import { isAdmin } from "@/services/calls";
import { getEntitlements } from "@/services/subscription";
import { can } from "@/lib/plans";

export const metadata: Metadata = { title: "Automático — TRADEON" };
export const dynamic = "force-dynamic";
const EX: Record<string, string> = { bybit: "Bybit", binance: "Binance", demo: "Conta demo" };
/** Painel Automático: o cliente liga Calls VIP, Bot, Claude e IA 24h e o capital é dividido entre eles. */
export default async function Automatico() {
  const ent = await getEntitlements(); if (!ent) redirect("/login?next=%2Fautomatico"); const sb = await getSupabase(), admin = await isAdmin(), paid = can(ent.plan, "auto") || admin, uses = new Set((await activeAccount(ent.plan, admin)).conns.map((c) => c.id));
  const [a, b, t] = sb ? await Promise.all([sb.from("broker_connections").select("id,exchange,label,env,status,can_trade,permissions,trading_enabled,vip_auto,auto_capital").order("created_at"), sb.from("auto_choices").select("connection_id,strategy"), sb.from("vip_auto_trades").select("id,symbol,side,status,reason,strategy,call_id,connection_id,created_at").is("signal_id", null).order("created_at", { ascending: false }).limit(100)]) : [null, null, null];
  const bad = !a || !!a.error || !b || !!b.error, rows = bad ? [] : a.data ?? [];
  const conns: PanelConn[] = await Promise.all(rows.map(async (c) => { const ok = c.status === "active" && !!c.can_trade && c.permissions?.futuresTrade === true, s = ok ? await loadSnapshot(ent.user.id, c.id).catch(() => null) : null, mine = new Set((b?.data ?? []).filter((x) => x.connection_id === c.id).map((x) => x.strategy as Strategy)); if (c.vip_auto) mine.add("vip");
    return { id: c.id, name: `${c.exchange === "demo" ? c.label || EX.demo : EX[c.exchange] ?? c.exchange}${c.env === "testnet" ? " (testnet)" : ""}`, demo: c.exchange === "demo", ok, equity: s?.ok ? s.data.equityUsd ?? s.data.availableUsd : null, on: c.trading_enabled ? STRATEGIES.filter((k) => mine.has(k)) : [], capital: c.auto_capital === null || c.auto_capital === undefined ? null : Number(c.auto_capital) }; }));
  const log = (t?.data ?? []).filter((x) => uses.has(x.connection_id)).slice(0, 20);   // só da conta em uso
  return (<><AutoRefresh />
    <div className="page-h"><div><h1>Automático</h1><p className="mt" style={{ margin: "6px 0 0" }}>{paid ? "Ligue o que deve operar por você. Cada trade usa de 1% a 5% da conta." : "Calls VIP, Bot, Claude e IA 24h operando por você."}</p></div></div>
    {bad ? <p className="note" role="alert">Não foi possível carregar o painel agora. Tente de novo em um minuto.</p> : <AutoPanel conns={conns} paid={paid} />}
    {!bad && !!log.length && <section className="card" data-testid="ap-log"><h2 className="cv-h">Últimos trades</h2><ul className="va-l">{log.map((x) => <li key={x.id}><b>{x.call_id ? STRATEGY_NAME.vip : STRATEGY_NAME[x.strategy as Strategy] ?? "Automático"}</b> · {x.symbol.replace("USDT", "")} {x.side === "long" ? "Long" : "Short"} · {COPY_ST[x.status] ?? x.status} <span className="src">{clock(x.created_at, "pt")}</span>{x.reason && <span className="src va-r">{x.reason}</span>}</li>)}</ul></section>}
    <p className="src">Nenhum método tem lucro garantido e você pode perder o que colocar. Leia o <Link href="/termos">aviso de risco</Link>.</p>
  </>);
}
