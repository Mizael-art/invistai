import Link from "next/link";
import { getPrefs } from "@/lib/i18n/server";
import { getSessionUser } from "@/services/session";
import { dict } from "@/lib/i18n/dictionary";
import { Icon } from "@/components/ui/Icon";
import { MainChart, Featured, NewsBlock, Fallback, Suspense } from "@/features/home/blocks";
import { RefreshButton } from "@/features/home/RefreshButton";
import { GoldCard } from "@/features/home/GoldCard";
import { RecentCalls } from "@/features/home/RecentCalls";

export default async function Home({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const sp = await searchParams; const confirmed = sp.email_confirmed === "1";
  const { lang, tr } = await getPrefs();
  const user = await getSessionUser();
  const first = user?.name?.trim().split(/\s+/)[0];
  const d = dict[lang]; const pt = lang === "pt";
  const acts = [["market", "/mercado", "nav.market"], ["radar", "/achador", "nav.finder"], ["vip", "/calls", "nav.vip"], ["learn", "/aprender", "nav.learn"], ["news", "/noticias", "nav.news"], ["sparkle", "/ia", "nav.ai"]] as const;
  return (
    <>
      {confirmed && <div className="note" role="status" data-testid="email-confirmed">✔ {tr("home.emailConfirmed")}</div>}
      <div className="page-h">
        <div>
          <span className="kicker">{pt ? "Seu painel" : "Your dashboard"}</span>
          <h1>{first ? tr("home.hello", { name: first }) : tr("home.helloGuest")}</h1>
          <p className="mt" style={{ margin: "4px 0 0" }}>{tr("home.sub")}</p>
          <div className="row" style={{ marginTop: 10, gap: 8 }}><span className="okp"><i aria-hidden="true" />{pt ? "Dados de mercado: CoinGecko" : "Market data: CoinGecko"}</span></div>
        </div>
        <RefreshButton labels={{ idle: d["home.refresh"], busy: d["home.refreshing"], fail: d["home.refreshFail"], wait: d["home.refreshWait"] }} />
      </div>
      <div className="home-top">
        <section className="card hero-card" aria-label={tr("home.summary")}><Suspense fallback={Fallback.Chart}><MainChart /></Suspense></section>
        <div className="home-side">
          <nav className="acts card" aria-label={tr("home.shortcuts")}>
            {acts.slice(0, 4).map(([ic, href, k], i) => (
              <Link key={href} href={href} className={i === 0 ? "pri" : ""}><i><Icon name={ic} size={20} /></i><span>{tr(k)}</span></Link>))}
          </nav>
          <Suspense fallback={<div className="sk" style={{ height: 200, borderRadius: 18 }} />}><GoldCard lang={lang} name={user?.name?.trim() || null} /></Suspense>
        </div>
      </div>
      <div className="hg">
        <div className="card"><div className="row sp"><h2>{tr("home.today")}</h2><Link href="/mercado" className="lnk">{tr("home.seeMarket")} →</Link></div><Suspense fallback={Fallback.List}><Featured /></Suspense></div>
        <div className="card"><div className="row sp"><h2>{tr("home.calls")}</h2><Link href="/achador" className="lnk">{tr("home.callsAll")} →</Link></div><Suspense fallback={Fallback.List}><RecentCalls /></Suspense></div>
        <div className="card span"><div className="row sp"><h2>{tr("home.news")}</h2><Link href="/noticias" className="lnk">{tr("home.seeAll")} →</Link></div><Suspense fallback={Fallback.List}><NewsBlock /></Suspense></div>
      </div>
      <p className="src">{tr("demoNone")}</p>
    </>
  );
}
