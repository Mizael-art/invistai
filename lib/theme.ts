/** Preferência de tema: escuro (padrão), claro ou sistema. Cookie `iv_theme` é a fonte de verdade; o tema efetivo vai em <html data-theme>. */
export type ThemePref = "dark" | "light" | "system";
export const THEME_PREFS: ThemePref[] = ["dark", "light", "system"];
export const parseThemePref = (v: string | undefined | null): ThemePref => (v === "light" || v === "system" ? v : "dark");

/** Roda no <head> antes da pintura: resolve "sistema" pelo SO e acompanha mudanças dele, sem flash de tema errado. */
export const THEME_SCRIPT = `(function(){try{var d=document.documentElement,m=document.cookie.match(/(?:^|; )iv_theme=([^;]+)/),p=m?m[1]:'dark';if(p!=='light'&&p!=='system')p='dark';d.dataset.themePref=p;var q=matchMedia('(prefers-color-scheme: light)');function a(){var pp=d.dataset.themePref;d.dataset.theme=pp==='system'?(q.matches?'light':'dark'):pp}a();q.addEventListener&&q.addEventListener('change',a);window.__ivTheme=a;var ac=document.cookie.match(/(?:^|; )iv_accent=([a-z]+)/);if(ac&&ac[1]!=='gold')d.dataset.accent=ac[1];var s=document.cookie.match(/(?:^|; )iv_side=([^;]+)/);if(s&&s[1]==='c')d.dataset.side='c'}catch(e){}})();`;

/** Aplica a preferência no navegador (sem recarregar a página) e devolve o tema efetivo. */
export function applyThemePref(p: ThemePref): "dark" | "light" {
  document.cookie = `iv_theme=${p}; path=/; max-age=31536000; samesite=lax`;
  const d = document.documentElement; d.dataset.themePref = p;
  const eff = p === "system" ? (matchMedia("(prefers-color-scheme: light)").matches ? "light" : "dark") : p;
  d.dataset.theme = eff;
  window.dispatchEvent(new CustomEvent("iv:theme", { detail: p }));
  return eff;
}
export const nextThemePref = (p: ThemePref): ThemePref => THEME_PREFS[(THEME_PREFS.indexOf(p) + 1) % THEME_PREFS.length];
export function readThemePref(): ThemePref { return parseThemePref(document.documentElement.dataset.themePref); }

/** Paletas de cor de destaque. "gold" é a cor oficial (sem atributo). Cookie `iv_accent`, aplicado antes da pintura pelo THEME_SCRIPT. */
export const ACCENTS = [
  { id: "gold", label: "Dourado", color: "#F5A623" }, { id: "green", label: "Verde", color: "#22C55E" }, { id: "blue", label: "Azul", color: "#3B82F6" },
  { id: "purple", label: "Roxo", color: "#8B5CF6" }, { id: "cyan", label: "Ciano", color: "#06B6D4" }, { id: "pink", label: "Rosa", color: "#EC4899" }, { id: "silver", label: "Prata", color: "#CBD5E1" },
] as const;
export type Accent = (typeof ACCENTS)[number]["id"];
export function applyAccent(a: Accent) {
  document.cookie = `iv_accent=${a}; path=/; max-age=31536000; samesite=lax`;
  const d = document.documentElement; if (a === "gold") delete d.dataset.accent; else d.dataset.accent = a;
}
export const readAccent = (): Accent => ((document.documentElement.dataset.accent as Accent | undefined) ?? "gold");
