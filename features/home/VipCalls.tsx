import Link from "next/link";
import { Coin } from "@/components/ui/Coin";
import { Icon } from "@/components/ui/Icon";
import { getPrefs } from "@/lib/i18n/server";
import { can } from "@/lib/plans";
import { getEntitlements } from "@/services/subscription";
import { isAdmin, listCalls } from "@/services/calls";
import { lv } from "@/features/calls/CallCard";

/** Calls VIP no Início: as ativas (PRO/MAX) ou o convite. O banco só entrega os níveis a quem tem o plano. */
export async function VipCalls() {
  const { lang } = await getPrefs(); const pt = lang === "pt"; const ent = await getEntitlements().catch(() => null); const admin = ent ? await isAdmin() : false; const ok = !!ent && (can(ent.plan, "calls") || admin);
  const calls = ok ? await listCalls({ statuses: ["active"], limit: 3 }) : null;
  return (<section className="hv" aria-label="Calls VIP" data-testid="home-vip">
    <Link href="/calls" className="hv-h"><span className="hv-ic" aria-hidden="true"><Icon name="vip" size={22} /></span><span className="hv-t"><b>Calls VIP</b><small>{!ok ? (pt ? "Trades prontos da equipe, com entrada, stop e alvo · plano MAX" : "Ready-made trades with entry, stop and target · MAX plan") : calls?.length ? (pt ? "Ativas agora" : "Active now") : (pt ? "Nenhuma ativa agora. Você é avisado quando sair uma." : "None active. You'll be notified of the next one.")}</small></span><span className="hv-go">{ok ? (pt ? "Abrir" : "Open") : (pt ? "Conhecer" : "Discover")} ›</span></Link>
    {calls && calls.length > 0 && <div className="hv-l">{calls.map((c) => (<Link key={c.id} href={`/calls/${c.id}`} className="hv-i" data-testid="home-vip-call"><Coin symbol={c.symbol} size={32} /><span className="hv-s"><b>{c.symbol}</b><span className={`vc-side sm ${c.direction}`}>{c.direction === "long" ? "▲ LONG" : "▼ SHORT"}</span></span>
      <span className="hv-n"><small>{pt ? "Entrada" : "Entry"}</small><b className="num">{lv(c.entry, lang)}</b></span><span className="hv-n"><small>Stop</small><b className="num dn">{lv(c.trail ?? c.stop, lang)}</b></span><span className="hv-n"><small>{c.tp1 ? "TP1" : pt ? "Alvo" : "Target"}</small><b className="num up">{c.tp1 ? lv(c.tp1, lang) : pt ? "Livre" : "Open"}</b></span></Link>))}</div>}
  </section>);
}
