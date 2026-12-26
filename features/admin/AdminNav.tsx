"use client";
import { useEffect, useRef } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
const ITEMS = [["/admin", "Visão geral"], ["/admin/claude", "Claude"], ["/admin/calls", "Calls VIP"], ["/admin/ia", "Treinar IA"], ["/admin/academy", "Academy"], ["/admin/usuarios", "Usuários"]] as const;
export function AdminNav() {
  const p = usePathname(); const nav = useRef<HTMLElement>(null);
  // no celular a faixa arrasta para o lado: a aba atual sempre aparece inteira
  useEffect(() => { const n = nav.current, a = n?.querySelector<HTMLElement>("a.on"); if (n && a) n.scrollLeft = a.offsetLeft - (n.clientWidth - a.offsetWidth) / 2; }, [p]);
  return (<nav ref={nav} className="ctabs" aria-label="Administração">{ITEMS.map(([h, t]) => { const on = h === "/admin" ? p === h : p.startsWith(h); return <Link key={h} href={h} className={on ? "on" : ""} aria-current={on ? "page" : undefined}>{t}</Link>; })}</nav>);
}
