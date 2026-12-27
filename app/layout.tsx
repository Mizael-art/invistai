import type { Metadata, Viewport } from "next";
import "@fontsource-variable/inter";            // Inter servida pelo próprio app (sem Google Fonts em tempo de execução)
import "@fontsource-variable/figtree";         // letra do visual "Dia"
import "./globals.css";
import "./neon.css";                                // visual novo (html[data-ui=neon]); o clássico continua em globals.css
import "./dia.css";                                 // visual padrão (html[data-ui=dia]): limpo, com cartões arredondados e menu no topo
import { getPrefs } from "@/lib/i18n/server";
import { Splash, SPLASH_SCRIPT } from "@/components/layout/Splash";
import { THEME_SCRIPT } from "@/lib/theme";
import { SelectMenu } from "@/components/ui/SelectMenu";

export const metadata: Metadata = { title: "TradeonAI", description: "TRADEON — Seu mercado financeiro em um só lugar. Mercados, ativos, notícias e informação com fonte e horário.", appleWebApp: { capable: true, title: "TradeonAI", statusBarStyle: "black-translucent" } };
export const viewport: Viewport = { width: "device-width", initialScale: 1, viewportFit: "cover", themeColor: [{ media: "(prefers-color-scheme: dark)", color: "#080A09" }, { media: "(prefers-color-scheme: light)", color: "#FFFFFF" }] };

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const { lang, theme, themePref, side, look } = await getPrefs();
  return (
    <html lang={lang === "pt" ? "pt-BR" : "en"} data-theme={theme} data-theme-pref={themePref} data-ui={look.ui} data-accent={look.accent} data-side={side === "c" ? "c" : undefined} suppressHydrationWarning>
      <head><script dangerouslySetInnerHTML={{ __html: THEME_SCRIPT }} /><script dangerouslySetInnerHTML={{ __html: SPLASH_SCRIPT }} /></head>
      <body><Splash />{children}<SelectMenu /></body>
    </html>
  );
}
