"use client";
import { Icon } from "@/components/ui/Icon";
import { applyThemePref, nextThemePref, readThemePref } from "@/lib/theme";
const getCookie = (k: string) => document.cookie.split("; ").find((c) => c.startsWith(k + "="))?.split("=")[1];
const setCookie = (k: string, v: string) => { document.cookie = `${k}=${v}; path=/; max-age=31536000; samesite=lax`; };
/** Alternância de idioma/tema fora do cabeçalho (páginas de autenticação). Idioma recarrega; tema troca na hora (Escuro → Claro → Sistema). */
export function PrefToggles({ lang, theme, labels }: { lang: "pt" | "en"; theme: "dark" | "light"; labels: { lang: string; theme: string } }) {
  return (<div className="row">
    <button className="ic" aria-label={labels.lang} onClick={() => { const c = getCookie("iv_lang"); setCookie("iv_lang", (c === "en" ? "en" : c === "pt" ? "pt" : lang) === "pt" ? "en" : "pt"); window.location.reload(); }} style={{ gap: 6, display: "inline-flex", alignItems: "center", fontWeight: 600, fontSize: 12.5 }}><Icon name="globe" size={17} />{lang.toUpperCase()}</button>
    <button className="ic" aria-label={labels.theme} data-theme-now={theme} onClick={() => { applyThemePref(nextThemePref(readThemePref())); }}><span className="th-ic" aria-hidden="true"><span className="i-moon"><Icon name="moon" size={17} /></span><span className="i-sun"><Icon name="sun" size={17} /></span><span className="i-sys"><Icon name="monitor" size={17} /></span></span></button>
  </div>);
}
