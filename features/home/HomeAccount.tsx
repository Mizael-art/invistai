import { getEntitlements } from "@/services/subscription";
import { isAdmin } from "@/services/calls";
import { cache } from "react";
import { acctInfo, activeAccount, loadSnapshot, EX_NAME } from "@/services/broker";
import { clock, type Lang } from "@/lib/format";
import { weekCurve } from "@/lib/broker/curve";
import { BalanceBox } from "./BalanceBox";

/** Conta em uso e a leitura dela, uma vez só por página (o card do saldo e o "Seu dia" usam a mesma). */
export const homeAccount = cache(async () => {
  const ent = await getEntitlements().catch(() => null); if (!ent) return { ent: null, info: null, conn: null, snap: null };
  const acct = await activeAccount(ent.plan, await isAdmin()), info = await acctInfo(ent.user.id, acct), conn = acct.conns.find((c) => c.status === "active") ?? null;
  return { ent, info, conn, snap: conn ? await loadSnapshot(ent.user.id, conn.id) : null };
});

/** Saldo no topo do Início (dados da corretora conectada). */
export async function HomeAccount({ lang, seg = false }: { lang: Lang; seg?: boolean }) {
  const { ent, info, conn: c, snap: r } = await homeAccount();
  if (!c || !r) return <BalanceBox connected={false} equity={null} available={null} upnl={null} realized7d={null} acct={info} seg={seg} />;
  const name = c.exchange === "demo" ? "TRADEON Demo" : EX_NAME[c.exchange];
  const base = { connected: true, exchange: name, exId: c.exchange, env: c.env, label: c.label, keyHint: c.key_hint, holder: ent!.user.name?.trim() || null, tradingEnabled: c.trading_enabled, href: `/corretora?c=${c.id}`, acct: info, seg } as const;
  if (!r.ok) return <BalanceBox {...base} equity={null} available={null} upnl={null} realized7d={null} error={r.code} />;
  const s = r.data;
  return <BalanceBox {...base} equity={s.equityUsd} available={s.availableUsd} upnl={s.unrealizedPnlUsd} realized7d={s.realizedPnl7dUsd} updated={clock(s.fetchedAt, lang)} curve={weekCurve(s)} positions={s.positions.length} orders={s.openOrders.length} />;
}
