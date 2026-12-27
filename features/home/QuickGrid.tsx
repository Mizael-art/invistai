import Link from "next/link";
import { Icon } from "@/components/ui/Icon";
const ITEMS: [string, string, string][] = [
  ["/trade", "candles", "Futuros"], ["/calls", "vip", "Calls VIP"], ["/automatico", "bolt", "Automático"], ["/ia", "sparkle", "TRADEON IA"],
  ["/comunidade", "users", "Comunidade"], ["/aprender", "learn", "Aprender"], ["/ia-24h", "radar", "IA 24h"], ["/corretora", "wallet", "Carteira"],
];
/** Atalhos do visual "Dia": só o que não está no card do saldo, no bloco de Calls VIP nem no menu. */
export const DAY_ITEMS: typeof ITEMS = [["/comunidade", "users", "Comunidade"], ["/aprender", "learn", "Aprender"], ["/ia-24h", "radar", "IA 24h"], ["/claude", "sparkle", "Claude"]];
/** Atalhos em grade, como no app de uma corretora. */
export function QuickGrid({ extra, day = false }: { extra?: [string, string, string]; day?: boolean }) {
  const items = day ? DAY_ITEMS : extra ? [...ITEMS.slice(0, 7), extra] : ITEMS;
  return (<nav className="qg" aria-label="Atalhos">{items.map(([h, i, l]) => <Link key={h} href={h} className="qg-i"><span className="qg-ic"><Icon name={i} size={22} /></span><span>{l}</span></Link>)}</nav>);
}
