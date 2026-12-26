import { Coin } from "@/components/ui/Coin";
import Link from "next/link";
import { getPrefs } from "@/lib/i18n/server";
import { getSupabase } from "@/lib/supabase/server";
import { getEntitlements } from "@/services/subscription";
import { isAdmin } from "@/services/calls";
import { can } from "@/lib/plans";
import { relTime } from "@/lib/format";
import { SETUP_LABEL, type Setup } from "@/lib/trading/chartRead";
import { Icon } from "@/components/ui/Icon";

interface Sig { id: string; symbol: string; side: "long" | "short"; setup: Setup; approved: boolean; entry: number; stop: number; rr: number; opened_at: string }
const px = (n: number) => Number(n).toLocaleString("pt-BR", { maximumFractionDigits: n >= 100 ? 2 : n >= 1 ? 4 : 8 });

/** Calls recentes no Início: operações abertas da IA 24h (o banco só devolve as abertas ao MAX). Sem plano, mostra o acesso; sem sinais, um estado vazio. */
export async function RecentCalls() {
  const { lang, tr } = await getPrefs();
  const ent = await getEntitlements().catch(() => null);
  const allowed = !!ent && (can(ent.plan, "ai24_live") || (await isAdmin()));
  if (!allowed) return (
    <div className="empty" data-testid="calls-locked"><Icon name="lock" size={22} /><span>{tr("home.callsLocked")}</span><Link href="/ia-24h" className="btn s">{tr("home.callsLockedCta")}</Link></div>);
  const sb = await getSupabase();
  const { data, error } = sb ? await sb.from("ai24_trades").select("id,symbol,side,setup,approved,entry,stop,rr,opened_at").eq("status", "open").order("approved", { ascending: false }).order("opened_at", { ascending: false }).limit(4) : { data: null, error: true };
  if (error || !data) return <p className="note" role="status">{tr("home.noData")}</p>;
  const rows = data as Sig[];
  if (rows.length === 0) return (<div className="empty" data-testid="calls-empty"><Icon name="radar" size={22} /><b>{tr("home.callsNone")}</b><span>{tr("home.callsNoneSub")}</span></div>);
  return (<div className="cr" data-testid="calls-recent">{rows.map((c) => (
    <Link key={c.id} href={`/ia-24h?s=${c.id}`} className="sig">
      <span className={`sig-ic ${c.side}`} aria-hidden="true"><i /><i /><i /></span>
      <span className="sig-t"><b className="coin-l"><Coin symbol={c.symbol} size={20} />{c.symbol}</b><span className="cr-m"><span className={`dirb ${c.side}`}>{c.side === "long" ? "Long" : "Short"}</span> {SETUP_LABEL[c.setup]} · {relTime(c.opened_at, lang)}</span></span>
      <span className="sig-r"><span className="pillv num">R:R {Number(c.rr).toLocaleString("pt-BR", { maximumFractionDigits: 2 })}</span><small className="cr-m">{lang === "pt" ? "Entrada" : "Entry"} {px(c.entry)}</small></span>
      <svg className="sig-go" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true"><path d="M9 6l6 6-6 6" /></svg>
    </Link>))}</div>);
}
