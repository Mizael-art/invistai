import Link from "next/link";
import { getPrefs } from "@/lib/i18n/server";
import { getSessionUser } from "@/services/session";
import { isAdmin } from "@/services/calls";
import { NewsBlock, Fallback, Suspense } from "@/features/home/blocks";
import { RecentCalls } from "@/features/home/RecentCalls";
import { HomeAccount } from "@/features/home/HomeAccount";
import { QuickGrid } from "@/features/home/QuickGrid";
import { VipCalls } from "@/features/home/VipCalls";
import { AiBanner } from "@/features/home/AiBanner";
import { FirstSteps } from "@/features/home/FirstSteps";
import { MarketList } from "@/features/futures/MarketList";

/** Início no estilo de app de corretora: busca, patrimônio (com ocultar valores), atalhos, mercados de futuros ao vivo, calls e notícias. */
export default async function Home({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const sp = await searchParams; const confirmed = sp.email_confirmed === "1";
  const { lang, tr } = await getPrefs(); const pt = lang === "pt";
  const admin = await isAdmin().catch(() => false);
  const user = await getSessionUser(); const first = user?.name?.trim().split(/\s+/)[0];
  return (
    <div className="home-bx">
      <h1 className="hb-hello">{first ? tr("home.hello", { name: first }) : tr("home.helloGuest")}</h1>
      {confirmed && <div className="note" role="status" data-testid="email-confirmed">✔ {tr("home.emailConfirmed")}</div>}
      {user && <FirstSteps />}
      <Link href="/mercado" className="hb-search" aria-label="Buscar mercados"><span aria-hidden>⌕</span> Buscar contrato · BTC, SOL, XRP…</Link>
      <div className="hb-top">
        <Suspense fallback={<div className="sk" style={{ height: 170, borderRadius: 18 }} />}><HomeAccount lang={lang} /></Suspense>
        <QuickGrid extra={admin ? ["/bot", "radar", "Bot"] : undefined} />
      </div>
      <Suspense fallback={<div className="sk" style={{ height: 76, borderRadius: 20 }} />}><VipCalls /></Suspense>
      <AiBanner />
      <div className="hb-main">
        <MarketList compact initialTab="hot" limit={10} />
        <div className="hb-side">
          <section className="card"><div className="row sp"><h2>{tr("home.calls")}</h2><Link href="/ia-24h" className="lnk">{tr("home.callsAll")} →</Link></div><Suspense fallback={Fallback.List}><RecentCalls /></Suspense></section>
          <section className="card"><div className="row sp"><h2>{pt ? "Notícias" : "News"}</h2><Link href="/noticias" className="lnk">{tr("home.seeAll")} →</Link></div><Suspense fallback={Fallback.List}><NewsBlock /></Suspense></section>
        </div>
      </div>
      <p className="src">Mercados: Bybit (perpétuos USDT), ao vivo. Futuros envolvem alto risco.</p>
    </div>
  );
}
