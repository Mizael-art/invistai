import { cookies } from "next/headers";
import { t, type Lang, type Key } from "./dictionary";
import { parseThemePref, resolveLook, type ThemePref } from "@/lib/theme";
export async function getPrefs() {
  const c = await cookies();
  const lang: Lang = c.get("iv_lang")?.value === "en" ? "en" : "pt";
  const themePref: ThemePref = parseThemePref(c.get("iv_theme")?.value);
  // "sistema" é resolvido no navegador antes da pintura (THEME_SCRIPT); no servidor vale o escuro.
  const theme: "dark" | "light" = themePref === "light" ? "light" : "dark";
  const side: "c" | "e" = c.get("iv_side")?.value === "c" ? "c" : "e";
  const look = resolveLook((k) => c.get(k)?.value);
  return { lang, theme, themePref, side, look, tr: (k: Key, v?: Record<string, string>) => t(lang, k, v) };
}
