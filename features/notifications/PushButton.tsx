"use client";
import { useEffect, useState } from "react";
import { Icon } from "@/components/ui/Icon";

const bytes = (b: string) => Uint8Array.from([...atob((b + "=".repeat((4 - (b.length % 4)) % 4)).replace(/-/g, "+").replace(/_/g, "/"))].map((c) => c.charCodeAt(0)));
/** Convite para ligar os avisos neste aparelho. Some quando já está ligado ou quando o aparelho não aceita. */
export function PushButton({ vapidKey, text }: { vapidKey: string | null; text: string }) {
  const [st, setSt] = useState<"wait" | "off" | "on" | "ios" | "none">("wait"); const [msg, setMsg] = useState<string | null>(null); const [busy, setBusy] = useState(false);
  useEffect(() => {
    const ok = "serviceWorker" in navigator && "PushManager" in window && "Notification" in window, ios = /iPhone|iPad/.test(navigator.userAgent) && !window.matchMedia("(display-mode: standalone)").matches;
    if (!ok || !vapidKey) { setSt(ios && vapidKey ? "ios" : "none"); return; } if (Notification.permission === "denied") { setSt("none"); return; }
    navigator.serviceWorker.getRegistration("/sw.js").then(async (r) => setSt((await r?.pushManager.getSubscription()) ? "on" : "off")).catch(() => setSt("off"));
  }, [vapidKey]);
  async function on() {
    setBusy(true); setMsg(null);
    try {
      if ((await Notification.requestPermission()) !== "granted") { setMsg("Você não deu permissão. Dá para liberar nos ajustes do navegador."); setBusy(false); return; }
      const reg = await navigator.serviceWorker.register("/sw.js"); await navigator.serviceWorker.ready; const sub = (await reg.pushManager.getSubscription()) ?? (await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: bytes(vapidKey!) }));
      const r = await fetch("/api/push", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(sub.toJSON()) }); if (!r.ok) throw new Error(); setSt("on");
    } catch { setMsg("Não foi possível ligar neste aparelho."); } setBusy(false);
  }
  if (st !== "off" && st !== "ios") return null;
  return (<div className="pshb" data-testid="push-ask"><Icon name="bell" size={18} /><span>{msg ?? (st === "ios" ? "Para receber avisos no iPhone, adicione o TRADEON à Tela de Início." : text)}</span>{st === "off" && !msg && <button type="button" className="btn sm" disabled={busy} onClick={on}>Ligar avisos</button>}</div>);
}
