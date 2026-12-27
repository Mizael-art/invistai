import type { Key } from "@/lib/i18n/dictionary";
export type NavItem = { href: string; icon: string; key: Key };
/** Grupos do menu lateral (desktop). */
export const NAV_GROUPS: { key: Key; items: NavItem[] }[] = [
  { key: "nav.sec.explore", items: [{ href: "/", icon: "home", key: "nav.home" }, { href: "/mercado", icon: "market", key: "nav.market" }, { href: "/trade", icon: "candles", key: "nav.trade" as Key }, { href: "/automatico", icon: "bolt", key: "nav.auto" as Key }, { href: "/calls", icon: "vip", key: "nav.calls" as Key }, { href: "/comunidade", icon: "users", key: "nav.community" as Key }, { href: "/ia", icon: "sparkle", key: "nav.ai" }, { href: "/ia-24h", icon: "radar", key: "nav.finder" }, { href: "/claude", icon: "sparkle", key: "nav.claude" as Key }, { href: "/testar", icon: "market", key: "nav.test" as Key }, { href: "/oportunidades", icon: "target", key: "nav.opps" as Key }, { href: "/noticias", icon: "news", key: "nav.news" }] },
  { key: "nav.sec.grow", items: [{ href: "/aprender", icon: "learn", key: "nav.learn" }, { href: "/vip", icon: "vip", key: "nav.vip" }] },
  { key: "nav.sec.account", items: [{ href: "/favoritos", icon: "star", key: "nav.favorites" }, { href: "/corretora", icon: "wallet", key: "nav.broker" }, { href: "/notificacoes", icon: "bell", key: "nav.notifications" }, { href: "/perfil", icon: "user", key: "nav.profile" }, { href: "/assinatura", icon: "card", key: "nav.subscription" as Key }] },
];
export const SUPPORT: NavItem = { href: "/suporte", icon: "help", key: "sp.link" as Key };
/** Barra inferior (mobile), como app de corretora: Início, Mercados, Operar (central, em destaque), IA e Ativos.
 *  Todas as áreas ficam no menu lateral, aberto pelos três risquinhos do cabeçalho no celular. */
export const BOTTOM: NavItem[] = [{ href: "/", icon: "home", key: "nav.home" }, { href: "/mercado", icon: "market", key: "nav.markets" as Key }, { href: "/trade", icon: "candles", key: "nav.tradeShort" as Key }, { href: "/ia", icon: "sparkle", key: "nav.aiShort" as Key }, { href: "/corretora", icon: "wallet", key: "nav.assets" as Key }];
export const BOTTOM_CENTER = "/trade";
export const MORE: NavItem[] = [{ href: "/comunidade", icon: "users", key: "nav.community" as Key }, { href: "/automatico", icon: "bolt", key: "nav.auto" as Key }, { href: "/calls", icon: "vip", key: "nav.calls" as Key }, { href: "/ia-24h", icon: "radar", key: "nav.finder" }, { href: "/claude", icon: "sparkle", key: "nav.claude" as Key }, { href: "/aprender", icon: "learn", key: "nav.learn" }, { href: "/testar", icon: "market", key: "nav.test" as Key }, { href: "/oportunidades", icon: "target", key: "nav.opps" as Key }, { href: "/noticias", icon: "news", key: "nav.news" }, { href: "/vip", icon: "vip", key: "nav.vip" }, { href: "/favoritos", icon: "star", key: "nav.favorites" }, { href: "/corretora", icon: "wallet", key: "nav.broker" }, { href: "/notificacoes", icon: "bell", key: "nav.notifications" }, { href: "/perfil", icon: "user", key: "nav.profile" }, { href: "/assinatura", icon: "card", key: "nav.subscription" as Key }, SUPPORT];
/** Mantido para compatibilidade: todos os destinos principais. */
export const NAV: NavItem[] = NAV_GROUPS.flatMap((g) => g.items);
export const isActive = (path: string, href: string) => (href === "/" ? path === "/" : path === href || path.startsWith(href + "/"));
