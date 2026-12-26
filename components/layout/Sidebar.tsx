"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { Icon } from "@/components/ui/Icon";
import { Logo } from "@/components/ui/Logo";
import { NAV_GROUPS, SUPPORT, isActive, type NavItem } from "./nav";

/** Menu lateral (desktop), agrupado por intenção: Explorar · Aprenda e evolua · Minha conta. Suporte fica no rodapé. */
export function Sidebar({ labels, unread = null, admin = false }: { labels: Record<string, string>; unread?: number | null; admin?: boolean }) {
  const path = usePathname();
  const [count, setCount] = useState(unread);
  useEffect(() => { setCount(unread); }, [unread]);
  useEffect(() => { if (unread === null) return; const h = (e: Event) => setCount((e as CustomEvent<number>).detail); window.addEventListener("iv:unread", h); return () => window.removeEventListener("iv:unread", h); }, [unread]);
  const link = (n: NavItem, extra?: React.ReactNode, testid?: string) => (
    <Link key={n.href} href={n.href} className={`nav ${isActive(path, n.href) ? "on" : ""}`} aria-current={isActive(path, n.href) ? "page" : undefined} data-testid={testid} data-tip={labels[n.key]}>
      <Icon name={n.icon} /> <span>{labels[n.key]}</span>{extra}
    </Link>);
  return (
    <aside aria-label="Navegação principal">
      <Link href="/" className="logo" aria-label="TRADEON — Início"><Logo /></Link>
      {NAV_GROUPS.map((g) => (
        <div key={g.key} role="group" aria-label={labels[g.key]}>
          <div className="sec" aria-hidden="true">{labels[g.key]}</div>
          {g.items.map((n) => link(n, n.href === "/notificacoes" && count ? <span className="cnt" aria-hidden="true">{count > 9 ? "9+" : count}</span> : null))}
        </div>
      ))}
      <div className="side-foot">{link(SUPPORT, null, "nav-support")}<SideToggle labels={labels} /></div>
    </aside>
  );
}

/** Recolhe/expande o menu (só ícones, com dica ao passar o mouse). A escolha fica salva em cookie e é aplicada antes da pintura. */
function SideToggle({ labels }: { labels: Record<string, string> }) {
  const [c, setC] = useState(false);
  useEffect(() => { setC(document.documentElement.dataset.side === "c"); }, []);
  const flip = () => { const n = !c; setC(n); const d = document.documentElement; if (n) d.dataset.side = "c"; else delete d.dataset.side; document.cookie = `iv_side=${n ? "c" : "e"}; path=/; max-age=31536000; samesite=lax`; };
  const lb = c ? labels["nav.expand"] : labels["nav.collapse"];
  return <button type="button" className="side-tg" onClick={flip} aria-pressed={c} aria-label={lb} data-tip={lb} data-testid="side-toggle"><Icon name="sidebar" size={18} /><span>{lb}</span></button>;
}
