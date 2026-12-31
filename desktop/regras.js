/** O que o app de PC pode abrir dentro da janela. O resto vai para o navegador do usuário. */
const SITE = "https://tradeonaiapp.com.br";
const DENTRO = new Set(["tradeonaiapp.com.br", "www.tradeonaiapp.com.br", "checkout.stripe.com", "billing.stripe.com"]);
const ler = (u) => { try { return new URL(u); } catch { return null; } };
/** `base` só muda no teste local. */
const dentro = (u, base = SITE) => { const x = ler(u); if (!x) return false; if (x.origin === new URL(base).origin) return true; return x.protocol === "https:" && !x.port && DENTRO.has(x.hostname); };
const fora = (u) => { const x = ler(u); return !!x && (x.protocol === "https:" || x.protocol === "mailto:"); };
const doSite = (u, base = SITE) => { const x = ler(u); return !!x && x.origin === new URL(base).origin; };
/** Só caminho interno: um aviso nunca leva a outro site. */
const alvo = (t, base = SITE) => { if (typeof t !== "string" || !t.startsWith("/") || t.startsWith("//") || t.includes("\\")) return base; const u = new URL(t, base); return u.origin === new URL(base).origin ? u.href : base; };
/** Endereço de uma janela extra: leva o número dela, para cada uma guardar os próprios gráficos. */
const janela = (u, id) => { const x = ler(u); if (!x || id < 2) return u; x.searchParams.set("janela", String(id)); return x.href; };
/** Tira do registro o que vem depois de ? ou # em endereços, e quebras de linha repetidas. */
const limpo = (t) => String(t ?? "").replace(/(https?:\/\/[^\s?#]+)[?#]\S*/g, "$1").replace(/\s*\n\s*/g, " | ").slice(0, 1500);
/** Identificação que o servidor lê para mostrar o terminal. Chamar duas vezes não repete. */
const agente = (ua, v) => `${ua.replace(/\s(tradeon-desktop|TRADEON|Electron|TradeonPC)\/\S+/gi, "")} TradeonPC/${v}`;
module.exports = { SITE, agente, dentro, fora, doSite, alvo, janela, limpo };
