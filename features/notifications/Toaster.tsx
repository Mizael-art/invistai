"use client";
import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";

/** Aviso na tela quando chega uma notificação de trade ou alerta de preço (ordem executada, alvo, stop, "BTC abaixo de 60 mil"), igual às corretoras.
 *  Consulta a cada 15 s enquanto a aba está visível; no celular com o app fechado quem avisa é o push. */
interface Item { id: string; kind: string; title: string; message: string; target: string | null }
export function Toaster() {
  const [items, setItems] = useState<Item[]>([]); const after = useRef(new Date().toISOString()); const seen = useRef(new Set<string>()); const router = useRouter();
  // dia de uso, para a patente da comunidade (uma vez por dia neste aparelho; o banco não conta repetido)
  useEffect(() => { try { const d = new Date().toLocaleDateString("sv-SE", { timeZone: "America/Sao_Paulo" }); if (localStorage.getItem("iv:cm-day") === d) return; void fetch("/api/comunidade", { method: "POST", headers: { "content-type": "application/json" }, body: '{"do":"day"}' }).then((r) => { if (r.ok) localStorage.setItem("iv:cm-day", d); }).catch(() => null); } catch { /* sem armazenamento */ } }, []);
  useEffect(() => {
    let stop = false;
    const tick = async () => {
      if (document.visibilityState !== "visible") return;
      try {
        const r = await fetch(`/api/notifications/recent?after=${encodeURIComponent(after.current)}`, { cache: "no-store" }); if (!r.ok) return;
        const j = (await r.json()) as { items: (Item & { created_at: string })[]; now: string };
        const fresh = j.items.filter((x) => !seen.current.has(x.id)); fresh.forEach((x) => seen.current.add(x.id));
        if (j.items.length) after.current = j.items[j.items.length - 1].created_at;
        if (fresh.length && !stop) { setItems((s) => [...fresh, ...s].slice(0, 3)); window.dispatchEvent(new Event("iv:notif")); }
      } catch { /* rede: tenta de novo */ }
    };
    const t = setInterval(tick, 15000); const v = () => { void tick(); }; document.addEventListener("visibilitychange", v);
    return () => { stop = true; clearInterval(t); document.removeEventListener("visibilitychange", v); };
  }, []);
  useEffect(() => { if (!items.length) return; const t = setTimeout(() => setItems((s) => s.slice(0, -1)), 9000); return () => clearTimeout(t); }, [items]);
  if (!items.length) return null;
  const tone = (k: string) => (/_sl|_liq|error/.test(k) ? "dn" : /_tp/.test(k) ? "up" : "");
  return (<div className="toasts" role="status" aria-live="polite" data-testid="toasts">{items.map((n) => (
    <div key={n.id} className={`toast ${tone(n.kind)}`} data-testid="toast">
      <button className="toast-b" onClick={() => { setItems((s) => s.filter((x) => x.id !== n.id)); if (n.target) router.push(n.target); }}><b>{n.title}</b><span>{n.message}</span></button>
      <button className="toast-x" aria-label="Fechar aviso" onClick={() => setItems((s) => s.filter((x) => x.id !== n.id))}>×</button>
    </div>))}</div>);
}
