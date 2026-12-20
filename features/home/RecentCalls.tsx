import Link from "next/link";
import { getPrefs } from "@/lib/i18n/server";
import { getSupabase } from "@/lib/supabase/server";
import { getEntitlements } from "@/services/subscription";
import { isAdmin } from "@/services/calls";
import { can } from "@/lib/plans";
import { relTime } from "@/lib/format";
import { SETUP_NAMES, type SetupCode } from "@/lib/engine/setups";
import { Icon } from "@/components/ui/Icon";

interface Sig { id: string; display: string; side: "long" | "short"; setup: SetupCode; entry: number; stop: number; rr: number; quality: number; created_at: string }
const px = (n: number) => Number(n).toLocaleString("pt-BR", { maximumFractionDigits: n >= 100 ? 2 : n >= 1 ? 4 : 8 });

/** Calls recentes no Início: sinais ativos reais do Achador (o banco só devolve a PRO/MAX). Sem plano, mostra o acesso; sem sinais, um estado vazio. */
export async function RecentCalls() {
  const { lang, tr } = await getPrefs();
  const ent = await getEntitlements().catch(() => null);
  const allowed = !!ent && (can(ent.plan, "calls") || (await isAdmin()));
  if (!allowed) return (
    <div className="empty" data-testid="calls-locked"><Icon name="lock" size={22} /><span>{tr("home.callsLocked")}</span><Link href="/vip" className="btn s">{tr("home.callsLockedCta")}</Link></div>);
  const sb = await getSupabase();
  const { data, error } = sb ? await sb.from("call_signals").select("id,display,side,setup,entry,stop,rr,quality,created_at").eq("status", "active").order("created_at", { ascending: false }).limit(4) : { data: null, error: true };
  if (error || !data) return <p className="note" role="status">{tr("home.noData")}</p>;
  const rows = data as Sig[];
  if (rows.length === 0) return (<div className="empty" data-testid="calls-empty"><Icon name="radar" size={22} /><b>{tr("home.callsNone")}</b><span>{tr("home.callsNoneSub")}</span></div>);
  return (<div className="cr" data-testid="calls-recent">{rows.map((c) => (
    <Link key={c.id} href={`/achador?s=${c.id}`} className="cr-i">
      <span className={`dirb ${c.side}`}>{c.side.toUpperCase()}</span>
      <span style={{ minWidth: 0 }}><span className="cr-s">{c.display}</span><span className="cr-m" style={{ display: "block", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{SETUP_NAMES[c.setup] ?? c.setup} · {relTime(c.created_at, lang)}</span></span>
      <span className="cr-r"><span className="num">{px(c.entry)}</span><span className="cr-m">R:R {Number(c.rr).toLocaleString("pt-BR", { maximumFractionDigits: 2 })} · Q {c.quality}</span></span>
    </Link>))}</div>);
}
