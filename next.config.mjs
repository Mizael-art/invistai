import path from "node:path";
import { fileURLToPath } from "node:url";
const root = path.dirname(fileURLToPath(import.meta.url));
/** O que a página pode carregar no navegador. Entrou um serviço novo? Inclua aqui E na Política de privacidade.
 *  O Next coloca scripts dentro da página, por isso 'unsafe-inline'; a lista impede código e envio de dados para sites de fora. */
const dev = process.env.NODE_ENV === "development", tv = "https://*.tradingview.com https://*.tradingview-widget.com";
const ws = (process.env.NEXT_PUBLIC_BYBIT_WS ?? "wss://stream.bybit.com").split("/").slice(0, 3).join("/");
const csp = ["default-src 'self'", `script-src 'self' 'unsafe-inline' https://s3.tradingview.com${dev ? " 'unsafe-eval'" : ""}`, "style-src 'self' 'unsafe-inline'",
  "img-src 'self' https: data: blob:", "font-src 'self' data:", "media-src 'self'", `connect-src 'self' ${ws}${dev ? " ws:" : ""}`, `frame-src ${tv}`, "worker-src 'self'", "manifest-src 'self'",
  "frame-ancestors 'none'", "base-uri 'self'", "form-action 'self'", "object-src 'none'"].join("; ");
/** @type {import('next').NextConfig} */
const nextConfig = {
  poweredByHeader: false,
  reactStrictMode: true,
  async headers() {
    return [{ source: "/:path*", headers: [
      { key: "X-Content-Type-Options", value: "nosniff" },
      { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
      { key: "X-Frame-Options", value: "DENY" },
      { key: "Content-Security-Policy", value: csp },
      { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=(), payment=()" },
    ] }];
  },
  /** O robô de scalp saiu do app; avisos antigos ainda apontam para lá. */
  async redirects() { return [{ source: "/scalp", destination: "/automatico", permanent: false }]; },
  webpack(config) { config.resolve.alias["@"] = root; return config; },
};
export default nextConfig;
