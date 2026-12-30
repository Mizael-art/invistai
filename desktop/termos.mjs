// Gera build/license.txt a partir da página de termos do site: node termos.mjs [endereço]. Rode quando os termos mudarem.
import fs from "node:fs";
const base = process.argv[2] ?? "https://tradeonaiapp.com.br", html = await (await fetch(base + "/termos")).text();
const art = /<article class="gd legal">([\s\S]*?)<\/article>/.exec(html)?.[1]; if (!art) throw new Error("Termos não encontrados em " + base);
const E = { "&amp;": "&", "&lt;": "<", "&gt;": ">", "&quot;": '"', "&#x27;": "'", "&nbsp;": " " };
const txt = art.replace(/<!--.*?-->/g, "").replace(/<h1[^>]*>(.*?)<\/h1>/g, (_, t) => t.toUpperCase() + "\n").replace(/<h2[^>]*>/g, "\n\n").replace(/<\/h2>/g, "\n").replace(/<li[^>]*>/g, "\n• ").replace(/<p[^>]*>/g, "\n").replace(/<br\s*\/?>/g, "\n").replace(/<[^>]+>/g, "").replace(/&[#\w]+;/g, (m) => E[m] ?? m).replace(/\n{3,}/g, "\n\n").trim();
fs.writeFileSync(new URL("build/license.txt", import.meta.url), "\ufeff" + (txt + "\n\nTermos completos e atualizados: https://tradeonaiapp.com.br/termos\nPolítica de privacidade: https://tradeonaiapp.com.br/privacidade\n").replace(/\n/g, "\r\n"));
