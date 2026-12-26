import type { Key } from "@/lib/i18n/dictionary";
export type NavItem = { href: string; icon: string; key: Key };
/** Grupos do menu lateral (desktop). */
export const NAV_GROUPS: { key: Key; items: NavItem[] }[] = [
  { key: "nav.sec.explore", items: [{ href: "/", icon: "home", key: "nav.home" }, { href: "/mercado", icon: "market", key: "nav.market" }, { href: "/trade", icon: "candles", key: "nav.trade" as Key }, { href: "/calls", icon: "vip", key: "nav.calls" as Key }, { href: "/scalp", icon: "bot", key: "nav.scalp" as Key }, { href: "/ia", icon: "sparkle", key: "nav.ai" }, { href: "/ia-24h", icon: "radar", key: "nav.finder" }, { href: "/testar", icon: "market", key: "nav.test" as Key }, { href: "/oportunidades", icon: "target", key: "nav.opps" as Key }, { href: "/noticias", icon: "news", key: "nav.news" }] },
  { key: "nav.sec.grow", items: [{ href: "/aprender", icon: "learn", key: "nav.learn" }, { href: "/vip", icon: "vip", key: "nav.vip" }] },
  { key: "nav.sec.account", items: [{ href: "/favoritos", icon: "star", key: "nav.favorites" }, { href: "/corretora", icon: "market", key: "nav.broker" }, { href: "/notificacoes", icon: "bell", key: "nav.notifications" }, { href: "/perfil", icon: "user", key: "nav.profile" }, { href: "/assinatura", icon: "card", key: "nav.subscription" as Key }] },
];
/** Só para administradores: mesa simulada da Claude. Fica logo depois de "IA 24h". */
const CLAUDE: NavItem = { href: "/admin/claude", icon: "sparkle", key: "nav.claude" as Key };
export const withClaude = (items: NavItem[], admin: boolean) => (admin ? items.flatMap((n) => (n.href === "/ia-24h" ? [n, CLAUDE] : [n])) : items);
export const SUPPORT: NavItem = { href: "/suporte", icon: "help", key: "sp.link" as Key };
/** Barra inferior (mobile), como app de corretora: Início, Mercados, Operar (central, em destaque), IA e Ativos.
 *  As demais áreas ficam na folha "Mais", aberta pelo botão ⋯ do cabeçalho no celular. */
export const BOTTOM: NavItem[] = [{ href: "/", icon: "home", key: "nav.home" }, { href: "/mercado", icon: "market", key: "nav.markets" as Key }, { href: "/trade", icon: "candles", key: "nav.tradeShort" as Key }, { href: "/ia", icon: "sparkle", key: "nav.aiShort" as Key }, { href: "/corretora", icon: "wallet", key: "nav.assets" as Key }];
export const BOTTOM_CENTER = "/trade";
export const MORE: NavItem[] = [{ href: "/calls", icon: "vip", key: "nav.calls" as Key }, { href: "/scalp", icon: "bot", key: "nav.scalp" as Key }, { href: "/ia-24h", icon: "radar", key: "nav.finder" }, { href: "/aprender", icon: "learn", key: "nav.learn" }, { href: "/testar", icon: "market", key: "nav.test" as Key }, { href: "/oportunidades", icon: "target", key: "nav.opps" as Key }, { href: "/noticias", icon: "news", key: "nav.news" }, { href: "/vip", icon: "vip", key: "nav.vip" }, { href: "/favoritos", icon: "star", key: "nav.favorites" }, { href: "/corretora", icon: "market", key: "nav.broker" }, { href: "/notificacoes", icon: "bell", key: "nav.notifications" }, { href: "/perfil", icon: "user", key: "nav.profile" }, { href: "/assinatura", icon: "card", key: "nav.subscription" as Key }, SUPPORT];
/** Mantido para compatibilidade: todos os destinos principais. */
export const NAV: NavItem[] = NAV_GROUPS.flatMap((g) => g.items);
export const isActive = (path: string, href: string) => (href === "/" ? path === "/" : path === href || path.startsWith(href + "/"));
