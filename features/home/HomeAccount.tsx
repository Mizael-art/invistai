import { getEntitlements } from "@/services/subscription";
import { isAdmin } from "@/services/calls";
import { listConnections, loadSnapshot } from "@/services/broker";
import { can } from "@/lib/plans";
import { clock, type Lang } from "@/lib/format";
import { BalanceBox } from "./BalanceBox";

/** Saldo no topo do Início (dados da corretora conectada). */
export async function HomeAccount({ lang }: { lang: Lang }) {
  const ent = await getEntitlements().catch(() => null);
  const allowed = !!ent && (can(ent.plan, "broker_api") || (await isAdmin()));
  const conns = allowed ? ((await listConnections()) ?? []).filter((c) => c.status === "active") : [];
  if (!conns.length) return <BalanceBox connected={false} equity={null} available={null} upnl={null} realized7d={null} />;
  const c = conns[0]; const r = await loadSnapshot(ent!.user.id, c.id); const name = c.exchange === "bybit" ? "Bybit" : "Binance";
  const base = { connected: true, exchange: name, exId: c.exchange, env: c.env, label: c.label, keyHint: c.key_hint, holder: ent!.user.name?.trim() || null, tradingEnabled: c.trading_enabled, href: `/corretora?c=${c.id}` } as const;
  if (!r.ok) return <BalanceBox {...base} equity={null} available={null} upnl={null} realized7d={null} error={r.code} />;
  const s = r.data;
  return <BalanceBox {...base} equity={s.equityUsd} available={s.availableUsd} upnl={s.unrealizedPnlUsd} realized7d={s.realizedPnl7dUsd} updated={clock(s.fetchedAt, lang)} />;
}
