"use client";
import { useEffect, useLayoutEffect, useRef } from "react";
import { usePathname } from "next/navigation";
import { pageScroller } from "@/lib/scroller";

const useIso = typeof window === "undefined" ? useEffect : useLayoutEffect;

const USER = ["touchstart", "wheel", "pointerdown", "keydown"] as const;

/** No app instalado quem rola é o miolo, e o navegador só cuida da rolagem do documento:
 *  página nova abre no topo, e "voltar" retorna ao ponto em que a pessoa estava. */
export function ScrollKeeper() {
  const path = usePathname();
  const saved = useRef(new Map<string, number>()), key = useRef(path), popped = useRef(false);
  useEffect(() => {
    const pop = () => { popped.current = true; };
    const save = (e: Event) => { const el = pageScroller(); if (el !== document.documentElement && e.target === el) saved.current.set(key.current, el.scrollTop); };
    window.addEventListener("popstate", pop); document.addEventListener("scroll", save, { capture: true, passive: true });
    return () => { window.removeEventListener("popstate", pop); document.removeEventListener("scroll", save, true); };
  }, []);
  useIso(() => {
    if (key.current === path) return;
    key.current = path; const back = popped.current; popped.current = false;
    const el = pageScroller(); if (el === document.documentElement || (!back && window.location.hash)) return;
    const top = back ? saved.current.get(path) ?? 0 : 0;
    el.scrollTo({ top, behavior: "instant" });
    if (!top) return;
    // O conteúdo ainda pode encolher (tela de carregamento) e crescer de novo: mantém o ponto até a pessoa mexer na tela ou passarem 6 s.
    const ob = new ResizeObserver(() => el.scrollTo({ top, behavior: "instant" })), t = setTimeout(() => stop(), 6000);
    const stop = () => { ob.disconnect(); clearTimeout(t); for (const e of USER) window.removeEventListener(e, stop, true); };
    for (const e of USER) window.addEventListener(e, stop, { capture: true, passive: true });
    const main = document.getElementById("main"); if (main) ob.observe(main);
    return stop;
  }, [path]);
  return null;
}
