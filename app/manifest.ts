import type { MetadataRoute } from "next";

/** Manifesto do app (PWA): permite "Adicionar à tela inicial" com o ícone TradeonAI e abrir em tela cheia. */
export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "TradeonAI", short_name: "TradeonAI", description: "Seu mercado financeiro em um só lugar.",
    start_url: "/", scope: "/", display: "standalone", orientation: "portrait", background_color: "#080A09", theme_color: "#080A09", lang: "pt-BR",
    icons: [
      { src: "/icons/tradeonai-192.png", sizes: "192x192", type: "image/png", purpose: "any" },
      { src: "/icons/tradeonai-512.png", sizes: "512x512", type: "image/png", purpose: "any" },
      { src: "/icons/tradeonai-maskable-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
  };
}
