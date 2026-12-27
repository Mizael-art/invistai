import Link from "next/link";
import { Icon } from "@/components/ui/Icon";
import { getPrefs } from "@/lib/i18n/server";
import { hourNow } from "@/lib/format";
import { greet } from "@/lib/home/day";
import { HomeRank } from "@/features/community/People";
import { LegalLinks } from "@/features/legal";
import { NewsBlock, Fallback, Suspense } from "./blocks";
import { DayCount, DayFeed } from "./DayFeed";
import { HomeAccount } from "./HomeAccount";
import { Journey } from "./Journey";
import { MarketTiles } from "./MarketTiles";
import { QuickGrid } from "./QuickGrid";
import { RecentCalls } from "./RecentCalls";
import { VipDay } from "./VipDay";

/** Início do visual "Dia": saldo, Calls VIP e atalhos em cima; sua jornada, seu dia e o mercado embaixo. */
export async function HomeDay({ first, logged, joined, confirmed }: { first?: string; logged: boolean; joined: boolean; confirmed: boolean }) {
  const { lang, tr } = await getPrefs(); const sk = (h: number) => <div className="sk" style={{ height: h, borderRadius: 28 }} />;
  return (<div className="hd">
    <header className="hd-top"><h1 className="hb-hello">{lang === "en" ? (first ? tr("home.hello", { name: first }) : tr("home.helloGuest")) : `${greet(hourNow())}${first ? `, ${first}` : ""}`}</h1>{logged ? <Suspense fallback={<p>Lendo o seu dia.</p>}><DayCount /></Suspense> : <p>{tr("home.sub")}</p>}
      <Link href="/mercado" className="hd-s"><Icon name="search" size={20} />Buscar BTC, SOL, XRP</Link></header>
    {confirmed && <div className="note" role="status" data-testid="email-confirmed">{tr("home.emailConfirmed")}</div>}
    <div className="hd-a"><Suspense fallback={sk(480)}><HomeAccount lang={lang} seg /></Suspense><div className="hd-r"><Suspense fallback={sk(300)}><VipDay /></Suspense><QuickGrid day /></div></div>
    <div className="hd-b">
      <div className="hd-c">{logged && <Suspense fallback={null}><Journey /></Suspense>}
        <section className="hd-ai"><div className="hd-h"><h2>{tr("home.calls")}</h2><Link href="/ia-24h" className="lnk">Abrir</Link></div><Suspense fallback={sk(120)}><RecentCalls /></Suspense></section></div>
      <div className="hd-c">{logged && <Suspense fallback={sk(420)}><DayFeed /></Suspense>}
        <section className="hd-n"><div className="hd-h"><h2>{lang === "pt" ? "Notícias" : "News"}</h2><Link href="/noticias" className="lnk">Ver tudo</Link></div><Suspense fallback={Fallback.List}><NewsBlock /></Suspense></section></div>
      <div className="hd-c"><MarketTiles /><HomeRank joined={joined} /></div>
    </div>
    <p className="src">Mercados: Bybit (perpétuos USDT), ao vivo. Futuros envolvem alto risco.</p><LegalLinks />
  </div>);
}
