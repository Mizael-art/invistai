"use client";
import { useEffect, useRef } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Icon } from "@/components/ui/Icon";
const ITEMS = [["/admin", "Visão geral", "home"], ["/admin/calls", "Calls VIP", "vip"], ["/admin/usuarios", "Usuários", "users"], ["/admin/claude", "Claude", "bot"], ["/admin/ia", "Treinar IA", "sparkle"], ["/admin/academy", "Aulas", "learn"]] as const;
/** Menu do administrador: coluna no computador, faixa que arrasta no celular. */
export function AdminNav() {
  const p = usePathname(); const nav = useRef<HTMLElement>(null);
  useEffect(() => { const n = nav.current, a = n?.querySelector<HTMLElement>("a.on"); if (n && a) n.scrollLeft = a.offsetLeft - (n.clientWidth - a.offsetWidth) / 2; }, [p]);
  return (<nav ref={nav} className="ad-nav" aria-label="Administração">{ITEMS.map(([h, t, ic]) => { const on = h === "/admin" ? p === h : p.startsWith(h); return <Link key={h} href={h} className={on ? "on" : ""} aria-current={on ? "page" : undefined}><Icon name={ic} size={18} />{t}</Link>; })}</nav>);
}
