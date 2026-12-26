import { getEntitlements } from "@/services/subscription";
import { isAdmin } from "@/services/calls";
import { acctInfo, activeAccount, loadSnapshot, EX_NAME } from "@/services/broker";
import { clock, type Lang } from "@/lib/format";
import { BalanceBox } from "./BalanceBox";

/** Saldo no topo do Início (dados da corretora conectada). */
export async function HomeAccount({ lang }: { lang: Lang }) {
  const ent = await getEntitlements().catch(() => null);
  const acct = ent ? await activeAccount(ent.plan, await isAdmin()) : null;
  const conns = (acct?.conns ?? []).filter((c) => c.status === "active"); const info = acct && ent ? await acctInfo(ent.user.id, acct) : null;
  if (!conns.length) return <BalanceBox connected={false} equity={null} available={null} upnl={null} realized7d={null} acct={info} />;
  const c = conns[0]; const r = await loadSnapshot(ent!.user.id, c.id); const name = c.exchange === "demo" ? "TRADEON Demo" : EX_NAME[c.exchange];
  const base = { connected: true, exchange: name, exId: c.exchange, env: c.env, label: c.label, keyHint: c.key_hint, holder: ent!.user.name?.trim() || null, tradingEnabled: c.trading_enabled, href: `/corretora?c=${c.id}`, acct: info } as const;
  if (!r.ok) return <BalanceBox {...base} equity={null} available={null} upnl={null} realized7d={null} error={r.code} />;
  const s = r.data;
  // patrimônio dos últimos 7 dias, andando para trás a partir do saldo atual: só com pelo menos 3 trades fechados
  const week = Date.now() - 7 * 864e5; const done = s.closedPnl.filter((x) => Date.parse(x.time) >= week).sort((a, b) => Date.parse(a.time) - Date.parse(b.time));
  let curve: number[] | undefined;
  if (s.equityUsd !== null && done.length >= 3) { const now = s.equityUsd; let v = now - (s.unrealizedPnlUsd ?? 0) - done.reduce((a, x) => a + x.pnl, 0); curve = [v, ...done.map((x) => (v += x.pnl)), now]; }
  return <BalanceBox {...base} equity={s.equityUsd} available={s.availableUsd} upnl={s.unrealizedPnlUsd} realized7d={s.realizedPnl7dUsd} updated={clock(s.fetchedAt, lang)} curve={curve} />;
}
