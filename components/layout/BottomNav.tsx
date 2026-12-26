"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { Icon } from "@/components/ui/Icon";
import { BOTTOM, BOTTOM_CENTER, MORE, isActive } from "./nav";
import { applyThemePref, nextThemePref, readThemePref } from "@/lib/theme";

/** Barra inferior (mobile): Início, Mercado, TRADEON AI no centro (em destaque), Calls e Aprender.
 *  A folha "Mais" (demais áreas) abre pelo botão ⋯ do cabeçalho — evento "iv:more"; nada fica inacessível no celular. */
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
      <div className="more-sheet" id="more-sheet" role="dialog" aria-modal="true" aria-label={labels["nav.more"]} onClick={(e) => { if (e.target === e.currentTarget) setOpen(false); }}>
        <div><div className="grab" aria-hidden="true" />
          {MORE.map((n, i) => (
            <Link key={n.href} ref={i === 0 ? first : undefined} href={n.href} className={isActive(path, n.href) ? "on" : ""} aria-current={isActive(path, n.href) ? "page" : undefined} onClick={() => setOpen(false)}>
              <Icon name={n.icon} size={22} /><span>{labels[n.key]}</span>
            </Link>
          ))}
          <div className="ms-prefs">
            <button type="button" onClick={() => applyThemePref(nextThemePref(readThemePref()))} aria-label={labels["hdr.theme"]}><span className="th-ic" aria-hidden="true"><span className="i-moon"><Icon name="moon" size={20} /></span><span className="i-sun"><Icon name="sun" size={20} /></span><span className="i-sys"><Icon name="monitor" size={20} /></span></span><span>{labels["hdr.themeLabel"]}</span></button>
            <button type="button" aria-label={labels["hdr.lang"]} onClick={() => { const c = document.cookie.match(/(?:^|; )iv_lang=([^;]+)/)?.[1]; const cur = c === "en" ? "en" : document.documentElement.lang.startsWith("en") ? "en" : "pt"; document.cookie = `iv_lang=${cur === "pt" ? "en" : "pt"}; path=/; max-age=31536000; samesite=lax`; window.location.reload(); }}><Icon name="globe" size={20} /><span>{labels["hdr.langLabel"]}</span></button>
          </div>
        </div>
      </div>
    )}
  </>);
}
