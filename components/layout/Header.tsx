"use client";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { Icon } from "@/components/ui/Icon";
import { Logo } from "@/components/ui/Logo";
import { LogoutButton } from "@/features/auth/LogoutButton";
import { GlobalSearch } from "@/features/search/GlobalSearch";
import { badgeText } from "@/lib/notifications";
import { usePathname } from "next/navigation";
import { CreditsPill } from "@/features/credits/CreditsPill";
import { MORE, TOP, isActive } from "./nav";
import { canPcApp } from "@/lib/desktop";
import { applyThemePref, nextThemePref, readThemePref, type ThemePref } from "@/lib/theme";

/** Idioma vem de cookie lido no servidor (recarrega ao trocar). Tema troca na hora: Escuro → Claro → Sistema. */
const getCookie = (k: string) => document.cookie.split("; ").find((c) => c.startsWith(k + "="))?.split("=")[1];
const setCookie = (k: string, v: string) => { document.cookie = `${k}=${v}; path=/; max-age=31536000; samesite=lax`; };

export function Header({ lang, theme, user, unread: unreadProp = null, labels, credits = null }: { lang: "pt" | "en"; theme: "dark" | "light"; user: { initials: string; admin?: boolean; photo?: string | null } | null; unread?: number | null; labels: Record<string, string>; credits?: number | null }) {
  // Contador do sino: valor do servidor + atualização imediata quando a central marca itens como lidos (evento "iv:unread").
  const [unread, setUnread] = useState(unreadProp);
  useEffect(() => { setUnread(unreadProp); }, [unreadProp]);
  useEffect(() => { if (unreadProp === null) return; const h = (e: Event) => setUnread((e as CustomEvent<number>).detail); window.addEventListener("iv:unread", h); return () => window.removeEventListener("iv:unread", h); }, [unreadProp]);
  const [menu, setMenu] = useState(false); const menuBtn = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    if (!menu) return;
    const close = (e: Event) => { if (e instanceof KeyboardEvent) { if (e.key !== "Escape") return; setMenu(false); menuBtn.current?.focus(); return; } if (!(e.target as HTMLElement).closest(".um")) setMenu(false); };
    document.addEventListener("keydown", close); document.addEventListener("mousedown", close);
    return () => { document.removeEventListener("keydown", close); document.removeEventListener("mousedown", close); };
  }, [menu]);
  const saveToAccount = async (body: object) => { if (!user) return; try { await fetch("/api/preferences/app", { method: "PUT", headers: { "content-type": "application/json" }, body: JSON.stringify(body) }); } catch { /* o cookie local já vale */ } };
  const [tp, setTp] = useState<ThemePref>("dark");
  useEffect(() => { setTp(readThemePref()); const h = (e: Event) => setTp((e as CustomEvent<ThemePref>).detail); window.addEventListener("iv:theme", h); return () => window.removeEventListener("iv:theme", h); }, []);
  const tpLabel = (p: ThemePref) => (p === "light" ? labels["pf.light"] ?? "Claro" : p === "system" ? labels["pf.system"] ?? "Sistema" : labels["pf.dark"] ?? "Escuro");
  const toggleTheme = async () => { const n = nextThemePref(readThemePref()); applyThemePref(n); setTp(n); await saveToAccount({ theme: n }); };
  const themeIc = (sz: number) => <span className="th-ic" aria-hidden="true"><span className="i-moon"><Icon name="moon" size={sz} /></span><span className="i-sun"><Icon name="sun" size={sz} /></span><span className="i-sys"><Icon name="monitor" size={sz} /></span></span>;
  const [moreOpen, setMoreOpen] = useState(false); const path = usePathname(); const moreOn = MORE.some((n) => isActive(path, n.href));
  useEffect(() => { const h = (e: Event) => setMoreOpen((e as CustomEvent<boolean>).detail); window.addEventListener("iv:more-state", h); return () => window.removeEventListener("iv:more-state", h); }, []);
  const toggleLang = async () => { const cur = getCookie("iv_lang") === "en" ? "en" : getCookie("iv_lang") === "pt" ? "pt" : lang; const n = cur === "pt" ? "en" : "pt"; setCookie("iv_lang", n); await saveToAccount({ lang: n }); window.location.reload(); };
  return (
    <header className="hdr">
      <button type="button" className={`ic hdr-more${moreOn ? " on" : ""}`} aria-haspopup="dialog" aria-expanded={moreOpen} aria-controls="more-sheet" aria-label={labels["nav.more"]} data-testid="bn-more" onClick={() => window.dispatchEvent(new Event("iv:more"))}><Icon name="menu" size={20} /></button>
      <Link href="/" className="logo h" style={{ margin: 0 }} aria-label="TradeonAI — Início"><Logo /></Link>
      <nav className="tn" aria-label="Menu do topo">{TOP.map((n) => <Link key={n.href} href={n.href} className={isActive(path, n.href) ? "on" : ""} aria-current={isActive(path, n.href) ? "page" : undefined}>{labels[n.key]}</Link>)}</nav>
      <GlobalSearch labels={{ placeholder: labels["hdr.search"], label: labels["gs.label"], clear: labels["gs.clear"], open: labels["gs.open"], close: labels["gs.close"], searching: labels["gs.searching"], min: labels["gs.min"], empty: labels["gs.empty"], assets: labels["gs.assets"], markets: labels["gs.markets"], pending: labels["mk.pendingTag"], errCrypto: labels["gs.errCrypto"], errRate: labels["gs.errRate"], errAll: labels["gs.errAll"], retry: labels["err.retry"] }} />
      <span style={{ flex: 1 }} />
      {!user && <>
      <button className="ic hdr-pref" onClick={toggleLang} aria-label={labels["hdr.lang"]} title={labels["hdr.lang"]} style={{ fontWeight: 600, fontSize: 12.5, gap: 6, display: "inline-flex", alignItems: "center" }}><span className="hide-m" style={{ display: "inline-flex" }}><Icon name="globe" size={17} /></span>{lang.toUpperCase()}</button>
      <button className="ic hdr-pref" onClick={toggleTheme} aria-label={`${labels["hdr.theme"]}: ${tpLabel(tp)}`} title={`${labels["hdr.themeLabel"]}: ${tpLabel(tp)}`} data-testid="theme-toggle">{themeIc(17)}</button></>}
      {user && credits !== null && <CreditsPill left={credits} />}
      <Link href="/notificacoes" className="ic" data-testid="bell" aria-label={unread ? labels["hdr.bellUnread"].replace("{n}", String(unread)) : labels["hdr.bell"]} style={{ display: "grid", placeItems: "center", position: "relative" }}><Icon name="bell" size={18} />{unread ? <span className="bgd" data-testid="bell-count" aria-hidden="true">{badgeText(unread)}</span> : null}</Link>
      {user
        ? <span className="um">
            <span className="row" style={{ gap: 6, flexWrap: "nowrap" }}>
              <Link href="/perfil" className="av" aria-label={labels["hdr.profile"]} style={{ display: "grid", placeItems: "center" }}>{user.photo ? <img src={user.photo} alt="" className="av-i" /> : user.initials}</Link>
              <button ref={menuBtn} type="button" className="um-btn ic" style={{ minWidth: 30, padding: 0, border: 0 }} aria-haspopup="menu" aria-expanded={menu} aria-label={labels["hdr.menu"]} data-testid="user-menu" onClick={() => setMenu((v) => !v)}><svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true"><path d="M6 9l6 6 6-6" /></svg></button>
            </span>
            {menu && <div className="um-menu" role="menu" aria-label={labels["hdr.menu"]}>
              <Link role="menuitem" href="/perfil" onClick={() => setMenu(false)}><Icon name="user" size={18} />{labels["hdr.profile"]}</Link>
              <Link role="menuitem" href="/favoritos" onClick={() => setMenu(false)}><Icon name="star" size={18} />{labels["nav.favorites"]}</Link>
              <Link role="menuitem" href="/assinatura" onClick={() => setMenu(false)}><Icon name="card" size={18} />{labels["nav.subscription"]}</Link>
              {user.admin && <Link role="menuitem" href="/admin" onClick={() => setMenu(false)} data-testid="um-admin"><Icon name="shield" size={18} />{labels["nav.admin"]}</Link>}
              <Link role="menuitem" href="/perfil#visual" onClick={() => setMenu(false)} data-testid="um-colors"><Icon name="eye" size={18} />Visual do app</Link>
              <Link role="menuitem" href="/bot" onClick={() => setMenu(false)} data-testid="um-bot"><Icon name="radar" size={18} />Bot TRADEON</Link>
              <Link role="menuitem" href="/claude" onClick={() => setMenu(false)} data-testid="um-claude"><Icon name="sparkle" size={18} />Claude</Link>
              <PcItem onClick={() => setMenu(false)} />
              <Link role="menuitem" href="/suporte" onClick={() => setMenu(false)}><Icon name="help" size={18} />{labels["sp.link"]}</Link>
              <hr />
              <button type="button" role="menuitem" aria-label={labels["hdr.lang"]} onClick={toggleLang}><Icon name="globe" size={18} />{labels["hdr.langLabel"]}<span className="val">{lang === "pt" ? "Português" : "English"}</span></button>
              <button type="button" role="menuitem" aria-label={labels["hdr.theme"]} onClick={toggleTheme}>{themeIc(18)}{labels["hdr.themeLabel"]}<span className="val">{tpLabel(tp)}</span></button>
              <hr />
              <LogoutButton asMenuItem label={labels["hdr.logout"]} icon={<Icon name="logout" size={18} />} />
            </div>}
          </span>
        : <Link href="/login" className="btn">{labels["hdr.login"]}</Link>}
    </header>
  );
}
/** Só aparece em computador com Windows fora do app de PC. */
function PcItem({ onClick }: { onClick: () => void }) { return canPcApp(navigator.userAgent) ? <Link role="menuitem" href="/baixar" onClick={onClick} data-testid="um-pc"><Icon name="monitor" size={18} />Baixar para PC</Link> : null; }
