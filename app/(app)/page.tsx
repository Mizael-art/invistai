import Link from "next/link";
import { Icon } from "@/components/ui/Icon";
import { getPrefs } from "@/lib/i18n/server";
import { getSessionUser } from "@/services/session";
import { isAdmin } from "@/services/calls";
import { NewsBlock, Fallback, Suspense } from "@/features/home/blocks";
import { RecentCalls } from "@/features/home/RecentCalls";
import { HomeAccount } from "@/features/home/HomeAccount";
import { QuickGrid } from "@/features/home/QuickGrid";
import { VipCalls } from "@/features/home/VipCalls";
import { AiBanner } from "@/features/home/AiBanner";
import { Journey } from "@/features/home/Journey";
import { HomeDay } from "@/features/home/HomeDay";
import { HomeRank } from "@/features/community/People";
import { getSupabase } from "@/lib/supabase/server";
import { MarketList } from "@/features/futures/MarketList";

/** Início no estilo de app de corretora: busca, patrimônio (com ocultar valores), atalhos, mercados de futuros ao vivo, calls e notícias. */
export default async function Home({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const sp = await searchParams; const confirmed = sp.email_confirmed === "1";
  const { lang, tr, look } = await getPrefs(); const pt = lang === "pt";
  const admin = await isAdmin().catch(() => false);
  const user = await getSessionUser(); const first = user?.name?.trim().split(/\s+/)[0];
  const sb = user ? await getSupabase() : null; const cm = sb ? (await sb.rpc("community_me")).data as { nick: string | null } | null : null;
  if (look.ui === "dia") return <HomeDay first={first} logged={!!user} joined={!!cm?.nick} confirmed={confirmed} />;
  return (
    <div className="hm">
      <div className="hm-m">
        <h1 className="hb-hello">{first ? tr("home.hello", { name: first }) : tr("home.helloGuest")}</h1>
        {confirmed && <div className="note" role="status" data-testid="email-confirmed">✔ {tr("home.emailConfirmed")}</div>}
        {user && <Suspense fallback={null}><Journey /></Suspense>}
        <Link href="/mercado" className="hb-search" aria-label="Buscar mercados"><Icon name="search" size={18} /> Buscar contrato: BTC, SOL, XRP</Link>
        <div className="hb-top">
          <Suspense fallback={<div className="sk" style={{ height: 320, borderRadius: 24 }} />}><HomeAccount lang={lang} /></Suspense>
          <div className="hb-r"><QuickGrid extra={admin ? ["/bot", "radar", "Bot"] : undefined} /><Suspense fallback={<div className="sk" style={{ height: 76, borderRadius: 20 }} />}><VipCalls /></Suspense><AiBanner /></div>
        </div>
        <div className="hb-main">
          <MarketList compact initialTab="hot" limit={10} />
          <div className="hb-side">
            <section className="card"><div className="row sp"><h2>{tr("home.calls")}</h2><Link href="/ia-24h" className="lnk">{tr("home.callsAll")} →</Link></div><Suspense fallback={Fallback.List}><RecentCalls /></Suspense></section>
            <section className="card"><div className="row sp"><h2>{pt ? "Notícias" : "News"}</h2><Link href="/noticias" className="lnk">{tr("home.seeAll")} →</Link></div><Suspense fallback={Fallback.List}><NewsBlock /></Suspense></section>
          </div>
        </div>
        <p className="src">Mercados: Bybit (perpétuos USDT), ao vivo. Futuros envolvem alto risco.</p>
      </div>
      <div className="hm-r"><HomeRank joined={!!cm?.nick} /></div>
    </div>
  );
}
