import Link from "next/link";
import { cache } from "react";
import { Icon } from "@/components/ui/Icon";
import { getPrefs } from "@/lib/i18n/server";
import type { Key } from "@/lib/i18n/dictionary";
import { hourOf, sameDay } from "@/lib/format";
import { isKnownKind, safeTarget } from "@/lib/notifications";
import { listNotifications } from "@/services/notifications";
import { homeAccount } from "./HomeAccount";
import { positionLine } from "@/lib/home/day";

interface Ev { id: string; when: string; icon: string; title: string; text: string; href: string | null; go: string }
const iconOf = (k: string) => (/vip|call/.test(k) ? "vip" : /ai24|radar/.test(k) ? "radar" : /bot|auto|robot/.test(k) ? "bolt" : /comm|reply|mention|group/.test(k) ? "users" : /price|alert/.test(k) ? "bell" : /trade|order|tp|sl|stop|pos/.test(k) ? "candles" : "info");

/** O que aconteceu hoje: posições abertas agora (lidas da conta) e os avisos do dia. Nada é inventado; sem eventos, a tela diz isso. */
export const dayEvents = cache(async (): Promise<Ev[]> => {
  const { lang, tr } = await getPrefs(); const { ent, snap } = await homeAccount(); if (!ent) return [];
  const pos: Ev[] = snap?.ok ? [...snap.data.positions].filter((p) => p.market !== "Spot" && p.size > 0).sort((a, b) => Math.abs(b.pnl ?? 0) - Math.abs(a.pnl ?? 0)).slice(0, 2).map((p) => ({ id: `p${p.symbol}${p.side}`, when: "Agora", icon: "candles", ...positionLine(p), href: `/trade?s=${encodeURIComponent(p.symbol)}`, go: "Ver a posição" })) : [];
  const n = await listNotifications(ent.user.id, { page: 1, cat: "all", state: "all" });
  const av: Ev[] = !n.ok ? [] : n.rows.filter((r) => sameDay(r.createdAt)).map((r) => { const k = isKnownKind(r.kind), href = safeTarget(r.target); return { id: r.id, when: hourOf(r.createdAt, lang), icon: iconOf(r.kind), title: k ? tr(`nt.k.${r.kind}.t` as Key) : r.title ?? "Aviso", text: k ? tr(`nt.k.${r.kind}.m` as Key) : r.message ?? "", href, go: "Ver mais" }; });
  return [...pos, ...av];
});

export async function DayCount() {
  const n = (await dayEvents()).length;
  return <p>{n === 0 ? "Hoje está tranquilo na sua conta." : n === 1 ? "Hoje tem 1 novidade na sua conta." : `Hoje tem ${n} novidades na sua conta.`}</p>;
}
export async function DayFeed() {
  const ev = await dayEvents();
  return (<section className="dy" aria-labelledby="dy-h" data-testid="day-feed"><div className="hd-h"><h2 id="dy-h">Seu dia</h2><Link href="/notificacoes" className="lnk">Ver tudo</Link></div>
    {ev.length === 0 ? <div className="dy-0"><i><Icon name="bell" size={21} /></i><div><b>Nada aconteceu ainda hoje</b><p>Trades, avisos dos robôs e calls aparecem aqui na hora em que acontecem.</p><Link href="/trade" className="lnk">Abrir o gráfico</Link></div></div>
      : <ol>{ev.slice(0, 5).map((e) => <li key={e.id}><i><Icon name={e.icon} size={21} /></i><div><time>{e.when}</time><b>{e.title}</b>{e.text && <p>{e.text}</p>}{e.href && <Link href={e.href} className="lnk">{e.go}</Link>}</div></li>)}</ol>}</section>);
}
