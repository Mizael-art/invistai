"use client";
import { useEffect, useState, useSyncExternalStore } from "react";
import { coinKey, LOCAL_COINS } from "@/lib/coins";

const COLORS: Record<string, string> = { HYPE: "#7fe3cf", ENA: "#9aa5b1", WIF: "#c69a6d", VIRTUAL: "#5fc3a5", TON: "#3aa0ff", INJ: "#3f8cff", ONDO: "#8fa3c7", XAU: "#d9b45b", XAG: "#b8c2cc" };
// Mapa de logos compartilhado por todas as moedas da tela: uma única consulta por visita, guardada no aparelho por 1 dia.
const KEY = "iv:coin-icons"; const NONE: Record<string, string> = {}; let map = NONE; let started = false; const subs = new Set<() => void>();
const set = (m: Record<string, string>) => { map = m; subs.forEach((f) => f()); };
function load() {
  if (started) return; started = true;
  try { const c = JSON.parse(localStorage.getItem(KEY) ?? "null"); if (c?.m) { set(c.m); if (Date.now() - c.at < 864e5) return; } } catch { /* sem armazenamento: busca de novo */ }
  fetch("/api/coins/icons").then((r) => (r.ok ? r.json() : null)).then((j: { icons?: Record<string, string>; complete?: boolean } | null) => {
    if (!j?.icons || !Object.keys(j.icons).length) return; const m = { ...map, ...j.icons }; set(m);
    if (j.complete) try { localStorage.setItem(KEY, JSON.stringify({ at: Date.now(), m })); } catch { /* */ }
  }).catch(() => null);
}
const sub = (f: () => void) => { subs.add(f); return () => { subs.delete(f); }; };

/** Logo da moeda (ou da empresa, nos contratos de ações). Sem logo conhecido, a inicial sobre fundo tingido. */
export function Coin({ symbol, size }: { symbol: string; size?: number }) {
  const k = coinKey(symbol); const local = LOCAL_COINS.has(k); const icons = useSyncExternalStore(sub, () => map, () => NONE); const [bad, setBad] = useState<string | null>(null);
  useEffect(() => { if (!local) load(); }, [local]);
  const src = local ? `/coins/${k}.svg` : icons[k]; const show = !!src && bad !== src;
  return (<i className={`coin${show ? " img" : ""}`} data-l={k.slice(0, 1)} style={{ ["--c" as string]: COLORS[k] ?? "#87948B", ...(size ? { width: size, height: size, fontSize: Math.round(size * 0.42) } : {}) }} aria-hidden="true">
    {show && <img src={src} alt="" loading="lazy" decoding="async" referrerPolicy="no-referrer" onError={() => setBad(src)} />}</i>);
}
