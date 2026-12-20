import type { Key } from "@/lib/i18n/dictionary";
export type NavItem = { href: string; icon: string; key: Key };
/** Grupos do menu lateral (desktop). */
export const NAV_GROUPS: { key: Key; items: NavItem[] }[] = [
  { key: "nav.sec.explore", items: [{ href: "/", icon: "home", key: "nav.home" }, { href: "/mercado", icon: "market", key: "nav.market" }, { href: "/trade", icon: "candles", key: "nav.trade" as Key }, { href: "/ia", icon: "sparkle", key: "nav.ai" }, { href: "/achador", icon: "radar", key: "nav.finder" }, { href: "/oportunidades", icon: "target", key: "nav.opps" as Key }, { href: "/noticias", icon: "news", key: "nav.news" }] },
  { key: "nav.sec.grow", items: [{ href: "/aprender", icon: "learn", key: "nav.learn" }, { href: "/vip", icon: "vip", key: "nav.vip" }] },
  { key: "nav.sec.account", items: [{ href: "/favoritos", icon: "star", key: "nav.favorites" }, { href: "/corretora", icon: "market", key: "nav.broker" }, { href: "/notificacoes", icon: "bell", key: "nav.notifications" }, { href: "/perfil", icon: "user", key: "nav.profile" }, { href: "/assinatura", icon: "card", key: "nav.subscription" as Key }] },
];
export const SUPPORT: NavItem = { href: "/suporte", icon: "help", key: "sp.link" as Key };
/** Barra inferior (mobile): Início, Mercado, TRADEON AI (botão central em destaque), Calls e Aprender.
 *  As demais áreas ficam na folha "Mais", aberta pelo botão ⋯ do cabeçalho no celular. */
export const BOTTOM: NavItem[] = [{ href: "/", icon: "home", key: "nav.home" }, { href: "/mercado", icon: "market", key: "nav.market" }, { href: "/ia", icon: "sparkle", key: "nav.aiShort" as Key }, { href: "/achador", icon: "radar", key: "nav.callsShort" as Key }, { href: "/aprender", icon: "learn", key: "nav.learn" }];
export const BOTTOM_CENTER = "/ia";
export const MORE: NavItem[] = [{ href: "/trade", icon: "candles", key: "nav.trade" as Key }, { href: "/oportunidades", icon: "target", key: "nav.opps" as Key }, { href: "/noticias", icon: "news", key: "nav.news" }, { href: "/vip", icon: "vip", key: "nav.vip" }, { href: "/favoritos", icon: "star", key: "nav.favorites" }, { href: "/corretora", icon: "market", key: "nav.broker" }, { href: "/notificacoes", icon: "bell", key: "nav.notifications" }, { href: "/perfil", icon: "user", key: "nav.profile" }, { href: "/assinatura", icon: "card", key: "nav.subscription" as Key }, SUPPORT];
/** Mantido para compatibilidade: todos os destinos principais. */
export const NAV: NavItem[] = NAV_GROUPS.flatMap((g) => g.items);
export const isActive = (path: string, href: string) => (href === "/" ? path === "/" : path === href || path.startsWith(href + "/"));
