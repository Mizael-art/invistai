"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { Icon } from "@/components/ui/Icon";
import { Logo } from "@/components/ui/Logo";
import type { Key } from "@/lib/i18n/dictionary";
import { BOTTOM, BOTTOM_CENTER, NAV_GROUPS, SUPPORT, isActive } from "./nav";
import { applyThemePref, nextThemePref, readThemePref } from "@/lib/theme";

/** Barra inferior (mobile): Início, Mercado, TRADEON AI no centro (em destaque), Calls e Aprender.
 *  O menu lateral (todas as áreas) abre pelos três risquinhos do cabeçalho — evento "iv:more"; nada fica inacessível no celular. */
export function BottomNav({ labels, admin = false }: { labels: Record<string, string>; admin?: boolean }) {
  const path = usePathname();
  const [open, setOpen] = useState(false);
  const first = useRef<HTMLAnchorElement>(null);
  useEffect(() => { setOpen(false); }, [path]);
  useEffect(() => { const h = () => setOpen((v) => !v); window.addEventListener("iv:more", h); return () => window.removeEventListener("iv:more", h); }, []);
  useEffect(() => { window.dispatchEvent(new CustomEvent("iv:more-state", { detail: open })); }, [open]);
  useEffect(() => {
    if (!open) return; first.current?.focus();
    const k = (e: KeyboardEvent) => { if (e.key === "Escape") { setOpen(false); (document.querySelector("[data-testid=bn-more]") as HTMLElement | null)?.focus(); } };
    document.addEventListener("keydown", k); return () => document.removeEventListener("keydown", k);
  }, [open]);
  return (<>
    <nav id="bn" aria-label="Navegação inferior">
      {BOTTOM.map((n) => {
        const on = isActive(path, n.href), center = n.href === BOTTOM_CENTER;
        return (<Link key={n.href} href={n.href} className={`${on ? "on" : ""}${center ? " bn-c" : ""}`} aria-current={on ? "page" : undefined} aria-label={center ? labels[n.key] : undefined}>
          {center ? <i className="bn-fab"><Icon name={n.icon} size={24} /></i> : <Icon name={n.icon} size={22} />}<span>{labels[n.key]}</span>
        </Link>);
      })}
    </nav>
    {open && (
      <div className="more-sheet drawer" id="more-sheet" role="dialog" aria-modal="true" aria-label={labels["nav.more"]} onClick={(e) => { if (e.target === e.currentTarget) setOpen(false); }}>
        <div><div className="dw-h"><Link href="/" className="logo" aria-label="TradeonAI — Início" onClick={() => setOpen(false)}><Logo /></Link><button type="button" className="ic" aria-label={labels["gs.close"]} onClick={() => { setOpen(false); (document.querySelector("[data-testid=bn-more]") as HTMLElement | null)?.focus(); }} data-testid="dw-close"><Icon name="close" size={18} /></button></div>
          <a href="/ia" ref={first} className="dw-new" data-testid="dw-chat"><Icon name="plus" size={20} /><span>{labels["ai.new"]}</span></a>
          {[...NAV_GROUPS.map((g) => ({ key: g.key as string, items: g.items })), { key: "", items: [SUPPORT, ...(admin ? [{ href: "/admin", icon: "shield", key: "nav.admin" as Key }] : [])] }].map((g) => <div key={g.key} role="group" aria-label={g.key ? labels[g.key] : undefined}>{g.key && <p className="dw-s">{labels[g.key]}</p>}{g.items.map((n) => (
            <Link key={n.href} href={n.href} className={isActive(path, n.href) ? "on" : ""} aria-current={isActive(path, n.href) ? "page" : undefined} onClick={() => setOpen(false)}>
              <Icon name={n.icon} size={21} /><span>{labels[n.key]}</span>
            </Link>))}</div>)}
          <div className="ms-prefs">
            <button type="button" onClick={() => applyThemePref(nextThemePref(readThemePref()))} aria-label={labels["hdr.theme"]}><span className="th-ic" aria-hidden="true"><span className="i-moon"><Icon name="moon" size={20} /></span><span className="i-sun"><Icon name="sun" size={20} /></span><span className="i-sys"><Icon name="monitor" size={20} /></span></span><span>{labels["hdr.themeLabel"]}</span></button>
            <button type="button" aria-label={labels["hdr.lang"]} onClick={() => { const c = document.cookie.match(/(?:^|; )iv_lang=([^;]+)/)?.[1]; const cur = c === "en" ? "en" : document.documentElement.lang.startsWith("en") ? "en" : "pt"; document.cookie = `iv_lang=${cur === "pt" ? "en" : "pt"}; path=/; max-age=31536000; samesite=lax`; window.location.reload(); }}><Icon name="globe" size={20} /><span>{labels["hdr.langLabel"]}</span></button>
          </div>
        </div>
      </div>
    )}
  </>);
}
