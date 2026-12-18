import Link from "next/link";
import { getTopCrypto } from "@/services/market";
import { getPrefs } from "@/lib/i18n/server";
import { money, pct } from "@/lib/format";
import { Coin } from "@/components/ui/Coin";
import { Icon } from "@/components/ui/Icon";

/** Faixa rolante abaixo do cabeçalho (estilo "ranking" da referência) com dados reais do mercado: preço e variação 24h. */
export async function Ticker() {
  const { lang, tr } = await getPrefs();
  const r = await getTopCrypto().catch(() => null);
  if (!r || !r.ok || r.data.length === 0) return null;
  const items = r.data.slice(0, 10);
  const row = (k: string) => items.map((a, i) => (
    <Link key={`${k}${a.id}`} href={`/mercado/${a.id}`} className="tk-i" tabIndex={k === "b" ? -1 : undefined}>
      <span className="tk-n">{i + 1}</span><Coin symbol={a.symbol} /><span>{a.symbol}</span>
      <span className="num">{money(a.price, lang)}</span>
      <span className={`num ${a.changePct24h === null ? "" : a.changePct24h >= 0 ? "up" : "dn"}`}>{pct(a.changePct24h, lang)}</span>
    </Link>));
  return (
    <div className="tk" role="region" aria-label={tr("home.today")}>
      <Link href="/mercado" className="tk-l"><Icon name="market" size={15} /><b>{lang === "pt" ? "Mercado" : "Market"}</b><span>24H</span></Link>
      <div className="tk-v"><div className="tk-t">{row("a")}<span aria-hidden="true" style={{ display: "contents" }}>{row("b")}</span></div></div>
      <Link href="/mercado" className="tk-more" aria-label={tr("home.seeMarket")}>›</Link>
    </div>
  );
}
