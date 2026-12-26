import Link from "next/link";
import { getTopCrypto } from "@/services/market";
import { getPrefs } from "@/lib/i18n/server";
import { money, pct } from "@/lib/format";
import { Coin } from "@/components/ui/Coin";
import { Icon } from "@/components/ui/Icon";

/** Faixa de indicadores de mercado abaixo do cabeçalho (dados reais do CoinGecko: preço e variação 24h). Estática e rolável, sem animação. */
export async function Ticker() {
  const { lang, tr } = await getPrefs();
  const r = await getTopCrypto().catch(() => null);
  if (!r || !r.ok || r.data.length === 0) return null;
  const items = r.data.slice(0, 10);
  const row = () => items.map((a) => (
    <Link key={a.id} href={`/mercado/${a.id}`} className="tk-i" aria-label={`${a.name}: ${money(a.price, lang)}, ${pct(a.changePct24h, lang)} 24h`}>
      <Coin symbol={a.symbol} /><b>{a.symbol}</b>
      <span className="num">{money(a.price, lang)}</span>
      <span className={`num ${a.changePct24h === null ? "" : a.changePct24h >= 0 ? "up" : "dn"}`}>{pct(a.changePct24h, lang)}</span>
    </Link>));
  return (
    <div className="tk" role="region" aria-label={tr("home.today")}>
      <Link href="/mercado" className="tk-l"><Icon name="market" size={15} /><b>{lang === "pt" ? "Mercado" : "Market"}</b><span>24H</span></Link>
      <div className="tk-v">{row()}</div>
      <Link href="/mercado" className="tk-more" aria-label={tr("home.seeMarket")}><Icon name="arrow" size={16} /></Link>
    </div>
  );
}
