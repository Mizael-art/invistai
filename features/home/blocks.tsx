import Link from "next/link";
import { Suspense } from "react";
import { getPrefs } from "@/lib/i18n/server";
import { getTopCrypto } from "@/services/market";
import { getLatestNews } from "@/services/news";
import { getSessionUser } from "@/services/session";
import { listFavoriteIds } from "@/services/favorites";
import { clock, money, pct, relTime } from "@/lib/format";
import { isStale } from "@/lib/freshness";
import { Coin } from "@/components/ui/Coin";
import { Chg } from "@/components/ui/Chg";
import { Spark } from "@/components/ui/LineChart";
import { FavoriteButton } from "./FavoriteButton";
import { RefreshButton } from "./RefreshButton";
import { HeroChart } from "./HeroChart";
import { priceHistory, type History } from "@/lib/market/history";
import type { ProviderErrorCode } from "@/services/types";
import type { Key } from "@/lib/i18n/dictionary";
import { dict } from "@/lib/i18n/dictionary";

async function labelsFor() {
  const { lang } = await getPrefs();
  const d = dict[lang];
  return { lang, refresh: { idle: d["err.retry"], busy: d["home.refreshing"], fail: d["home.refreshFail"], wait: d["home.refreshWait"] } };
}
async function ProviderNotice({ code }: { code: ProviderErrorCode }) {
  const { tr } = await getPrefs(); const L = await labelsFor();
  return (<div className="note" role="status"><p>{tr(`err.${code}` as Key)}</p>{code !== "not_configured" && <RefreshButton labels={L.refresh} />}</div>);
}
export const Skeleton = ({ h = 120 }: { h?: number }) => <div className="sk" style={{ height: h }} />;

function Meta({ updatedAt, source, lang, tr }: { updatedAt: string | null; source: string; lang: "pt" | "en"; tr: (k: Key) => string }) {
  return (<p className="src">{tr("home.updated")}: {clock(updatedAt, lang)} · {tr("home.source")}: {source}{isStale(updatedAt) && <span className="bd a stale">{tr("home.stale")}</span>}</p>);
}

/** Destaque do Início: ativo, preço atual (CoinGecko, BTC/USD), variação 24h e o gráfico principal com períodos (Binance, BTC/USDT). */
export async function MainChart() {
  const { lang, tr } = await getPrefs(); const r = await getTopCrypto();
  if (!r.ok) return <ProviderNotice code={r.error} />;
  const btc = r.data.find((a) => a.symbol === "BTC") ?? r.data[0];
  if (!btc) return <p className="note">{tr("home.noData")}</p>;
  const init: History | null = (await priceHistory(`${btc.symbol}USDT`, "1S").catch(() => null))
    ?? (btc.sparkline.length > 1 ? { symbol: `${btc.symbol}USDT`, display: `${btc.symbol}/USD`, period: "1S", points: btc.sparkline.map((v) => [0, v] as [number, number]), source: "CoinGecko (7 dias)", fetchedAt: btc.updatedAt ?? "", noTime: true } : null);
  const pt = lang === "pt";
  const up = btc.changePct24h !== null && btc.changePct24h >= 0;
  return (<>
    <div className="hc-head">
      <div className="row" style={{ gap: 10, flexWrap: "nowrap" }}><Coin symbol={btc.symbol} /><span className="hc-name">{btc.name} · <b>{btc.symbol}/USD</b></span></div>
      <span className="num hero-price">{money(btc.price, lang)}</span>
      <span className={`hc-chg num ${btc.changePct24h === null ? "" : up ? "up" : "dn"}`}>{btc.changePct24h === null ? "—" : `${up ? "▲" : "▼"} ${pct(btc.changePct24h, lang)} (24h)`}</span>
    </div>
    <HeroChart symbol={`${btc.symbol}USDT`} initial={init} lang={lang} labels={{ periods: { "1D": pt ? "1 dia" : "1 day", "1S": pt ? "1 semana" : "1 week", "1M": pt ? "1 mês" : "1 month", "3M": pt ? "3 meses" : "3 months", "1A": pt ? "1 ano" : "1 year" },
      loading: tr("home.refreshing"), error: pt ? "Não foi possível carregar o gráfico agora." : "Could not load the chart right now.", retry: tr("err.retry"), empty: tr("home.noData"), source: pt ? "Gráfico" : "Chart", label: `${btc.name} — ${pt ? "período do gráfico" : "chart period"}` }} />
    <div style={{ marginTop: 4 }}><Meta updatedAt={btc.updatedAt} source="CoinGecko" lang={lang} tr={tr} /></div>
  </>);
}

/** "Seus ativos favoritos": cartões com preço e variação 24h (CoinGecko) dos ativos que o usuário favoritou. Sem favoritos, não aparece. */
export async function AssetTiles() {
  const { lang } = await getPrefs(); const user = await getSessionUser(); if (!user) return null;
  const favs = await listFavoriteIds(user.id, "asset"); if (!favs.size) return null;
  const r = await getTopCrypto(); if (!r.ok) return null;
  const list = r.data.filter((a) => favs.has(a.id)).slice(0, 6); if (!list.length) return null;
  return (<section className="card tiles-card" data-testid="fav-tiles">
    <div className="row sp"><h2>{lang === "pt" ? "Seus ativos favoritos" : "Your favorite assets"}</h2><Link href="/favoritos" className="lnk">{lang === "pt" ? "Ver todos" : "See all"} →</Link></div>
    <div className="tiles">{list.map((a) => {
      const up = a.changePct24h !== null && a.changePct24h >= 0;
      return (<Link key={a.id} href={`/mercado/${a.id}`} className="tile" data-fav-tile={a.id}><Coin symbol={a.symbol} /><b>{a.symbol}</b><span className="num">{money(a.price, lang)}</span>
        <span className={`num tile-c ${a.changePct24h === null ? "" : up ? "up" : "dn"}`}>{a.changePct24h === null ? "—" : `${up ? "▲" : "▼"} ${pct(a.changePct24h, lang)}`}</span></Link>);
    })}</div></section>);
}

export async function Featured() {
  const { lang, tr } = await getPrefs(); const r = await getTopCrypto(); const L = await labelsFor();
  if (!r.ok) return <ProviderNotice code={r.error} />;
  const user = await getSessionUser(); const favs = user ? await listFavoriteIds(user.id, "asset") : new Set<string>();
  const d = dict[lang]; const fl = { add: d["fav.add"], remove: d["fav.remove"], login: d["fav.login"], notConfigured: d["fav.notConfigured"], fail: d["fav.fail"] };
  void L;
  return (<>{r.data.slice(0, 5).map((a) => (
    <div key={a.id} className="lrow rowlink" data-asset={a.id}><Coin symbol={a.symbol} /><div style={{ flex: 1, minWidth: 0 }}><Link href={`/mercado/${a.id}`} className="stretch"><b>{a.symbol}</b></Link><div className="src" style={{ whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>{a.name}</div></div>
      <div style={{ textAlign: "right", display: "grid", gap: 3, justifyItems: "end" }}><span className="num">{money(a.price, lang)}</span><Chg v={a.changePct24h} lang={lang} /></div>
      <div style={{ width: 72 }} className="hm"><Spark values={a.sparkline} up={a.sparkline.length > 1 && a.sparkline[a.sparkline.length - 1] >= a.sparkline[0]} /></div>
      <FavoriteButton itemType="asset" itemId={a.id} initial={favs.has(a.id)} labels={fl} metadata={{ symbol: a.symbol, name: a.name, category: a.category }} /></div>))}
    <div style={{ marginTop: 10, display: "grid", gap: 4 }}><Meta updatedAt={r.data[0]?.updatedAt ?? null} source="CoinGecko" lang={lang} tr={tr} /><p className="src">{tr("home.otherMarkets")}</p></div></>);
}

export async function NewsBlock() {
  const { lang, tr } = await getPrefs(); const r = await getLatestNews(lang);
  if (!r.ok) return <ProviderNotice code={r.error} />;
  if (r.data.length === 0) return <p className="note">{tr("news.empty")}</p>;
  return (<>{r.data.map((n) => (
    <div key={n.id} className="lrow"><div style={{ flex: 1, minWidth: 0 }}>
      <a href={n.url} target="_blank" rel="noopener noreferrer" style={{ fontWeight: 600, textDecoration: "none", display: "block", lineHeight: 1.4 }}>{n.title}</a><span className="src">{n.source} · {relTime(n.publishedAt, lang)}</span></div>
      {n.imageUrl && <img className="news-thumb" src={n.imageUrl} alt="" loading="lazy" referrerPolicy="no-referrer" />}</div>))}</>);
}

export const Fallback = { Chart: <Skeleton h={380} />, List: <Skeleton h={300} /> };
export { Suspense };
