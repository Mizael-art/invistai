import Link from "next/link";
import { Icon } from "@/components/ui/Icon";
const ITEMS: [string, string, string][] = [
  ["/trade", "candles", "Futuros"], ["/oportunidades", "target", "Oportunidades IA"], ["/ia", "sparkle", "TRADEON IA"], ["/achador", "radar", "Calls"],
  ["/corretora", "wallet", "Ativos"], ["/aprender", "learn", "Aprender"], ["/noticias", "news", "Notícias"], ["/vip", "vip", "VIP"],
];
/** Atalhos em grade, como no app de uma corretora. */
export function QuickGrid({ extra }: { extra?: [string, string, string] }) {
  const items = extra ? [...ITEMS.slice(0, 7), extra] : ITEMS;
  return (<nav className="qg" aria-label="Atalhos">{items.map(([h, i, l]) => <Link key={h} href={h} className="qg-i"><span className="qg-ic"><Icon name={i} size={22} /></span><span>{l}</span></Link>)}</nav>);
}
